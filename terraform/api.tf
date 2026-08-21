# The API.
#
# An instance group of containers behind an application load balancer. This
# replaces the Cloudflare Worker: one process serving HTTP, WebSockets, the
# queue consumer and the retention timer.

resource "yandex_container_registry" "main" {
  name = local.name
}

resource "yandex_compute_instance_group" "api" {
  name               = "${local.name}-api"
  service_account_id = yandex_iam_service_account.ci.id

  instance_template {
    platform_id = "standard-v3"

    resources {
      cores  = var.api_cores
      memory = var.api_memory_gb
    }

    boot_disk {
      initialize_params {
        # Container Optimized Image: runs a container as the instance
        # workload, without a Kubernetes control plane to operate.
        image_id = data.yandex_compute_image.container_optimized.id
        size     = 30
        type     = "network-ssd"
      }
    }

    network_interface {
      network_id = yandex_vpc_network.main.id
      subnet_ids = [for s in yandex_vpc_subnet.private : s.id]
      # No public address; egress goes through the NAT gateway.
      nat                = false
      security_group_ids = [yandex_vpc_security_group.api.id]
    }

    service_account_id = yandex_iam_service_account.app.id

    metadata = {
      docker-container-declaration = yamlencode({
        spec = {
          containers = [{
            name  = "api"
            image = var.api_image
            env = concat(
              [
                { name = "PORT", value = "8080" },
                { name = "ENVIRONMENT", value = var.environment },
                { name = "REDIS_PORT", value = "6380" },
                { name = "REDIS_TLS", value = "true" },
                { name = "YANDEX_FOLDER_ID", value = var.folder_id },
                { name = "QDRANT_URL", value = var.qdrant_url },
                { name = "YMQ_QUEUE_URL", value = yandex_message_queue.ai_tasks.id },
                { name = "KEYCLOAK_URL", value = var.keycloak_url },
                { name = "KEYCLOAK_REALM", value = var.keycloak_realm },
                { name = "KEYCLOAK_AUDIENCE", value = var.keycloak_audience },
                { name = "ALLOWED_ORIGINS", value = join(",", var.allowed_origins) },
              ],
              # Secrets arrive from Lockbox at start-up, never baked into the
              # image or the instance metadata.
              [for key in [
                "DATABASE_URL", "REDIS_HOST", "REDIS_PASSWORD",
                "YMQ_ACCESS_KEY_ID", "YMQ_SECRET_ACCESS_KEY",
                "YANDEX_API_KEY", "TELEGRAM_TOKEN", "ENCRYPTION_KEY",
                "QDRANT_API_KEY", "WEBHOOK_SECRET",
                ] : {
                name = key
                valueFrom = {
                  lockboxSecret = {
                    id  = yandex_lockbox_secret.app.id
                    key = key
                  }
                }
              }]
            )
          }]
          restartPolicy = "Always"
        }
      })

      user-data = <<-EOT
        #cloud-config
        runcmd:
          - systemctl enable --now docker
      EOT
    }
  }

  scale_policy {
    fixed_scale {
      size = var.api_replicas
    }
  }

  allocation_policy {
    zones = keys(local.zones)
  }

  deploy_policy {
    # One at a time with no shrinkage: the running replicas keep serving
    # while a new one comes up, so a rollout is not an outage.
    max_unavailable = 0
    max_creating    = 1
    max_expansion   = 1
    max_deleting    = 1

    # Long enough for in-flight AI calls and the graceful shutdown in
    # runtime/server.ts to finish before the instance is destroyed.
    startup_duration = 60
  }

  health_check {
    interval            = 10
    timeout             = 5
    healthy_threshold   = 2
    unhealthy_threshold = 3

    http_options {
      port = 8080
      path = "/health"
    }
  }

  application_load_balancer {
    target_group_name = "${local.name}-api"
  }
}

data "yandex_compute_image" "container_optimized" {
  family = "container-optimized-image"
}

# ------------------------------------------------------------- load balancer

resource "yandex_alb_backend_group" "api" {
  name = "${local.name}-api"

  # Sticky sessions for WebSockets. A client must keep reaching the replica
  # holding its socket: the Redis pub/sub fan-out delivers to whichever
  # process owns the connection, and reconnecting elsewhere mid-stream drops
  # it. The Durable Object made this unnecessary; Redis does not.
  #
  # Affinity is by source IP because the WebSocket handshake carries the
  # token in the query string rather than a cookie, so there is nothing for
  # cookie affinity to key on. The trade-off is that managers behind one
  # corporate NAT all land on the same replica — acceptable at this scale,
  # and worth revisiting if it stops being.
  session_affinity {
    connection {
      source_ip = true
    }
  }

  http_backend {
    name             = "api"
    port             = 8080
    target_group_ids = [yandex_compute_instance_group.api.application_load_balancer[0].target_group_id]

    healthcheck {
      timeout  = "5s"
      interval = "10s"
      http_healthcheck {
        path = "/health"
      }
    }
  }
}

resource "yandex_alb_http_router" "api" {
  name = "${local.name}-api"
}

resource "yandex_alb_virtual_host" "api" {
  name           = "${local.name}-api"
  http_router_id = yandex_alb_http_router.api.id

  route {
    name = "all"
    http_route {
      http_route_action {
        backend_group_id = yandex_alb_backend_group.api.id
        # Long-lived WebSocket connections must not be cut at the default
        # 60-second stream timeout.
        timeout = "3600s"
      }
    }
  }
}

resource "yandex_alb_load_balancer" "api" {
  name       = "${local.name}-api"
  network_id = yandex_vpc_network.main.id

  security_group_ids = [yandex_vpc_security_group.api.id]

  allocation_policy {
    dynamic "location" {
      for_each = local.zones
      content {
        zone_id   = location.key
        subnet_id = yandex_vpc_subnet.private[location.key].id
      }
    }
  }

  listener {
    name = "https"
    endpoint {
      address {
        external_ipv4_address {}
      }
      ports = [443]
    }

    tls {
      default_handler {
        http_handler {
          http_router_id = yandex_alb_http_router.api.id
        }
        certificate_ids = [yandex_cm_certificate.api.id]
      }
    }
  }
}

resource "yandex_cm_certificate" "api" {
  name    = "${local.name}-api"
  domains = [var.api_domain]

  managed {
    challenge_type = "DNS_CNAME"
  }
}

variable "api_domain" {
  description = "Public hostname for the API, e.g. api.kratko.ai"
  type        = string
}

# Managed data services.
#
# All in ru-central1, which is what 152-FZ data localisation requires: the
# personal data of Russian citizens must be stored in a database physically
# located in Russia.

resource "random_password" "postgres" {
  length  = 32
  special = false # some clients mishandle escaping in connection strings
}

resource "yandex_mdb_postgresql_cluster" "main" {
  name        = local.name
  environment = var.environment == "production" ? "PRODUCTION" : "PRESTABLE"
  network_id  = yandex_vpc_network.main.id

  security_group_ids = [yandex_vpc_security_group.data.id]

  # Refuse to delete a cluster holding customer conversations because a plan
  # was applied carelessly.
  deletion_protection = var.environment == "production"

  config {
    version = var.postgres_version

    resources {
      resource_preset_id = var.postgres_resource_preset
      disk_type_id       = "network-ssd"
      disk_size          = var.postgres_disk_gb
    }

    backup_window_start {
      hours   = 22 # 01:00 Moscow
      minutes = 0
    }

    postgresql_config = {
      # The application talks to the pooler on 6432; session pooling keeps
      # transactions and prepared statements behaving normally.
      max_connections = 200
    }
  }

  dynamic "host" {
    for_each = var.postgres_high_availability ? keys(local.zones) : [var.zone]

    content {
      zone      = host.value
      subnet_id = yandex_vpc_subnet.private[host.value].id
      # No public IP: reachable only from inside the VPC.
      assign_public_ip = false
    }
  }

  maintenance_window {
    type = "WEEKLY"
    day  = "MON"
    hour = 3
  }
}

resource "yandex_mdb_postgresql_database" "kratkoai" {
  cluster_id = yandex_mdb_postgresql_cluster.main.id
  name       = "kratkoai"
  owner      = yandex_mdb_postgresql_user.app.name
  lc_collate = "ru_RU.UTF-8"
  lc_type    = "ru_RU.UTF-8"
}

resource "yandex_mdb_postgresql_user" "app" {
  cluster_id = yandex_mdb_postgresql_cluster.main.id
  name       = "kratkoai_app"
  password   = random_password.postgres.result
  conn_limit = 100
}

# ------------------------------------------------------------------- redis

resource "random_password" "redis" {
  length  = 32
  special = false
}

resource "yandex_mdb_redis_cluster" "main" {
  name        = local.name
  environment = var.environment == "production" ? "PRODUCTION" : "PRESTABLE"
  network_id  = yandex_vpc_network.main.id

  security_group_ids = [yandex_vpc_security_group.data.id]
  tls_enabled        = true

  config {
    version  = var.redis_version
    password = random_password.redis.result

    # Cache, bot tokens, rate limit counters and pub/sub live here — no
    # conversations. Evicting the least recently used key under pressure is
    # correct for all of it.
    maxmemory_policy = "ALLKEYS_LRU"
  }

  resources {
    resource_preset_id = var.redis_resource_preset
    disk_size          = var.redis_disk_gb
  }

  host {
    zone      = var.zone
    subnet_id = yandex_vpc_subnet.private[var.zone].id
  }
}

# --------------------------------------------------------------- queue

resource "yandex_message_queue" "ai_tasks" {
  name = "${local.name}-ai-processing"

  # Long enough for an LLM call plus retries; a task reappearing mid-flight
  # would double-answer the customer.
  visibility_timeout_seconds = 120
  receive_wait_time_seconds  = 20
  message_retention_seconds  = 345600 # 4 days

  redrive_policy = jsonencode({
    deadLetterTargetArn = yandex_message_queue.ai_tasks_dlq.arn
    maxReceiveCount     = 3
  })

  access_key = yandex_iam_service_account_static_access_key.app.access_key
  secret_key = yandex_iam_service_account_static_access_key.app.secret_key
}

resource "yandex_message_queue" "ai_tasks_dlq" {
  name                      = "${local.name}-ai-processing-dlq"
  message_retention_seconds = 1209600 # 14 days, long enough to investigate

  access_key = yandex_iam_service_account_static_access_key.app.access_key
  secret_key = yandex_iam_service_account_static_access_key.app.secret_key
}

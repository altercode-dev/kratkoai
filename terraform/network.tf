# Network.
#
# Managed PostgreSQL and Redis sit on private subnets with no public address.
# Everything that reaches them does so from inside the VPC; only the load
# balancer is exposed.

locals {
  name = "kratkoai-${var.environment}"

  zones = {
    "ru-central1-a" = "10.10.1.0/24"
    "ru-central1-b" = "10.10.2.0/24"
    "ru-central1-d" = "10.10.3.0/24"
  }
}

resource "yandex_vpc_network" "main" {
  name        = local.name
  description = "KratkoAI ${var.environment}"
}

resource "yandex_vpc_subnet" "private" {
  for_each = local.zones

  name           = "${local.name}-${each.key}"
  zone           = each.key
  network_id     = yandex_vpc_network.main.id
  v4_cidr_blocks = [each.value]
  route_table_id = yandex_vpc_route_table.egress.id
}

# Outbound internet for the API: Telegram, and nothing else that matters.
# Inbound arrives only through the load balancer.
resource "yandex_vpc_gateway" "nat" {
  name = "${local.name}-nat"
  shared_egress_gateway {}
}

resource "yandex_vpc_route_table" "egress" {
  name       = "${local.name}-egress"
  network_id = yandex_vpc_network.main.id

  static_route {
    destination_prefix = "0.0.0.0/0"
    gateway_id         = yandex_vpc_gateway.nat.id
  }
}

resource "yandex_vpc_security_group" "api" {
  name       = "${local.name}-api"
  network_id = yandex_vpc_network.main.id

  ingress {
    protocol       = "TCP"
    description    = "HTTP from the load balancer"
    port           = 8080
    v4_cidr_blocks = [for cidr in values(local.zones) : cidr]
  }

  ingress {
    protocol       = "TCP"
    description    = "Load balancer health checks"
    port           = 8080
    v4_cidr_blocks = ["198.18.235.0/24", "198.18.248.0/24"]
  }

  egress {
    protocol       = "ANY"
    description    = "Outbound to managed services and Telegram"
    v4_cidr_blocks = ["0.0.0.0/0"]
  }
}

resource "yandex_vpc_security_group" "data" {
  name        = "${local.name}-data"
  description = "PostgreSQL and Redis. Reachable only from the API."
  network_id  = yandex_vpc_network.main.id

  ingress {
    protocol          = "TCP"
    description       = "PostgreSQL"
    port              = 6432
    security_group_id = yandex_vpc_security_group.api.id
  }

  ingress {
    protocol          = "TCP"
    description       = "Redis TLS"
    port              = 6380
    security_group_id = yandex_vpc_security_group.api.id
  }

  egress {
    protocol       = "ANY"
    v4_cidr_blocks = ["0.0.0.0/0"]
  }
}

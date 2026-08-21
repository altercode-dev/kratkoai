variable "cloud_id" {
  description = "Yandex Cloud id."
  type        = string
}

variable "folder_id" {
  description = "Folder that owns every resource here."
  type        = string
}

variable "zone" {
  description = "Default availability zone."
  type        = string
  default     = "ru-central1-a"
}

variable "environment" {
  description = "Deployment name, used as a resource prefix."
  type        = string
  default     = "production"

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{1,20}$", var.environment))
    error_message = "environment must be lowercase alphanumeric with hyphens."
  }
}

# ---------------------------------------------------------------- database

variable "postgres_version" {
  description = "Managed PostgreSQL major version."
  type        = string
  default     = "16"
}

variable "postgres_disk_gb" {
  type    = number
  default = 20
}

variable "postgres_resource_preset" {
  description = "Instance class. s3-c2-m8 is 2 vCPU / 8GB."
  type        = string
  default     = "s3-c2-m8"
}

variable "postgres_high_availability" {
  description = <<-EOT
    Run PostgreSQL across three zones.

    Single-host is cheaper and fine before launch, but a single-host managed
    cluster still takes maintenance restarts — it is not a production posture.
  EOT
  type        = bool
  default     = false
}

# ------------------------------------------------------------------- redis

variable "redis_version" {
  type    = string
  default = "7.2"
}

variable "redis_resource_preset" {
  type    = string
  default = "hm3-c2-m8"
}

variable "redis_disk_gb" {
  type    = number
  default = 16
}

# --------------------------------------------------------------- application

variable "api_image" {
  description = "Container image for the API, including tag."
  type        = string
}

variable "api_replicas" {
  description = <<-EOT
    Number of API instances.

    Above one, the load balancer must use sticky sessions on
    /api/stream/ws: a WebSocket client has to keep reaching the replica
    holding its socket.
  EOT
  type        = number
  default     = 2
}

variable "api_cores" {
  type    = number
  default = 2
}

variable "api_memory_gb" {
  type    = number
  default = 2
}

# ------------------------------------------------------------------ secrets

variable "telegram_token" {
  description = "Default Telegram bot token."
  type        = string
  sensitive   = true
}

variable "yandex_gpt_api_key" {
  description = "Service account API key for the Foundation Models API."
  type        = string
  sensitive   = true
}

variable "encryption_key" {
  description = "Key used to encrypt tenant bot tokens at rest."
  type        = string
  sensitive   = true
}

variable "keycloak_url" {
  description = "Base URL of the Keycloak deployment."
  type        = string
}

variable "keycloak_realm" {
  type    = string
  default = "kratkoai"
}

variable "keycloak_audience" {
  description = <<-EOT
    Expected `aud` claim.

    Leave empty only if you accept that any client in the realm can mint a
    token this API will honour.
  EOT
  type        = string
  default     = "kratkoai-api"
}

variable "qdrant_url" {
  description = "Qdrant endpoint reachable from the API subnet."
  type        = string
}

variable "qdrant_api_key" {
  type      = string
  sensitive = true
  default   = ""
}

variable "allowed_origins" {
  description = "Browser origins permitted to call the API."
  type        = list(string)
  default     = []
}

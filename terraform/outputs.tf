output "api_url" {
  description = "Public API endpoint."
  value       = "https://${var.api_domain}"
}

output "dashboard_url" {
  value = "https://${var.dashboard_domain}"
}

output "load_balancer_ip" {
  description = "Point the API's DNS A record here."
  value = try(
    yandex_alb_load_balancer.api.listener[0].endpoint[0].address[0].external_ipv4_address[0].address,
    null,
  )
}

output "cdn_cname" {
  description = "Point the dashboard's DNS CNAME here."
  value       = yandex_cdn_resource.dashboard.provider_cname
}

output "container_registry_id" {
  description = "Push API images here."
  value       = yandex_container_registry.main.id
}

output "postgres_host" {
  value = yandex_mdb_postgresql_cluster.main.host[0].fqdn
}

output "dashboard_bucket" {
  description = "Sync the built dashboard into this bucket."
  value       = yandex_storage_bucket.dashboard.bucket
}

output "lockbox_secret_id" {
  description = "Runtime configuration. Read it to run migrations by hand."
  value       = yandex_lockbox_secret.app.id
}

output "ci_access_key_id" {
  description = "Static access key for the CI service account."
  value       = yandex_iam_service_account_static_access_key.ci.access_key
  sensitive   = true
}

output "ci_secret_access_key" {
  value     = yandex_iam_service_account_static_access_key.ci.secret_key
  sensitive = true
}

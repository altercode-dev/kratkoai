# Service accounts.
#
# One for the application, one for CI. Split so a leaked CI key cannot read
# production data, and a compromised container cannot push images.

resource "yandex_iam_service_account" "app" {
  name        = "${local.name}-app"
  description = "KratkoAI API runtime"
}

resource "yandex_iam_service_account_static_access_key" "app" {
  service_account_id = yandex_iam_service_account.app.id
  description        = "Message Queue and Object Storage access"
}

# Calling YandexGPT and the embedding models.
resource "yandex_resourcemanager_folder_iam_member" "app_ai" {
  folder_id = var.folder_id
  role      = "ai.languageModels.user"
  member    = "serviceAccount:${yandex_iam_service_account.app.id}"
}

resource "yandex_resourcemanager_folder_iam_member" "app_queue" {
  folder_id = var.folder_id
  role      = "ymq.writer"
  member    = "serviceAccount:${yandex_iam_service_account.app.id}"
}

resource "yandex_resourcemanager_folder_iam_member" "app_queue_read" {
  folder_id = var.folder_id
  role      = "ymq.reader"
  member    = "serviceAccount:${yandex_iam_service_account.app.id}"
}

# Pulling its own image at start-up.
resource "yandex_resourcemanager_folder_iam_member" "app_registry" {
  folder_id = var.folder_id
  role      = "container-registry.images.puller"
  member    = "serviceAccount:${yandex_iam_service_account.app.id}"
}

# Writing application logs.
resource "yandex_resourcemanager_folder_iam_member" "app_logs" {
  folder_id = var.folder_id
  role      = "logging.writer"
  member    = "serviceAccount:${yandex_iam_service_account.app.id}"
}

# ---------------------------------------------------------------------- ci

resource "yandex_iam_service_account" "ci" {
  name        = "${local.name}-ci"
  description = "GitHub Actions: push images, deploy, publish the dashboard"
}

resource "yandex_iam_service_account_static_access_key" "ci" {
  service_account_id = yandex_iam_service_account.ci.id
  description        = "Object Storage access for the dashboard bundle"
}

resource "yandex_resourcemanager_folder_iam_member" "ci_registry" {
  folder_id = var.folder_id
  role      = "container-registry.images.pusher"
  member    = "serviceAccount:${yandex_iam_service_account.ci.id}"
}

resource "yandex_resourcemanager_folder_iam_member" "ci_deploy" {
  folder_id = var.folder_id
  role      = "compute.editor"
  member    = "serviceAccount:${yandex_iam_service_account.ci.id}"
}

resource "yandex_resourcemanager_folder_iam_member" "ci_storage" {
  folder_id = var.folder_id
  role      = "storage.editor"
  member    = "serviceAccount:${yandex_iam_service_account.ci.id}"
}

# Deliberately absent: CI has no role granting it access to PostgreSQL, Redis
# or the Lockbox secrets. Migrations run as a job inside the VPC using the
# application's credentials, not from a runner on the public internet.

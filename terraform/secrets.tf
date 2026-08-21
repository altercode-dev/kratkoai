# Lockbox.
#
# Generated passwords and supplied API keys live here rather than in
# container environment variables, so rotating one does not mean rebuilding
# and redeploying an image.

resource "yandex_lockbox_secret" "app" {
  name        = "${local.name}-app"
  description = "KratkoAI runtime configuration"

  deletion_protection = var.environment == "production"
}

resource "yandex_lockbox_secret_version" "app" {
  secret_id = yandex_lockbox_secret.app.id

  entries {
    key = "DATABASE_URL"
    # The pooler on 6432, not the database port: pooled connections are what
    # a horizontally scaled API should be using.
    text_value = format(
      "postgres://%s:%s@%s:6432/%s?sslmode=verify-full",
      yandex_mdb_postgresql_user.app.name,
      random_password.postgres.result,
      yandex_mdb_postgresql_cluster.main.host[0].fqdn,
      yandex_mdb_postgresql_database.kratkoai.name,
    )
  }

  entries {
    key        = "REDIS_HOST"
    text_value = yandex_mdb_redis_cluster.main.host[0].fqdn
  }

  entries {
    key        = "REDIS_PASSWORD"
    text_value = random_password.redis.result
  }

  entries {
    key        = "YMQ_ACCESS_KEY_ID"
    text_value = yandex_iam_service_account_static_access_key.app.access_key
  }

  entries {
    key        = "YMQ_SECRET_ACCESS_KEY"
    text_value = yandex_iam_service_account_static_access_key.app.secret_key
  }

  entries {
    key        = "YANDEX_API_KEY"
    text_value = var.yandex_gpt_api_key
  }

  entries {
    key        = "TELEGRAM_TOKEN"
    text_value = var.telegram_token
  }

  entries {
    key        = "ENCRYPTION_KEY"
    text_value = var.encryption_key
  }

  entries {
    key        = "QDRANT_API_KEY"
    text_value = var.qdrant_api_key
  }

  # Generated per apply rather than supplied: it only has to match what is
  # registered with Telegram, which the application does itself.
  entries {
    key        = "WEBHOOK_SECRET"
    text_value = random_password.webhook_secret.result
  }
}

resource "random_password" "webhook_secret" {
  length  = 48
  special = false
}

resource "yandex_lockbox_secret_iam_binding" "app_read" {
  secret_id = yandex_lockbox_secret.app.id
  role      = "lockbox.payloadViewer"
  members   = ["serviceAccount:${yandex_iam_service_account.app.id}"]
}

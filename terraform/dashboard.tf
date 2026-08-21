# The dashboard.
#
# A static export in Object Storage behind the CDN — this replaces Cloudflare
# Pages. No server, because Keycloak's flow runs entirely in the browser.

resource "yandex_storage_bucket" "dashboard" {
  bucket     = "${local.name}-dashboard"
  access_key = yandex_iam_service_account_static_access_key.ci.access_key
  secret_key = yandex_iam_service_account_static_access_key.ci.secret_key

  # Public read: this is compiled front-end code, and the CDN needs to fetch
  # it. Nothing sensitive is built into the bundle — the Keycloak client is
  # public by design and holds no secret.
  anonymous_access_flags {
    read = true
    list = false
  }

  website {
    index_document = "index.html"
    # Next.js static export emits 404.html; serving it as the error document
    # keeps client-side routes working on a hard refresh.
    error_document = "404.html"
  }

  https {
    certificate_id = yandex_cm_certificate.dashboard.id
  }
}

resource "yandex_cm_certificate" "dashboard" {
  name    = "${local.name}-dashboard"
  domains = [var.dashboard_domain]

  managed {
    challenge_type = "DNS_CNAME"
  }
}

resource "yandex_cdn_origin_group" "dashboard" {
  name = "${local.name}-dashboard"

  origin {
    source = "${yandex_storage_bucket.dashboard.bucket}.website.yandexcloud.net"
  }
}

resource "yandex_cdn_resource" "dashboard" {
  cname               = var.dashboard_domain
  origin_protocol     = "http"
  origin_group_id     = yandex_cdn_origin_group.dashboard.id
  secondary_hostnames = []
  active              = true

  ssl_certificate {
    type                   = "certificate_manager"
    certificate_manager_id = yandex_cm_certificate.dashboard.id
  }

  options {
    # Hashed asset filenames can be cached hard; the HTML that references
    # them must not be, or a deploy ships new assets nobody loads.
    edge_cache_settings    = 3600
    browser_cache_settings = 0

    gzip_on                = true
    redirect_http_to_https = true

    static_response_headers = {
      "X-Content-Type-Options" = "nosniff"
      "X-Frame-Options"        = "DENY"
      "Referrer-Policy"        = "strict-origin-when-cross-origin"
    }
  }
}

variable "dashboard_domain" {
  description = "Public hostname for the dashboard, e.g. app.kratko.ai"
  type        = string
}

# KratkoAI infrastructure

Terraform for the Yandex Cloud footprint, replacing Cloudflare Workers, D1,
KV, Queues, Vectorize and Pages.

Everything here lives in `ru-central1`. That is the point: 152-FZ requires the
personal data of Russian citizens to be stored in a database physically
located in Russia.

## What this creates

| Resource | Replaces |
|---|---|
| Managed PostgreSQL | D1 |
| Managed Redis | KV, rate limiting, Durable Object fan-out |
| Message Queue + DLQ | Cloudflare Queues |
| Instance group of containers | Workers runtime |
| Application Load Balancer + certificate | Workers routing |
| Object Storage + CDN | Pages |
| Container Registry | — |
| Lockbox secret | Worker secrets |
| Two service accounts | Cloudflare API tokens |

## What this does NOT create

Three dependencies are referenced as variables and must exist first. They are
stateful services that deserve their own decisions rather than being buried in
an application's Terraform:

- **Keycloak** (`keycloak_url`). Needs its own database and a considered realm
  configuration. Set `keycloak_audience` — leaving it empty means any client
  in the realm can mint a token this API accepts.
- **Qdrant** (`qdrant_url`). A VM or managed instance reachable from the API
  subnet.
- **DNS**. Point the API's A record at `load_balancer_ip` and the dashboard's
  CNAME at `cdn_cname`. Certificates use DNS-01 validation, so `apply` will
  wait until the records exist.

Also not here: the Russian legal entity. Yandex Cloud will not sign a contract
without one, so none of this can be applied until that exists.

## Applying

```sh
terraform init \
  -backend-config="bucket=kratkoai-tfstate" \
  -backend-config="key=production/terraform.tfstate" \
  -backend-config="access_key=$YC_ACCESS_KEY" \
  -backend-config="secret_key=$YC_SECRET_KEY"

terraform plan  -var-file=production.tfvars
terraform apply -var-file=production.tfvars
```

State holds database passwords and service account keys. Keep it in Object
Storage, not on a laptop.

## Notes that will save an afternoon

**Migrations run as a job, not at start-up.** Several replicas racing to
migrate the same database is how schemas break. The pipeline runs
`dist/migrate.mjs` as a one-off container inside the VPC before rolling out.

**Sticky sessions are required.** `session_affinity` on the backend group
keeps a WebSocket client reaching the replica that holds its socket. The
Durable Object made this unnecessary; Redis pub/sub does not.

**The vector index must be rebuilt, not migrated.** Yandex embeddings are 256
dimensions where `bge-base` was 768, and vectors from different models are not
comparable. Re-ingest each knowledge base from source after cutover.

**PostgreSQL defaults to a single host.** Set
`postgres_high_availability = true` before taking real traffic; a single-host
managed cluster still takes maintenance restarts.

**`deletion_protection` is on in production** for the database and the Lockbox
secret. Disabling it is a deliberate act, which is the intent.

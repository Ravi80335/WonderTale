# Infrastructure Scripts

This folder adds two deployment tracks for WonderTale on Google Cloud:

- `dev/deploy.ps1`: lower-cost dev setup that keeps one warm Cloud Run instance and uses a shared-core Cloud SQL instance.
- `scalable/deploy.ps1`: production-oriented setup with a larger Cloud SQL instance, regional HA, one warm Cloud Run instance, and migrations run once through a Cloud Run job.

## What Gets Deployed

- Google Cloud SQL for PostgreSQL
- Backend container on Google Cloud Run
- Frontend on Firebase Hosting
- Backend secrets in Secret Manager
- Container image in Artifact Registry

## Prerequisites

Follow the setup checklist in [PREREQUISITES.md](/p:/Devpost/GeminiLive/WonderTale/infra/PREREQUISITES.md#L1).

## One-Time Setup

Set these environment variables before running either deploy script:

```powershell
$env:GOOGLE_API_KEY = "..."
$env:R2_ACCOUNT_ID = "..."
$env:R2_ACCESS_KEY_ID = "..."
$env:R2_SECRET_ACCESS_KEY = "..."
$env:R2_PUBLIC_DOMAIN = "assets.example.com"

# Optional. Only set this if your R2 setup requires it.
$env:R2_ENDPOINT_URL = "https://<accountid>.r2.cloudflarestorage.com"

# Optional. If omitted, the scripts generate a password and store it in Secret Manager.
$env:DB_PASSWORD = "choose-a-strong-password"
```

You can verify they are set with:

```powershell
Get-ChildItem Env:GOOGLE_API_KEY,Env:R2_ACCOUNT_ID,Env:R2_ACCESS_KEY_ID,Env:R2_SECRET_ACCESS_KEY,Env:R2_PUBLIC_DOMAIN
```

## Run

```powershell
# Dev / lower-cost
.\infra\dev\deploy.ps1

# Higher scale / HA
.\infra\scalable\deploy.ps1
```

## Cost / Behavior Tradeoff

### Dev

- Cloud SQL uses `db-f1-micro`, SSD, 10 GB, zonal.
- Cloud Run uses `min-instances=1` and `max-instances=2`.
- Better for active development and demos where you want to avoid cold starts.
- Still intentionally small, so database and backend headroom remain limited.

### Scalable

- Cloud SQL uses 2 vCPU / 7680 MB, SSD, 20 GB, regional HA.
- Cloud Run uses `min-instances=1` and `max-instances=20`.
- Migrations run in a dedicated Cloud Run job before the service deploys.
- Better suited for demos with sustained traffic and fewer startup spikes.

## Notes

- The backend connects to Cloud SQL through the Cloud Run Cloud SQL integration using the `/cloudsql/<instance-connection-name>` socket path.
- Firebase Hosting is configured in the repo root `firebase.json` and deploys `frontend/dist`.
- The scripts create or update Firebase Hosting site targeting with the target name from `infra/config.ps1`.
- Secrets are injected into Cloud Run as environment variables from Secret Manager.

## Verified Against Official Docs

These scripts follow current Google/Firebase docs checked on March 7, 2026:

- Cloud SQL PostgreSQL instance creation and shared-core/dedicated sizing:
  https://cloud.google.com/sql/docs/postgres/create-instance
- Cloud Run secrets:
  https://cloud.google.com/run/docs/configuring/services/secrets
- Cloud Run CPU and scaling configuration:
  https://cloud.google.com/run/docs/configuring/services/cpu
- Cloud Run jobs:
  https://cloud.google.com/run/docs/create-jobs
- Cloud SQL from Cloud Run via Unix sockets:
  https://cloud.google.com/sql/docs/postgres/connect-run
- Firebase Hosting deploy targets:
  https://firebase.google.com/docs/cli/targets

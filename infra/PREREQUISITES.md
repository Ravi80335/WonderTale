# Infrastructure Prerequisites

Use this checklist before running either deployment script in this repo.

## 1. Install CLIs

Make sure these commands work in PowerShell:

```powershell
gcloud version
firebase --version
npm --version
```

If one is missing, install it first:

- Google Cloud CLI:
  https://cloud.google.com/sdk/docs/install
- Firebase CLI:
  https://firebase.google.com/docs/cli
- Node.js / npm:
  https://nodejs.org/

## 2. Log in to Google Cloud

Trigger browser login:

```powershell
gcloud auth login
```

If you use Application Default Credentials locally for some Google tooling, also run:

```powershell
gcloud auth application-default login
```

Verify the active account:

```powershell
gcloud auth list
```

## 3. Select or Create the Google Cloud Project

List projects:

```powershell
gcloud projects list
```

Set the target project:

```powershell
gcloud config set project YOUR_PROJECT_ID
```

Check the active project:

```powershell
gcloud config get-value project
```

If the project does not exist yet, create it:

```powershell
gcloud projects create YOUR_PROJECT_ID --name "WonderTale"
```

## 4. Make Sure Billing Is Enabled

Check billing state for the selected project:

```powershell
gcloud beta billing projects describe YOUR_PROJECT_ID
```

If billing is not linked yet, attach a billing account:

```powershell
gcloud billing accounts list
gcloud beta billing projects link YOUR_PROJECT_ID --billing-account YOUR_BILLING_ACCOUNT_ID
```

## 5. Enable the Required Google APIs

The deploy scripts also do this automatically, but enabling them explicitly is useful for first-time setup:

```powershell
gcloud services enable `
  artifactregistry.googleapis.com `
  cloudbuild.googleapis.com `
  run.googleapis.com `
  sqladmin.googleapis.com `
  secretmanager.googleapis.com `
  firebase.googleapis.com `
  firebasehosting.googleapis.com `
  --project YOUR_PROJECT_ID
```

## 6. Log in to Firebase

Trigger Firebase browser login:

```powershell
firebase login
```

Confirm the current Firebase login:

```powershell
firebase login:list
```

## 7. Make Sure Firebase Uses the Same Project

List Firebase projects visible to your account:

```powershell
firebase projects:list
```

If your Google Cloud project already has Firebase enabled, set this in `infra/config.ps1`:

```powershell
$FirebaseProjectId = "YOUR_PROJECT_ID"
```

If Firebase has not been added to that Google Cloud project yet, add it in the Firebase console:

- https://console.firebase.google.com/

Then confirm the project appears in:

```powershell
firebase projects:list
```

## 8. Optional: Initialize Firebase Metadata Locally

This repo already includes [firebase.json](/p:/Devpost/GeminiLive/WonderTale/firebase.json#L1), so you do not need a full `firebase init`.

If you want a local Firebase project alias for convenience, run:

```powershell
firebase use --add
```

## 9. Confirm Cloud Build Access

The scripts use Cloud Build, not local Docker, to build the backend container. Test access with:

```powershell
gcloud builds submit --tag us-central1-docker.pkg.dev/YOUR_PROJECT_ID/test/test:smoke .
```

You can skip this smoke test if you want; the deploy scripts will build the image during deployment anyway.

## 10. Create the Infra Config File

Copy the template:

```powershell
Copy-Item .\infra\config.example.ps1 .\infra\config.ps1
```

Then edit:

```powershell
notepad .\infra\config.ps1
```

## 11. Export Required Secrets and Runtime Values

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

Verify they are set:

```powershell
Get-ChildItem Env:GOOGLE_API_KEY,Env:R2_ACCOUNT_ID,Env:R2_ACCESS_KEY_ID,Env:R2_SECRET_ACCESS_KEY,Env:R2_PUBLIC_DOMAIN
```

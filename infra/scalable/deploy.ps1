Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
. (Join-Path (Split-Path $scriptDir -Parent) "common.ps1")

Require-Command gcloud
Require-Command firebase
Require-Command npm

$config = Load-InfraConfig -ScriptDirectory $scriptDir

Assert-Value -Name "ProjectId" -Value $config.ProjectId
Assert-Value -Name "Region" -Value $config.Region
Assert-Value -Name "SqlRegion" -Value $config.SqlRegion

Ensure-GcloudAuth -Config $config
Enable-RequiredServices -Config $config
Ensure-ArtifactRegistryRepository -Config $config
$serviceAccountEmail = Ensure-ServiceAccount -Config $config

$dbPassword = [Environment]::GetEnvironmentVariable("DB_PASSWORD")
if ([string]::IsNullOrWhiteSpace($dbPassword)) {
    $dbPassword = -join ((48..57) + (65..90) + (97..122) | Get-Random -Count 32 | ForEach-Object { [char]$_ })
}

Ensure-SqlInstance -Config $config -CreateArguments @(
    "--database-version=$($config.DatabaseVersion)",
    "--cpu=2",
    "--memory=7680MB",
    "--edition=enterprise",
    "--region=$($config.SqlRegion)",
    "--storage-type=SSD",
    "--storage-size=20",
    "--availability-type=REGIONAL",
    "--backup-start-time=03:00",
    "--storage-auto-increase",
    "--project=$($config.ProjectId)"
)

Ensure-SqlDatabaseAndUser -Config $config -DatabasePassword $dbPassword
$instanceConnectionName = Get-InstanceConnectionName -Config $config
$databaseUrl = Get-DatabaseUrl -Config $config -DatabasePassword $dbPassword -InstanceConnectionName $instanceConnectionName
Publish-BaseSecrets -Config $config -DatabaseUrl $databaseUrl -DatabasePassword $dbPassword

$image = Build-BackendImage -Config $config
$secretBindings = Get-SecretBindings

Write-Step "Deploying migration job"
gcloud run jobs deploy $config.MigrationJobName `
    --image $image `
    --region $config.Region `
    --project $config.ProjectId `
    --service-account $serviceAccountEmail `
    --cpu 1 `
    --memory 1Gi `
    --task-timeout 1800 `
    --max-retries 1 `
    --tasks 1 `
    --add-cloudsql-instances $instanceConnectionName `
    --set-env-vars "AUDIO_MODE=$($config.AudioMode),IMAGE_MODEL=$($config.ImageModel),LOG_LEVEL=$($config.LogLevel),MOCK_IMAGES=$($config.MockImages),R2_BUCKET_NAME=$($config.R2BucketName),RUN_DB_MIGRATIONS=true,EXIT_AFTER_MIGRATIONS=true" `
    --update-secrets $secretBindings | Out-Null

Write-Step "Running database migrations once via Cloud Run Job"
gcloud run jobs execute $config.MigrationJobName `
    --region $config.Region `
    --project $config.ProjectId `
    --wait | Out-Null

Write-Step "Deploying scalable Cloud Run backend"
gcloud run deploy $config.BackendServiceName `
    --image $image `
    --region $config.Region `
    --project $config.ProjectId `
    --service-account $serviceAccountEmail `
    --allow-unauthenticated `
    --cpu 2 `
    --memory 2Gi `
    --concurrency 50 `
    --min-instances 1 `
    --max-instances 20 `
    --timeout 900 `
    --add-cloudsql-instances $instanceConnectionName `
    --set-env-vars "AUDIO_MODE=$($config.AudioMode),IMAGE_MODEL=$($config.ImageModel),LOG_LEVEL=$($config.LogLevel),MOCK_IMAGES=$($config.MockImages),R2_BUCKET_NAME=$($config.R2BucketName),RUN_DB_MIGRATIONS=false" `
    --update-secrets $secretBindings | Out-Null

$serviceUrl = Get-CloudRunServiceUrl -Config $config
Deploy-Frontend -Config $config -ApiUrl $serviceUrl

Write-Host ""
Write-Host "Scalable deployment complete."
Write-Host "Backend:  $serviceUrl"
Write-Host "Frontend: https://$($config.FirebaseHostingSiteId).web.app"

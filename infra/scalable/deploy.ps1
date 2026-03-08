Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
. (Join-Path (Split-Path $scriptDir -Parent) "common.ps1")

Require-Command gcloud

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

$migrationEnvVars = "AUDIO_MODE=$($config.AudioMode),IMAGE_MODEL=$($config.ImageModel),LOG_LEVEL=$($config.LogLevel),MOCK_IMAGES=$($config.MockImages),R2_BUCKET_NAME=$($config.R2BucketName),RUN_DB_MIGRATIONS=true,EXIT_AFTER_MIGRATIONS=true"

Write-Step "Deploying migration job"
Deploy-CloudRunJob `
    -Config $config `
    -JobName $config.MigrationJobName `
    -Image $image `
    -ServiceAccountEmail $serviceAccountEmail `
    -InstanceConnectionName $instanceConnectionName `
    -EnvVars $migrationEnvVars `
    -SecretBindings $secretBindings

Write-Step "Running database migrations once via Cloud Run Job"
gcloud run jobs execute $config.MigrationJobName `
    --region $config.Region `
    --project $config.ProjectId `
    --wait
Assert-GcloudSuccess "gcloud run jobs execute"

$serviceEnvVars = "AUDIO_MODE=$($config.AudioMode),IMAGE_MODEL=$($config.ImageModel),LOG_LEVEL=$($config.LogLevel),MOCK_IMAGES=$($config.MockImages),R2_BUCKET_NAME=$($config.R2BucketName),RUN_DB_MIGRATIONS=false"

Write-Step "Deploying scalable Cloud Run backend"
Deploy-CloudRunService `
    -Config $config `
    -ServiceName $config.BackendServiceName `
    -Image $image `
    -ServiceAccountEmail $serviceAccountEmail `
    -InstanceConnectionName $instanceConnectionName `
    -EnvVars $serviceEnvVars `
    -SecretBindings $secretBindings `
    -Cpu 2 `
    -Memory "2Gi" `
    -Concurrency 50 `
    -MinInstances 1 `
    -MaxInstances 20

$serviceUrl = Get-CloudRunServiceUrl -Config $config

Write-Host ""
Write-Host "Scalable deployment complete."
Write-Host "Backend: $serviceUrl"

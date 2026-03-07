Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

function Write-Step {
    param([string]$Message)
    Write-Host ""
    Write-Host "==> $Message" -ForegroundColor Cyan
}

function Require-Command {
    param([string]$Name)

    if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
        throw "Required command '$Name' is not installed or not on PATH."
    }
}

function Load-InfraConfig {
    param([string]$ScriptDirectory)

    $infraRoot = Split-Path $ScriptDirectory -Parent
    $repoRoot = Split-Path $infraRoot -Parent
    $configPath = Join-Path $infraRoot "config.ps1"
    if (-not (Test-Path $configPath)) {
        $examplePath = Join-Path $infraRoot "config.example.ps1"
        throw "Missing infra config. Copy '$examplePath' to '$configPath' and edit it."
    }

    . $configPath

    return @{
        ProjectId = $ProjectId
        RepositoryRoot = $repoRoot
        Region = $Region
        SqlRegion = $SqlRegion
        FirebaseProjectId = $FirebaseProjectId
        ArtifactRegistryRepository = $ArtifactRegistryRepository
        BackendServiceName = $BackendServiceName
        MigrationJobName = $MigrationJobName
        BackendServiceAccountName = $BackendServiceAccountName
        SqlInstanceName = $SqlInstanceName
        DatabaseName = $DatabaseName
        DatabaseUser = $DatabaseUser
        DatabaseVersion = $DatabaseVersion
        FrontendDir = $FrontendDir
        FirebaseHostingTarget = $FirebaseHostingTarget
        FirebaseHostingSiteId = $FirebaseHostingSiteId
        R2BucketName = $R2BucketName
        ImageModel = $ImageModel
        AudioMode = $AudioMode
        MockImages = $MockImages
        LogLevel = $LogLevel
    }
}

function Assert-Value {
    param(
        [string]$Name,
        [string]$Value
    )

    if ([string]::IsNullOrWhiteSpace($Value)) {
        throw "Required value '$Name' is empty."
    }
}

function Get-EnvOrThrow {
    param([string]$Name)

    $value = [Environment]::GetEnvironmentVariable($Name)
    if ([string]::IsNullOrWhiteSpace($value)) {
        throw "Environment variable '$Name' must be set before running this script."
    }

    return $value
}

function Ensure-GcloudAuth {
    param([hashtable]$Config)

    Write-Step "Configuring gcloud project"
    gcloud config set project $Config.ProjectId | Out-Null
    gcloud config set run/region $Config.Region | Out-Null
}

function Enable-RequiredServices {
    param([hashtable]$Config)

    Write-Step "Enabling required Google Cloud APIs"
    gcloud services enable `
        artifactregistry.googleapis.com `
        cloudbuild.googleapis.com `
        run.googleapis.com `
        sqladmin.googleapis.com `
        secretmanager.googleapis.com `
        firebase.googleapis.com `
        firebasehosting.googleapis.com `
        --project $Config.ProjectId | Out-Null
}

function Ensure-ArtifactRegistryRepository {
    param([hashtable]$Config)

    Write-Step "Ensuring Artifact Registry repository exists"
    $exists = $false
    try {
        gcloud artifacts repositories describe $Config.ArtifactRegistryRepository `
            --location $Config.Region `
            --project $Config.ProjectId | Out-Null
        $exists = $true
    } catch {
        $exists = $false
    }

    if (-not $exists) {
        gcloud artifacts repositories create $Config.ArtifactRegistryRepository `
            --repository-format docker `
            --location $Config.Region `
            --description "WonderTale container images" `
            --project $Config.ProjectId | Out-Null
    }

    gcloud auth configure-docker "$($Config.Region)-docker.pkg.dev" --quiet | Out-Null
}

function Ensure-ServiceAccount {
    param([hashtable]$Config)

    $serviceAccountEmail = "$($Config.BackendServiceAccountName)@$($Config.ProjectId).iam.gserviceaccount.com"

    Write-Step "Ensuring backend service account exists"
    $exists = $false
    try {
        gcloud iam service-accounts describe $serviceAccountEmail --project $Config.ProjectId | Out-Null
        $exists = $true
    } catch {
        $exists = $false
    }

    if (-not $exists) {
        gcloud iam service-accounts create $Config.BackendServiceAccountName `
            --display-name "WonderTale backend runtime" `
            --project $Config.ProjectId | Out-Null
    }

    foreach ($role in @(
        "roles/cloudsql.client",
        "roles/secretmanager.secretAccessor"
    )) {
        gcloud projects add-iam-policy-binding $Config.ProjectId `
            --member "serviceAccount:$serviceAccountEmail" `
            --role $role `
            --quiet | Out-Null
    }

    return $serviceAccountEmail
}

function Upsert-SecretFromValue {
    param(
        [hashtable]$Config,
        [string]$SecretName,
        [string]$SecretValue
    )

    Assert-Value -Name $SecretName -Value $SecretValue

    $exists = $false
    try {
        gcloud secrets describe $SecretName --project $Config.ProjectId | Out-Null
        $exists = $true
    } catch {
        $exists = $false
    }

    if (-not $exists) {
        gcloud secrets create $SecretName `
            --replication-policy automatic `
            --project $Config.ProjectId | Out-Null
    }

    $tmp = [System.IO.Path]::GetTempFileName()
    try {
        Set-Content -Path $tmp -Value $SecretValue -NoNewline
        gcloud secrets versions add $SecretName `
            --data-file $tmp `
            --project $Config.ProjectId | Out-Null
    } finally {
        Remove-Item $tmp -ErrorAction SilentlyContinue
    }
}

function Ensure-SqlInstance {
    param(
        [hashtable]$Config,
        [string[]]$CreateArguments
    )

    Write-Step "Ensuring Cloud SQL instance exists"
    $exists = $false
    try {
        gcloud sql instances describe $Config.SqlInstanceName --project $Config.ProjectId | Out-Null
        $exists = $true
    } catch {
        $exists = $false
    }

    if (-not $exists) {
        & gcloud sql instances create $Config.SqlInstanceName @CreateArguments
    }
}

function Ensure-SqlDatabaseAndUser {
    param(
        [hashtable]$Config,
        [string]$DatabasePassword
    )

    Write-Step "Ensuring Cloud SQL database exists"
    $dbExists = & gcloud sql databases list `
        --instance $Config.SqlInstanceName `
        --project $Config.ProjectId `
        --format "value(name)"

    if (@($dbExists) -notcontains $Config.DatabaseName) {
        gcloud sql databases create $Config.DatabaseName `
            --instance $Config.SqlInstanceName `
            --project $Config.ProjectId | Out-Null
    }

    Write-Step "Ensuring Cloud SQL user exists"
    $users = & gcloud sql users list `
        --instance $Config.SqlInstanceName `
        --project $Config.ProjectId `
        --format "value(name)"

    if (@($users) -notcontains $Config.DatabaseUser) {
        gcloud sql users create $Config.DatabaseUser `
            --instance $Config.SqlInstanceName `
            --password $DatabasePassword `
            --project $Config.ProjectId | Out-Null
    } else {
        gcloud sql users set-password $Config.DatabaseUser `
            --instance $Config.SqlInstanceName `
            --password $DatabasePassword `
            --project $Config.ProjectId | Out-Null
    }
}

function Get-InstanceConnectionName {
    param([hashtable]$Config)

    return (& gcloud sql instances describe $Config.SqlInstanceName `
        --project $Config.ProjectId `
        --format "value(connectionName)").Trim()
}

function Get-DatabaseUrl {
    param(
        [hashtable]$Config,
        [string]$DatabasePassword,
        [string]$InstanceConnectionName
    )

    $encodedUser = [uri]::EscapeDataString($Config.DatabaseUser)
    $encodedPassword = [uri]::EscapeDataString($DatabasePassword)
    $encodedDbName = [uri]::EscapeDataString($Config.DatabaseName)
    $encodedSocket = [uri]::EscapeDataString("/cloudsql/$InstanceConnectionName")
    return "postgresql+asyncpg://$encodedUser`:$encodedPassword@/$encodedDbName?host=$encodedSocket"
}

function Build-BackendImage {
    param([hashtable]$Config)

    Write-Step "Building backend image with Cloud Build"
    $image = "$($Config.Region)-docker.pkg.dev/$($Config.ProjectId)/$($Config.ArtifactRegistryRepository)/wondertale-api:latest"
    Push-Location $Config.RepositoryRoot
    try {
        gcloud builds submit `
            --tag $image `
            --project $Config.ProjectId `
            . | Out-Null
    } finally {
        Pop-Location
    }
    return $image
}

function Deploy-Frontend {
    param(
        [hashtable]$Config,
        [string]$ApiUrl
    )

    Write-Step "Building and deploying frontend to Firebase Hosting"
    $frontendPath = Join-Path $Config.RepositoryRoot $Config.FrontendDir
    $envPath = Join-Path $frontendPath ".env.production.local"

    $apiBase = "$ApiUrl/api"
    $wsUri = [System.Uri]$ApiUrl
    $wsScheme = if ($wsUri.Scheme -eq "https") { "wss" } else { "ws" }
    $wsUrl = "{0}://{1}/ws/session" -f $wsScheme, $wsUri.Authority

    @(
        "VITE_API_BASE=$apiBase"
        "VITE_WS_URL=$wsUrl"
    ) | Set-Content -Path $envPath

    try {
        Push-Location $frontendPath
        try {
            npm ci
            npm run build
        } finally {
            Pop-Location
        }

        Push-Location $Config.RepositoryRoot
        try {
            try {
                firebase hosting:sites:create $Config.FirebaseHostingSiteId --project $Config.FirebaseProjectId | Out-Null
            } catch {
            }

            firebase target:apply hosting $Config.FirebaseHostingTarget $Config.FirebaseHostingSiteId `
                --project $Config.FirebaseProjectId | Out-Null

            firebase deploy `
                --only "hosting:$($Config.FirebaseHostingTarget)" `
                --project $Config.FirebaseProjectId
        } finally {
            Pop-Location
        }
    } finally {
        if (Test-Path $envPath) {
            Remove-Item $envPath -Force
        }
    }
}

function Get-CloudRunServiceUrl {
    param([hashtable]$Config)

    return (& gcloud run services describe $Config.BackendServiceName `
        --region $Config.Region `
        --project $Config.ProjectId `
        --format "value(status.url)").Trim()
}

function Publish-BaseSecrets {
    param(
        [hashtable]$Config,
        [string]$DatabaseUrl,
        [string]$DatabasePassword
    )

    Write-Step "Publishing secrets to Secret Manager"
    Upsert-SecretFromValue -Config $Config -SecretName "wondertale-google-api-key" -SecretValue (Get-EnvOrThrow "GOOGLE_API_KEY")
    Upsert-SecretFromValue -Config $Config -SecretName "wondertale-db-password" -SecretValue $DatabasePassword
    Upsert-SecretFromValue -Config $Config -SecretName "wondertale-database-url" -SecretValue $DatabaseUrl
    Upsert-SecretFromValue -Config $Config -SecretName "wondertale-r2-account-id" -SecretValue (Get-EnvOrThrow "R2_ACCOUNT_ID")
    Upsert-SecretFromValue -Config $Config -SecretName "wondertale-r2-access-key-id" -SecretValue (Get-EnvOrThrow "R2_ACCESS_KEY_ID")
    Upsert-SecretFromValue -Config $Config -SecretName "wondertale-r2-secret-access-key" -SecretValue (Get-EnvOrThrow "R2_SECRET_ACCESS_KEY")
    Upsert-SecretFromValue -Config $Config -SecretName "wondertale-r2-public-domain" -SecretValue (Get-EnvOrThrow "R2_PUBLIC_DOMAIN")

    $r2Endpoint = [Environment]::GetEnvironmentVariable("R2_ENDPOINT_URL")
    if (-not [string]::IsNullOrWhiteSpace($r2Endpoint)) {
        Upsert-SecretFromValue -Config $Config -SecretName "wondertale-r2-endpoint-url" -SecretValue $r2Endpoint
    }
}

function Get-SecretBindings {
    $bindings = @(
        "GOOGLE_API_KEY=wondertale-google-api-key:latest",
        "DATABASE_URL=wondertale-database-url:latest",
        "R2_ACCOUNT_ID=wondertale-r2-account-id:latest",
        "R2_ACCESS_KEY_ID=wondertale-r2-access-key-id:latest",
        "R2_SECRET_ACCESS_KEY=wondertale-r2-secret-access-key:latest",
        "R2_PUBLIC_DOMAIN=wondertale-r2-public-domain:latest"
    )

    $r2Endpoint = [Environment]::GetEnvironmentVariable("R2_ENDPOINT_URL")
    if (-not [string]::IsNullOrWhiteSpace($r2Endpoint)) {
        $bindings += "R2_ENDPOINT_URL=wondertale-r2-endpoint-url:latest"
    }

    return ($bindings -join ",")
}

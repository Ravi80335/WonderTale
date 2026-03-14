Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

# Globally disable gcloud colorization to avoid ANSI escape sequences in captured output
$env:CLOUDSDK_CORE_DISABLE_COLOR = "1"

function Write-Step {
    param([string]$Message)
    Write-Host ""
    Write-Host "==> $Message" -ForegroundColor Cyan
}

function Assert-GcloudSuccess {
    <#
    .SYNOPSIS
    Checks $LASTEXITCODE after a gcloud call and throws if non-zero.
    Call this immediately after every gcloud command.
    We cannot use a wrapper function because PowerShell's argument splatting
    can exceed Windows' 8191-char command line limit for long gcloud commands.
    #>
    param([string]$Label = "gcloud")

    if ($LASTEXITCODE -ne 0) {
        throw "$Label failed with exit code $LASTEXITCODE."
    }
}

function Test-GcloudResource {
    <#
    .SYNOPSIS
    Runs a gcloud describe command via a scriptblock. Returns $true if the
    resource exists, $false on NOT_FOUND. Throws on any other error.
    Usage: Test-GcloudResource { gcloud foo describe bar --project baz }
    #>
    param(
        [Parameter(Mandatory)]
        [scriptblock]$Command
    )

    $prevPref = $ErrorActionPreference
    $ErrorActionPreference = "SilentlyContinue"
    $errOutput = & $Command 2>&1
    $exitCode = $LASTEXITCODE
    $ErrorActionPreference = $prevPref

    if ($exitCode -eq 0) {
        return $true
    }

    $errText = ($errOutput | Where-Object { $_ -is [System.Management.Automation.ErrorRecord] }) -join "`n"
    if ($errText -match "NOT_FOUND|does not exist|HTTPError 404") {
        return $false
    }

    throw "Resource check failed unexpectedly (exit code $exitCode):`n$errText"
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
        ArtifactRegistryRepository = $ArtifactRegistryRepository
        BackendServiceName = $BackendServiceName
        MigrationJobName = $MigrationJobName
        BackendServiceAccountName = $BackendServiceAccountName
        SqlInstanceName = $SqlInstanceName
        DatabaseName = $DatabaseName
        DatabaseUser = $DatabaseUser
        DatabaseVersion = $DatabaseVersion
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
    Assert-GcloudSuccess "gcloud config set project"
    gcloud config set run/region $Config.Region | Out-Null
    Assert-GcloudSuccess "gcloud config set run/region"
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
        --project $Config.ProjectId | Out-Null
    Assert-GcloudSuccess "gcloud services enable"
}

function Ensure-ArtifactRegistryRepository {
    param([hashtable]$Config)

    Write-Step "Ensuring Artifact Registry repository exists"
    $exists = Test-GcloudResource {
        gcloud artifacts repositories describe $Config.ArtifactRegistryRepository `
            --location $Config.Region `
            --project $Config.ProjectId
    }

    if (-not $exists) {
        Write-Host "  Creating Artifact Registry repository..."
        gcloud artifacts repositories create $Config.ArtifactRegistryRepository `
            --repository-format docker `
            --location $Config.Region `
            --description "WonderTale container images" `
            --project $Config.ProjectId | Out-Null
        Assert-GcloudSuccess "gcloud artifacts repositories create"
    }

    gcloud auth configure-docker "$($Config.Region)-docker.pkg.dev" --quiet | Out-Null
    Assert-GcloudSuccess "gcloud auth configure-docker"
}

function Ensure-ServiceAccount {
    param([hashtable]$Config)

    $serviceAccountEmail = "$($Config.BackendServiceAccountName)@$($Config.ProjectId).iam.gserviceaccount.com"

    Write-Step "Ensuring backend service account exists"
    $exists = Test-GcloudResource {
        gcloud iam service-accounts describe $serviceAccountEmail --project $Config.ProjectId
    }

    if (-not $exists) {
        Write-Host "  Creating service account..."
        gcloud iam service-accounts create $Config.BackendServiceAccountName `
            --display-name "WonderTale backend runtime" `
            --project $Config.ProjectId | Out-Null
        Assert-GcloudSuccess "gcloud iam service-accounts create"
    }

    foreach ($role in @(
        "roles/cloudsql.client",
        "roles/secretmanager.secretAccessor"
    )) {
        Write-Host "  Binding $role..."
        gcloud projects add-iam-policy-binding $Config.ProjectId `
            --member "serviceAccount:$serviceAccountEmail" `
            --role $role `
            --condition=None `
            --quiet | Out-Null
        Assert-GcloudSuccess "gcloud projects add-iam-policy-binding $role"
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

    $exists = Test-GcloudResource {
        gcloud secrets describe $SecretName --project $Config.ProjectId
    }

    if (-not $exists) {
        Write-Host "  Creating secret $SecretName..."
        gcloud secrets create $SecretName `
            --replication-policy automatic `
            --project $Config.ProjectId | Out-Null
        Assert-GcloudSuccess "gcloud secrets create $SecretName"
    }

    $tmp = [System.IO.Path]::GetTempFileName()
    try {
        Set-Content -Path $tmp -Value $SecretValue -NoNewline
        gcloud secrets versions add $SecretName `
            --data-file $tmp `
            --project $Config.ProjectId | Out-Null
        Assert-GcloudSuccess "gcloud secrets versions add $SecretName"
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
    $exists = Test-GcloudResource {
        gcloud sql instances describe $Config.SqlInstanceName --project $Config.ProjectId
    }

    if (-not $exists) {
        Write-Host "  Creating Cloud SQL instance (this takes several minutes)..."
        & gcloud sql instances create $Config.SqlInstanceName @CreateArguments
        Assert-GcloudSuccess "gcloud sql instances create"
        Write-Host "  Cloud SQL instance created."
    }
}

function Ensure-SqlDatabaseAndUser {
    param(
        [hashtable]$Config,
        [string]$DatabasePassword
    )

    Write-Step "Ensuring Cloud SQL database exists"
    $dbList = & gcloud sql databases list `
        --instance $Config.SqlInstanceName `
        --project $Config.ProjectId `
        --format "value(name)"
    Assert-GcloudSuccess "gcloud sql databases list"

    if (@($dbList) -notcontains $Config.DatabaseName) {
        Write-Host "  Creating database $($Config.DatabaseName)..."
        gcloud sql databases create $Config.DatabaseName `
            --instance $Config.SqlInstanceName `
            --project $Config.ProjectId | Out-Null
        Assert-GcloudSuccess "gcloud sql databases create"
    }

    Write-Step "Ensuring Cloud SQL user exists"
    $users = & gcloud sql users list `
        --instance $Config.SqlInstanceName `
        --project $Config.ProjectId `
        --format "value(name)"
    Assert-GcloudSuccess "gcloud sql users list"

    if (@($users) -notcontains $Config.DatabaseUser) {
        Write-Host "  Creating user $($Config.DatabaseUser)..."
        gcloud sql users create $Config.DatabaseUser `
            --instance $Config.SqlInstanceName `
            --password $DatabasePassword `
            --project $Config.ProjectId | Out-Null
        Assert-GcloudSuccess "gcloud sql users create"
    } else {
        Write-Host "  Updating password for $($Config.DatabaseUser)..."
        gcloud sql users set-password $Config.DatabaseUser `
            --instance $Config.SqlInstanceName `
            --password $DatabasePassword `
            --project $Config.ProjectId | Out-Null
        Assert-GcloudSuccess "gcloud sql users set-password"
    }
}

function Get-InstanceConnectionName {
    param([hashtable]$Config)

    $result = & gcloud sql instances describe $Config.SqlInstanceName `
        --project $Config.ProjectId `
        --format "value(connectionName)"
    Assert-GcloudSuccess "gcloud sql instances describe"
    return $result.Trim()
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
    return "postgresql+asyncpg://${encodedUser}:${encodedPassword}@/${encodedDbName}?host=${encodedSocket}"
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
            . | Out-Host
        Assert-GcloudSuccess "gcloud builds submit"
    } finally {
        Pop-Location
    }
    return $image
}

function Get-CloudRunServiceUrl {
    param([hashtable]$Config)

    $result = & gcloud run services describe $Config.BackendServiceName `
        --region $Config.Region `
        --project $Config.ProjectId `
        --format "value(status.url)"
    Assert-GcloudSuccess "gcloud run services describe"
    return $result.Trim()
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

function Deploy-CloudRunService {
    <#
    .SYNOPSIS
    Deploys a Cloud Run service using a temporary --flags-file to avoid
    Windows' 8191-char command line length limit. The combined length of
    --image, --set-env-vars, and --update-secrets easily exceeds that.
    #>
    param(
        [hashtable]$Config,
        [string]$ServiceName,
        [string]$Image,
        [string]$ServiceAccountEmail,
        [string]$InstanceConnectionName,
        [string]$EnvVars,
        [string]$SecretBindings,
        [int]$Cpu = 1,
        [string]$Memory = "1Gi",
        [int]$Concurrency = 10,
        [int]$MinInstances = 1,
        [int]$MaxInstances = 2,
        [int]$Timeout = 900
    )

    $flagsContent = @"
--image: $Image
--region: $($Config.Region)
--project: $($Config.ProjectId)
--service-account: $ServiceAccountEmail
--allow-unauthenticated: true
--cpu: "$Cpu"
--memory: $Memory
--concurrency: "$Concurrency"
--min-instances: "$MinInstances"
--max-instances: "$MaxInstances"
--timeout: "$Timeout"
--add-cloudsql-instances: $InstanceConnectionName
--set-env-vars: $EnvVars
--update-secrets: $SecretBindings
"@

    $flagsFile = [System.IO.Path]::GetTempFileName()
    try {
        Set-Content -Path $flagsFile -Value $flagsContent -Encoding utf8
        gcloud run deploy $ServiceName --flags-file=$flagsFile
        Assert-GcloudSuccess "gcloud run deploy $ServiceName"
    } finally {
        Remove-Item $flagsFile -ErrorAction SilentlyContinue
    }
}

function Deploy-CloudRunJob {
    <#
    .SYNOPSIS
    Deploys a Cloud Run job using a temporary --flags-file.
    #>
    param(
        [hashtable]$Config,
        [string]$JobName,
        [string]$Image,
        [string]$ServiceAccountEmail,
        [string]$InstanceConnectionName,
        [string]$EnvVars,
        [string]$SecretBindings
    )

    $flagsContent = @"
--image: $Image
--region: $($Config.Region)
--project: $($Config.ProjectId)
--service-account: $ServiceAccountEmail
--cpu: "1"
--memory: 1Gi
--task-timeout: "1800"
--max-retries: "1"
--tasks: "1"
--add-cloudsql-instances: $InstanceConnectionName
--set-env-vars: $EnvVars
--update-secrets: $SecretBindings
"@

    $flagsFile = [System.IO.Path]::GetTempFileName()
    try {
        Set-Content -Path $flagsFile -Value $flagsContent -Encoding utf8
        gcloud run jobs deploy $JobName --flags-file=$flagsFile
        Assert-GcloudSuccess "gcloud run jobs deploy $JobName"
    } finally {
        Remove-Item $flagsFile -ErrorAction SilentlyContinue
    }
}

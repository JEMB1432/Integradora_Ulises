param(
    [string]$DataDirectory = 'D:\quickui-sandbox-26c260011cf6'
)

$ErrorActionPreference = 'Stop'
$mysqlBin = 'C:\Program Files\MySQL\MySQL Server 8.0\bin'
$java = 'C:\Program Files\Java\jdk-21\bin\java.exe'
$data = (Resolve-Path -LiteralPath $DataDirectory).ProviderPath
$schema = Join-Path $PSScriptRoot '..\backend\dynamodb\001-create-catalog.json'
$schemaJson = Get-Content -LiteralPath $schema -Raw -Encoding UTF8
$tableName = ($schemaJson | ConvertFrom-Json).TableName
$tableRequest = @{ TableName = $tableName } | ConvertTo-Json -Compress
$dynamoData = Join-Path $data 'dynamo-data'
$services = @()
$existingServices = @{}

function Test-LocalPort([int]$Port) {
    $connection = [Net.Sockets.TcpClient]::new()
    try {
        return $connection.ConnectAsync('127.0.0.1', $Port).Wait(500) -and $connection.Connected
    } catch [AggregateException] {
        return $false
    } finally {
        $connection.Dispose()
    }
}

function Invoke-LocalDynamo([string]$Operation, [string]$Body) {
    $date = [DateTime]::UtcNow.ToString('yyyyMMdd')
    # DynamoDB Local accepts a placeholder signature for requests to this emulator.
    $signature = '0' * 64
    $response = $Body | curl.exe -sS --max-time 10 -X POST 'http://127.0.0.1:8000' -H 'Content-Type: application/x-amz-json-1.0' `
        -H "X-Amz-Target: DynamoDB_20120810.$Operation" -H "X-Amz-Date: ${date}T000000Z" `
        -H "Authorization: AWS4-HMAC-SHA256 Credential=local/$date/us-east-1/dynamodb/aws4_request, SignedHeaders=host;x-amz-date, Signature=$signature" `
        --data-binary '@-'
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo conectar a DynamoDB Local.' }
    return ($response | ConvertFrom-Json)
}

function Find-LocalDatabase([int]$Port, [string]$ExpectedProgram, [string]$DataArgument) {
    if (-not (Test-LocalPort $Port)) { return }

    $listeners = @(Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue |
        Where-Object { $_.LocalAddress -in '127.0.0.1', '0.0.0.0', '::', '::ffff:127.0.0.1' } |
        Select-Object -ExpandProperty OwningProcess -Unique)
    if ($listeners.Count -eq 1) {
        $process = Get-CimInstance Win32_Process -Filter "ProcessId = $($listeners[0])"
        if ($process.Name -eq $ExpectedProgram -and
            $process.CommandLine -match "(?:^|\s)$DataArgument(?:\s|$)") {
            return Get-Process -Id $listeners[0]
        }
    }
    throw "El puerto $Port está ocupado por otro servicio. Revisa qué proceso lo usa antes de continuar."
}

$mysqlDataPattern = [regex]::Escape((Join-Path $data 'mysql'))
$dynamoDataPattern = [regex]::Escape($dynamoData)
$existingServices[3307] = Find-LocalDatabase 3307 'mysqld.exe' ('"?--datadir="?{0}"?' -f $mysqlDataPattern)
$existingServices[8000] = Find-LocalDatabase 8000 'java.exe' ('-dbPath\s+"?{0}"?' -f $dynamoDataPattern)
New-Item -ItemType Directory -Path $dynamoData -Force | Out-Null

try {
    if (-not $existingServices[3307]) {
        $services += Start-Process "$mysqlBin\mysqld.exe" -WindowStyle Hidden -PassThru -ArgumentList @(
            '--no-defaults', '--console', "--datadir=`"$data\mysql`"", '--bind-address=127.0.0.1', '--port=3307', '--mysqlx=OFF'
        ) -RedirectStandardError "$data\mysql-paypal.log"
    }
    if (-not $existingServices[8000]) {
        $services += Start-Process $java -WindowStyle Hidden -PassThru -ArgumentList @(
            '-Xmx128m', "-Djava.library.path=`"$data\DynamoDBLocal_lib`"", '-jar', "`"$data\DynamoDBLocal.jar`"",
            '-sharedDb', '-dbPath', "`"$dynamoData`"", '-port', '8000'
        ) -RedirectStandardOutput "$data\dynamo-paypal.log" -RedirectStandardError "$data\dynamo-paypal.err"
    }

    $watchedServices = $services + @($existingServices.Values | Where-Object { $_ })
    $ready = $false
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
        if ($watchedServices.Where({ $_.HasExited }).Count) {
            throw "Una base se cerró durante el arranque. Revisa mysql-paypal.log y dynamo-paypal.err en $data."
        }
        if ((Test-LocalPort 3307) -and (Test-LocalPort 8000)) { $ready = $true; break }
        Start-Sleep -Seconds 2
    }
    if (-not $ready) { throw "Las bases no abrieron sus puertos. Revisa los archivos de registro en $data." }

    $description = Invoke-LocalDynamo 'DescribeTable' $tableRequest
    if (-not $description.Table -and $description.__type -like '*ResourceNotFoundException') {
        $created = Invoke-LocalDynamo 'CreateTable' $schemaJson
        $description = Invoke-LocalDynamo 'DescribeTable' $tableRequest
        if (-not $created.TableDescription -and -not $description.Table) {
            throw "No se pudo crear la tabla $($tableName): $($created.message)"
        }
    }
    for ($attempt = 0; $description.Table -and $description.Table.TableStatus -ne 'ACTIVE' -and $attempt -lt 10; $attempt++) {
        Start-Sleep -Seconds 1
        $description = Invoke-LocalDynamo 'DescribeTable' $tableRequest
    }
    if (-not $description.Table -or $description.Table.TableStatus -ne 'ACTIVE') {
        $detail = if ($description.message) { $description.message } else { $description.Table.TableStatus }
        throw "La tabla $tableName no está lista: $detail"
    }

    Write-Host 'MySQL (3307) y DynamoDB Local (8000) están listos.'
    if ($services.Count) {
        Write-Host 'Deja abierta esta terminal mientras usas las bases locales.'
        while (-not $watchedServices.Where({ $_.HasExited }).Count) {
            Start-Sleep -Seconds 2
        }
        throw "Una base local se cerró. Revisa los registros en $data."
    }
} finally {
    foreach ($service in $services) {
        if (-not $service.HasExited) { Stop-Process -Id $service.Id }
    }
}

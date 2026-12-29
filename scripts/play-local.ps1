param(
    [int]$ApiPort = 8010,
    [int]$WebPort = 5173
)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$backend = Join-Path $root 'backend'
$python = Join-Path $backend '.venv\Scripts\python.exe'
$previous = @{}
foreach ($name in 'DATABASE_URL', 'VITE_API_MODE', 'R103_API_ORIGIN', 'PYTHONUTF8') {
    $previous[$name] = [Environment]::GetEnvironmentVariable($name)
}

$server = $null
$health = $null
Push-Location $backend
try {
    if (!(Test-Path $python) -or !(Test-Path '.env') -or !(Test-Path '../frontend/node_modules')) {
        throw 'Run scripts/setup-local.ps1 first.'
    }
    $ports = [Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners().Port
    if ($ApiPort -eq $WebPort -or $ports -contains $ApiPort -or $ports -contains $WebPort) {
        throw 'Choose unused, distinct ports with -ApiPort and -WebPort.'
    }
    $env:PYTHONUTF8 = '1'
    $env:DATABASE_URL = 'sqlite+aiosqlite:///../tmp/resident103-play.sqlite3'
    $env:R103_API_ORIGIN = "http://127.0.0.1:$ApiPort"
    $env:VITE_API_MODE = 'real'
    New-Item -Path '../tmp' -ItemType Directory -Force | Out-Null
    & $python -m app.engine.validate
    if ($LASTEXITCODE) { throw 'Scenario validation failed' }
    & $python -m alembic upgrade head
    if ($LASTEXITCODE) { throw 'Database setup failed' }

    $server = Start-Process -FilePath $python -ArgumentList @(
        '-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', $ApiPort
    ) -WorkingDirectory $backend -WindowStyle Hidden -PassThru -RedirectStandardError (Join-Path $root 'tmp/play-server.log')
    for ($i = 0; $i -lt 30; $i++) {
        if ($server.HasExited) { throw 'API failed to start. See tmp/play-server.log.' }
        try {
            $health = Invoke-RestMethod "$env:R103_API_ORIGIN/health" -TimeoutSec 1
            if ($health.service -eq 'resident-103') { break }
        } catch {
            Start-Sleep -Milliseconds 300
        }
    }
    if ($server.HasExited -or $health.service -ne 'resident-103') { throw 'API unavailable' }
    Set-Location '../frontend'
    npm.cmd run dev -- --host 127.0.0.1 --port $WebPort --strictPort
} finally {
    if ($server -and !$server.HasExited) {
        # The Windows venv launcher runs uvicorn in a child process.
        Get-CimInstance Win32_Process -Filter "ParentProcessId=$($server.Id) AND Name='python.exe'" |
            ForEach-Object { Stop-Process -Id $_.ProcessId -ErrorAction SilentlyContinue }
        if (!$server.HasExited) { Stop-Process -InputObject $server -ErrorAction SilentlyContinue }
    }
    foreach ($name in $previous.Keys) {
        [Environment]::SetEnvironmentVariable($name, $previous[$name])
    }
    Pop-Location
}

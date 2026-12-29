param(
    [string]$KnowledgeBase = "$HOME\Downloads\resident103_ai_npc_kb_v1.2.zip"
)

$ErrorActionPreference = 'Stop'
Push-Location (Split-Path $PSScriptRoot)
try {
    $kb = 'backend/server/scenario/kb'
    if (!(Test-Path "$kb/kb_manifest.json")) {
        $hash = (Get-FileHash -LiteralPath $KnowledgeBase -Algorithm SHA256).Hash
        if ($hash -ne 'f0b5fc49c31e0c8315534f187eafa2e79cba68b83194f97a36b0ebc818dc877c') {
            throw 'Unexpected RESIDENT-103 KB release'
        }
        New-Item -ItemType Directory -Force $kb | Out-Null
        tar -xf $KnowledgeBase --strip-components 1 -C $kb
        if ($LASTEXITCODE) { throw 'KB installation failed' }
    }

    if (!(Test-Path backend/.env)) {
        $password = [guid]::NewGuid().ToString('N')
        $secret = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
        @(
            "POSTGRES_PASSWORD=$password"
            "DATABASE_URL=postgresql+asyncpg://resident:$password@127.0.0.1:55473/postgres"
            "GUEST_SECRET=$secret"
        ) | Set-Content -Encoding ascii backend/.env
    }
    if (!(Test-Path frontend/.env.local)) {
        Set-Content -Encoding ascii frontend/.env.local 'VITE_API_MODE=real'
    }

    if (!(Test-Path backend/.venv/Scripts/python.exe)) {
        python -m venv backend/.venv
        if ($LASTEXITCODE) { throw 'Python setup failed' }
    }
    npm.cmd --prefix frontend ci
    if ($LASTEXITCODE) { throw 'npm ci failed' }
    Set-Location backend
    .\.venv\Scripts\python.exe -m pip install -e '.[dev]'
    if ($LASTEXITCODE) { throw 'Python installation failed' }
    .\.venv\Scripts\python.exe -m app.engine.validate
    if ($LASTEXITCODE) { throw 'Scenario validation failed' }
    Write-Output 'Ready. Start PostgreSQL and run the migration as described in docs/development/game-server.md.'
} finally {
    Pop-Location
}

<# :
@echo off
title Lantern
setlocal
set "LANTERN_BAT=%~f0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "iex ([IO.File]::ReadAllText($env:LANTERN_BAT))"
echo.
pause
exit /b
#>

# Everything below is PowerShell. The lines above just launch it.
$dir = Split-Path -Parent $env:LANTERN_BAT
Set-Location -LiteralPath $dir
$envFile = Join-Path $dir '.env'
$example = Join-Path $dir '.env.example'

function Say($text, $color = 'Gray') { Write-Host $text -ForegroundColor $color }

function Ask-Id($label, [switch]$Optional) {
    while ($true) {
        $v = "$(Read-Host $label)".Trim()
        if ($Optional -and -not $v) { return '' }
        if ($v -match '^\d{15,21}$') { return $v }
        Say '  That does not look like a Discord ID (it should be a long number). Try again.' Yellow
    }
}

function Ask-Token {
    while ($true) {
        $secure = Read-Host 'Bot token (hidden while you paste)' -AsSecureString
        $v = ([Net.NetworkCredential]::new('', $secure).Password).Trim()
        if ($v -match '^[\w-]+\.[\w-]+\.[\w-]+$') { return $v }
        Say '  That does not look like a bot token (three parts with dots between). Try again. Right-click also pastes.' Yellow
    }
}

function Ask-Password {
    while ($true) {
        $secure = Read-Host 'Choose a password for the dashboard page (8 or more characters, hidden)' -AsSecureString
        $v = [Net.NetworkCredential]::new('', $secure).Password
        if ($v.Length -ge 8 -and $v -eq $v.Trim() -and -not $v.Contains("'")) { return $v }
        Say "  Use at least 8 characters, with no ' and no spaces at either end." Yellow
    }
}

Say ''
Say '  LANTERN' Yellow
Say ''

if (-not (Test-Path -LiteralPath (Join-Path $dir 'docker-compose.yml')) -or -not (Test-Path -LiteralPath $example)) {
    Say 'Put this file inside your Lantern-Bot folder (next to docker-compose.yml), then double-click it again.' Red
    return
}
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    Say 'Docker is not installed. Get Docker Desktop: https://www.docker.com/products/docker-desktop/' Red
    return
}

$setup = $true
if (Test-Path -LiteralPath $envFile) {
    $a = Read-Host 'Your settings are already saved. Press Enter to start, or type E to enter them again'
    $setup = "$a".Trim() -eq 'e'
}

if ($setup) {
    Say 'Paste each value and press Enter.'
    Say ''
    $values = [ordered]@{
        DISCORD_TOKEN     = Ask-Token
        GUILD_ID          = Ask-Id 'Server ID'
        OWNER_ID          = Ask-Id 'Your user ID'
        STATUS_CHANNEL_ID = Ask-Id 'Status channel ID'
        ALERT_CHANNEL_ID  = Ask-Id 'Alert channel ID (just press Enter to use the status channel)' -Optional
    }
    # Start from the existing .env if there is one, so other settings are kept.
    $source = if (Test-Path -LiteralPath $envFile) { $envFile } else { $example }
    $lines = [Collections.Generic.List[string]]([string[]][IO.File]::ReadAllLines($source))
    foreach ($key in $values.Keys) {
        $found = $false
        for ($i = 0; $i -lt $lines.Count; $i++) {
            if ($lines[$i] -match "^\s*$key\s*=") { $lines[$i] = "$key=$($values[$key])"; $found = $true }
        }
        if (-not $found) { $lines.Add("$key=$($values[$key])") }
    }
    [IO.File]::WriteAllLines($envFile, $lines)
    Say 'Settings saved.' Green
}

# Also runs for settings saved before the dashboard existed.
if (-not (Select-String -LiteralPath $envFile -Pattern '^\s*DASHBOARD_PASSWORD\s*=\s*\S' -Quiet)) {
    Say ''
    $password = Ask-Password
    $lines = @([IO.File]::ReadAllLines($envFile) | Where-Object { $_ -notmatch '^\s*DASHBOARD_PASSWORD\s*=' })
    # Single quotes stop Docker from reading $ and # as anything special.
    $lines += "DASHBOARD_PASSWORD='$password'"
    [IO.File]::WriteAllLines($envFile, [string[]]$lines)
    Say 'Password saved. To change it later, delete the DASHBOARD_PASSWORD line in .env and run this again.' Green
}

docker info *> $null
if ($LASTEXITCODE -ne 0) {
    Say 'Docker is not running. Opening Docker Desktop, this can take a minute or two...'
    $app = "$env:ProgramFiles\Docker\Docker\Docker Desktop.exe"
    if (Test-Path -LiteralPath $app) { Start-Process $app }
    for ($i = 0; $i -lt 36; $i++) {
        Start-Sleep -Seconds 5
        docker info *> $null
        if ($LASTEXITCODE -eq 0) { break }
    }
    if ($LASTEXITCODE -ne 0) {
        Say 'Docker still is not ready. Open Docker Desktop yourself, wait until it says it is running, then double-click this again.' Red
        return
    }
}

Say ''
Say 'Starting Lantern (the first time takes a few minutes)...'
docker compose up -d --build
if ($LASTEXITCODE -eq 0) { docker compose up -d --no-deps --force-recreate lantern }
if ($LASTEXITCODE -ne 0) {
    Say 'Docker could not start Lantern. Screenshot the error text above and send it to Claude.' Red
    return
}

Say 'Waiting for Lantern to connect to Discord...'
$logs = ''
for ($i = 0; $i -lt 15; $i++) {
    Start-Sleep -Seconds 3
    $logs = (docker compose logs --no-log-prefix lantern 2>&1 | Out-String)
    if ($logs -match 'lit as|invalid token|Missing settings|disallowed') { break }
}
if ($logs -match 'lit as') {
    Start-Sleep -Seconds 8
    $logs = (docker compose logs --no-log-prefix lantern 2>&1 | Out-String)
}

Say ''
if ($logs -match 'invalid token') {
    Say 'Discord rejected the bot token. Double-click this again, type E, and paste a fresh token.' Red
} elseif ($logs -match 'Missing Access|Missing Permissions|Unknown Channel') {
    Say 'Lantern is on, but it cannot post in your channel.' Yellow
    Say 'Check the channel ID, and in Discord: Edit Channel > Permissions > add Lantern and allow'
    Say 'View Channel, Send Messages, Embed Links, Attach Files, Read Message History.'
} elseif ($logs -match 'Could not update the status board|Docker check failed') {
    Say 'Lantern is on, but something is not right yet. Send this to Claude:' Yellow
    Say $logs
} elseif ($logs -match 'No pictures') {
    Say 'Lantern is lit, but without pictures.' Yellow
    Say 'In Discord: Edit Channel > Permissions > add Lantern and allow Attach Files.'
} elseif ($logs -match 'lit as') {
    Say 'Lantern is lit! Check your status channel in Discord.' Green
    Say 'You can close this window. Lantern keeps running.'
} else {
    Say 'Lantern has not said it is ready. Send this to Claude:' Yellow
    Say $logs
}

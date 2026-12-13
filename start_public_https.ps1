<#
.SYNOPSIS
  Запуск «ПитСтоп MVP» с автоматическим бесплатным HTTPS-туннелем!
  Работает с ЛЮБОГО телефона (4G/LTE, вузовский Wi-Fi, домашний Wi-Fi с изоляцией, даже с VPN).
  Никаких дополнительных программ и регистраций не требуется (используется встроенный в Windows OpenSSH).
#>

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

Write-Host ""
Write-Host "==================================================================" -ForegroundColor Cyan
Write-Host "   ПИТСТОП MVP — ПУБЛИЧНЫЙ HTTPS-РЕЖИМ (4G / ВУЗ / ЛЮБОЙ WI-FI)" -ForegroundColor White
Write-Host "==================================================================" -ForegroundColor Cyan
Write-Host ""

$port = if ($env:PORT) { [int]$env:PORT } else { 3000 }

# 1. Проверяем Node.js и встроенный ssh.exe
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "[ОШИБКА] Node.js не найден! Установите Node.js LTS с https://nodejs.org/" -ForegroundColor Red
    exit 1
}
if (-not (Get-Command ssh.exe -ErrorAction SilentlyContinue)) {
    Write-Host "[ОШИБКА] Не найден встроенный OpenSSH (ssh.exe)." -ForegroundColor Red
    exit 1
}

# 2. При необходимости устанавливаем зависимости и собираем проект
if (-not (Test-Path (Join-Path $PSScriptRoot "node_modules"))) {
    Write-Host "[1/4] Установка зависимостей..." -ForegroundColor Yellow
    npm install --no-audit --no-fund
}
if ((-not (Test-Path (Join-Path $PSScriptRoot "client\dist\index.html"))) -or (-not (Test-Path (Join-Path $PSScriptRoot "server\dist\index.js")))) {
    Write-Host "[2/4] Сборка проекта..." -ForegroundColor Yellow
    npm run build
}

# 3. Запускаем (или переиспользуем) сервер ПитСтоп в фоне
function Test-PitStop([int]$p) {
    try {
        $r = Invoke-WebRequest -Uri "http://127.0.0.1:$p/api/health" -UseBasicParsing -TimeoutSec 2
        return ($r.StatusCode -eq 200 -and $r.Content -match '"lanIp"')
    } catch { return $false }
}

$serverProc = $null
if (-not (Test-PitStop $port)) {
    Write-Host "[3/4] Запускаем сервер ПитСтоп на порту $port..." -ForegroundColor Cyan
    $serverProc = Start-Process -FilePath "node" -ArgumentList "server\dist\index.js" -WorkingDirectory $PSScriptRoot -PassThru -WindowStyle Minimized
    for ($i = 0; $i -lt 20; $i++) {
        Start-Sleep -Milliseconds 400
        if (Test-PitStop $port) { break }
    }
    if (-not (Test-PitStop $port)) {
        Write-Host "[ОШИБКА] Сервер не успел стартовать на порту $port." -ForegroundColor Red
        exit 1
    }
} else {
    Write-Host "[OK] Сервер ПитСтоп уже работает на порту $port" -ForegroundColor Green
}

# 4. Открываем публичный HTTPS-туннель через встроенный ssh.exe -> localhost.run
Write-Host "[4/4] Получаем публичный HTTPS-адрес для QR-кода..." -ForegroundColor Cyan
$outFile = Join-Path $env:TEMP "pitstop_tunnel_out.txt"
$errFile = Join-Path $env:TEMP "pitstop_tunnel_err.txt"
Remove-Item $outFile, $errFile -Force -ErrorAction SilentlyContinue

$sshProc = Start-Process -FilePath "ssh.exe" `
    -ArgumentList "-o StrictHostKeyChecking=no -o ServerAliveInterval=30 -R 80:127.0.0.1:$port nokey@localhost.run" `
    -RedirectStandardOutput $outFile `
    -RedirectStandardError $errFile `
    -PassThru -WindowStyle Hidden

$publicUrl = $null
for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Milliseconds 500
    if (Test-Path $outFile) {
        $txt = Get-Content $outFile -Raw -ErrorAction SilentlyContinue
        if ($txt -match '(https://[a-zA-Z0-9.-]+\.lhr\.life)') {
            $publicUrl = $Matches[1]
            break
        }
    }
    if ($sshProc.HasExited) { break }
}

if (-not $publicUrl) {
    Write-Host "[ОШИБКА] Не удалось получить публичный HTTPS-адрес (проверьте интернет)." -ForegroundColor Red
    if ($sshProc -and -not $sshProc.HasExited) { Stop-Process -Id $sshProc.Id -Force }
    exit 1
}

# Сообщаем серверу новый публичный URL (чтобы QR-код сразу переключился на HTTPS!)
try {
    $body = @{ url = $publicUrl } | ConvertTo-Json
    Invoke-RestMethod -Uri "http://127.0.0.1:$port/api/public-url" -Method Post -ContentType "application/json" -Body $body | Out-Null
} catch {
    # Если работал старый процесс сервера до обновления — перезапустим его с PUBLIC_URL!
    Write-Host "[INFO] Обновляю запущенный сервер с новым PUBLIC_URL..." -ForegroundColor Yellow
    Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | ForEach-Object {
        Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue
    }
    Start-Sleep -Seconds 1
    $env:PUBLIC_URL = $publicUrl
    $serverProc = Start-Process -FilePath "node" -ArgumentList "server\dist\index.js" -WorkingDirectory $PSScriptRoot -PassThru -WindowStyle Minimized
    Start-Sleep -Seconds 2
}

Write-Host ""
Write-Host "==================================================================" -ForegroundColor Green
Write-Host "   ГОТОВО! СКАНИРУЙТЕ QR НА ЭКРАНЕ С ЛЮБОГО ТЕЛЕФОНА (4G/Wi-Fi)!" -ForegroundColor White
Write-Host "==================================================================" -ForegroundColor Green
Write-Host "   Публичный адрес для телефонов: $publicUrl/play/PITSTOP" -ForegroundColor Cyan
Write-Host "   Экран-сцена (открывается):     http://localhost:$port/stage/PITSTOP" -ForegroundColor White
Write-Host "   Админка и лиды:                http://localhost:$port/admin" -ForegroundColor White
Write-Host ""
Write-Host "   НЕ ЗАКРЫВАЙТЕ ЭТО ОКНО, пока идёт шоу (оно держит HTTPS-туннель)." -ForegroundColor Yellow
Write-Host "   Нажмите Ctrl+C, когда закончите демонстрацию." -ForegroundColor DarkGray
Write-Host ""

Start-Process "http://localhost:$port/stage/PITSTOP"

try {
    Wait-Process -Id $sshProc.Id
} finally {
    if ($sshProc -and -not $sshProc.HasExited) { Stop-Process -Id $sshProc.Id -Force -ErrorAction SilentlyContinue }
    if ($serverProc -and -not $serverProc.HasExited) { Stop-Process -Id $serverProc.Id -Force -ErrorAction SilentlyContinue }
}

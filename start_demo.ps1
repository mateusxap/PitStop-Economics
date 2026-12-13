<#
.SYNOPSIS
  Удобный запуск «ПитСтоп MVP» в один клик (Windows PowerShell).
  Параметр -TargetPath задаёт страницу, которая откроется автоматически:
    "/"              — главная панель (все режимы)
    "/stage/PITSTOP" — сразу экран-сцена проектора с QR-кодом для телефонов!
    "/demo"          — демо на одном экране (сцена + эмулятор телефона)
    "/admin"         — кабинет организатора и выгрузка лидов CSV
#>

param(
    [string]$TargetPath = "/"
)

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

Write-Host ""
Write-Host "==============================================================" -ForegroundColor Cyan
Write-Host "   ПИТСТОП MVP — Автономная шоу-платформа для мероприятий" -ForegroundColor White
Write-Host "==============================================================" -ForegroundColor Cyan
Write-Host ""

$port = if ($env:PORT) { [int]$env:PORT } else { 3000 }

function Test-PitStopRunning([int]$p) {
    try {
        $resp = Invoke-WebRequest -Uri "http://127.0.0.1:$p/api/health" -UseBasicParsing -TimeoutSec 2
        if ($resp.StatusCode -eq 200 -and $resp.Content -match '"lanIp"') {
            return $true
        }
    } catch {}
    return $false
}

function Test-PortInUse([int]$p) {
    $conn = Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue
    return ($null -ne $conn)
}

# 0. Если наш сервер ПитСтоп уже работает на этом порту — просто открываем нужный экран!
if (Test-PitStopRunning $port) {
    $url = "http://localhost:$port$TargetPath"
    Write-Host "[OK] Сервер ПитСтоп уже работает на порту $port!" -ForegroundColor Green
    Write-Host "     Открываю в браузере: $url" -ForegroundColor Cyan
    Start-Process $url
    exit 0
}

# Если порт занят другой сторонней программой — автоматически подберём свободный (3001..3020)
while (Test-PortInUse $port) {
    Write-Host "[INFO] Порт $port занят другой программой — пробую порт $($port + 1)..." -ForegroundColor Yellow
    $port += 1
    if (Test-PitStopRunning $port) {
        $url = "http://localhost:$port$TargetPath"
        Write-Host "[OK] Сервер ПитСтоп уже работает на порту $port! Открываю: $url" -ForegroundColor Green
        Start-Process $url
        exit 0
    }
    if ($port -gt 3020) {
        Write-Host "[ОШИБКА] Не удалось найти свободный порт в диапазоне 3000–3020." -ForegroundColor Red
        exit 1
    }
}

$env:PORT = "$port"
$url = "http://localhost:$port$TargetPath"

# 1. Проверяем Node.js
$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodeCmd) {
    Write-Host "[ОШИБКА] Node.js не найден на компьютере!" -ForegroundColor Red
    Write-Host "Скачайте и установите Node.js LTS (версия 22 или 24) с сайта: https://nodejs.org/" -ForegroundColor Yellow
    Write-Host "После установки закройте это окно и снова запустите батник." -ForegroundColor Yellow
    exit 1
}

$nodeVer = & node -v
Write-Host "[OK] Найден Node.js $nodeVer" -ForegroundColor Green

# 2. Устанавливаем зависимости, если node_modules ещё нет
if (-not (Test-Path (Join-Path $PSScriptRoot "node_modules"))) {
    Write-Host "[1/3] Первичная установка зависимостей (займёт ~30–60 секунд)..." -ForegroundColor Yellow
    npm install --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[ОШИБКА] Не удалось выполнить npm install." -ForegroundColor Red
        exit 1
    }
} else {
    Write-Host "[OK] Зависимости уже установлены" -ForegroundColor Green
}

# 3. Собираем проект, если dist ещё не собран
$clientDist = Join-Path $PSScriptRoot "client\dist\index.html"
$serverDist = Join-Path $PSScriptRoot "server\dist\index.js"
if ((-not (Test-Path $clientDist)) -or (-not (Test-Path $serverDist))) {
    Write-Host "[2/3] Сборка интерфейса и сервера..." -ForegroundColor Yellow
    npm run build
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[ОШИБКА] Сборка завершилась с ошибкой." -ForegroundColor Red
        exit 1
    }
} else {
    Write-Host "[OK] Сборка уже готова" -ForegroundColor Green
}

# 4. Запускаем сервер и открываем нужный экран
Write-Host "[3/3] Запускаем сервер ПитСтоп на порту $port..." -ForegroundColor Cyan
Write-Host "      Откроется экран: $url" -ForegroundColor Cyan
Write-Host "      Чтобы остановить сервер, закройте это окно или нажмите Ctrl+C." -ForegroundColor DarkGray
Write-Host ""

Start-Job -ScriptBlock {
    param($targetUrl)
    Start-Sleep -Seconds 2
    Start-Process $targetUrl
} -ArgumentList $url | Out-Null

npm start

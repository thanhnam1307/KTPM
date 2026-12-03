# Khởi động toàn bộ 6 Microservices (FastAPI) + Frontend (Vite) chạy local trên Windows
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$LogDir = Join-Path $Root "logs"
$PidFile = Join-Path $Root ".bookverse_pids.json"

New-Item -ItemType Directory -Force -Path $LogDir | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $Root "data") | Out-Null

$services = @(
    @{ Name = "auth-service";         Module = "services.auth_service.main:app";         Port = 8001 },
    @{ Name = "book-service";         Module = "services.book_service.main:app";         Port = 8002 },
    @{ Name = "payment-service";      Module = "services.payment_service.main:app";      Port = 8004 },
    @{ Name = "notification-service"; Module = "services.notification_service.main:app"; Port = 8005 },
    @{ Name = "order-service";        Module = "services.order_service.main:app";        Port = 8003 },
    @{ Name = "api-gateway";          Module = "services.api_gateway.main:app";          Port = 8000 }
)

$pids = @()

foreach ($svc in $services) {
    $outLog = Join-Path $LogDir "$($svc.Name).out.log"
    $errLog = Join-Path $LogDir "$($svc.Name).err.log"
    Write-Host "Starting $($svc.Name) on port $($svc.Port)..." -ForegroundColor Cyan
    $proc = Start-Process -FilePath "python" `
        -ArgumentList "-m", "uvicorn", $svc.Module, "--host", "127.0.0.1", "--port", "$($svc.Port)" `
        -WorkingDirectory $Root `
        -RedirectStandardOutput $outLog `
        -RedirectStandardError $errLog `
        -WindowStyle Hidden `
        -PassThru
    $pids += @{ Name = $svc.Name; Pid = $proc.Id; Port = $svc.Port }
}

$frontendDir = Join-Path $Root "frontend"
$feOut = Join-Path $LogDir "frontend.out.log"
$feErr = Join-Path $LogDir "frontend.err.log"
Write-Host "Starting frontend (Vite React) on port 5173..." -ForegroundColor Green
$feProc = Start-Process -FilePath "npm.cmd" `
    -ArgumentList "run", "dev" `
    -WorkingDirectory $frontendDir `
    -RedirectStandardOutput $feOut `
    -RedirectStandardError $feErr `
    -WindowStyle Hidden `
    -PassThru
$pids += @{ Name = "frontend"; Pid = $feProc.Id; Port = 5173 }

$pids | ConvertTo-Json | Set-Content -Path $PidFile -Encoding UTF8

Write-Host ""
Write-Host "BookVerse Microservices da khoi dong!" -ForegroundColor Green
Write-Host "  - Web Frontend : http://localhost:5173"
Write-Host "  - API Gateway  : http://127.0.0.1:8000/docs"
Write-Host "  - Stop all     : .\scripts\stop_local.ps1"

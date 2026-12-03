# Dừng toàn bộ tiến trình BookVerse chạy local
$Root = Split-Path -Parent $PSScriptRoot
$PidFile = Join-Path $Root ".bookverse_pids.json"

if (Test-Path $PidFile) {
    $items = Get-Content $PidFile -Raw | ConvertFrom-Json
    foreach ($item in $items) {
        try {
            cmd /c "taskkill /PID $($item.Pid) /T /F >nul 2>&1"
            Write-Host "Stopped $($item.Name) (PID $($item.Pid))" -ForegroundColor Yellow
        } catch {}
    }
    Remove-Item $PidFile -Force -ErrorAction SilentlyContinue
} else {
    Write-Host "Khong tim thay file PID (.bookverse_pids.json)." -ForegroundColor Gray
}

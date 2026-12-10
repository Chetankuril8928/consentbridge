# One-command local startup (SQLite + Django + Next.js + Demo Storefront)
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "Starting ConsentBridge local stack..." -ForegroundColor Cyan

$BackendJob = Start-Process -PassThru -NoNewWindow -FilePath "$Root\backend\.venv\Scripts\python.exe" `
  -ArgumentList "manage.py", "runserver", "8000" -WorkingDirectory "$Root\backend"

$DemoJob = Start-Process -PassThru -NoNewWindow -FilePath "$Root\backend\.venv\Scripts\python.exe" `
  -ArgumentList "-m", "http.server", "3001" -WorkingDirectory "$Root\demo-site"

$FrontendJob = Start-Process -PassThru -NoNewWindow -FilePath "npm.cmd" `
  -ArgumentList "run", "dev" -WorkingDirectory "$Root\frontend"

Write-Host "ConsentBridge Web:       http://localhost:3000" -ForegroundColor Green
Write-Host "ConsentBridge API/SDK:   http://localhost:8000" -ForegroundColor Green
Write-Host "RetailMart Demo Shop:    http://localhost:3001" -ForegroundColor Green
Write-Host "Press Ctrl+C to stop all services." -ForegroundColor Yellow

try {
  Wait-Process -Id $FrontendJob.Id
} finally {
  Stop-Process -Id $BackendJob.Id, $DemoJob.Id, $FrontendJob.Id -ErrorAction SilentlyContinue
}

$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backend = Join-Path $root "backend"
$frontend = Join-Path $root "frontend"
$python = Join-Path $backend ".venv\Scripts\python.exe"

if (-not (Test-Path $python)) {
  Write-Host "Creating backend virtual environment..."
  python -m venv (Join-Path $backend ".venv")
}

Write-Host "Installing backend dependencies..."
& $python -m pip install -r (Join-Path $backend "requirements.txt")

Write-Host "Installing frontend dependencies..."
Push-Location $frontend
npm.cmd install
Pop-Location

Write-Host "Starting NyayaAI backend on http://127.0.0.1:8000"
Start-Process -FilePath $python -ArgumentList "-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", "8000", "--reload" -WorkingDirectory $backend

Write-Host "Starting NyayaAI frontend on http://127.0.0.1:5173"
Start-Process -FilePath "npm.cmd" -ArgumentList "run", "dev", "--", "--host", "127.0.0.1", "--port", "5173" -WorkingDirectory $frontend

Write-Host "NyayaAI is starting. Open http://127.0.0.1:5173"

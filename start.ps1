Write-Host "🚀 Starting UrDoc Application..." -ForegroundColor Cyan

$backendPath = Join-Path $PSScriptRoot "backend"
$frontendPath = Join-Path $PSScriptRoot "frontend"

# Check if venv exists, create if not
$venvPath = Join-Path $backendPath "venv"
if (-Not (Test-Path $venvPath)) {
    Write-Host "⚙️  Creating Python virtual environment..." -ForegroundColor Yellow
    Set-Location $backendPath
    python -m venv venv
    & "$venvPath\Scripts\python.exe" -m pip install -r requirements.txt
    Set-Location $PSScriptRoot
}

# Start Backend in background
Write-Host '⚡ Starting FastAPI Backend on port 8000...' -ForegroundColor Green
Start-Job -Name 'UrDoc_Backend' -ScriptBlock {
    param($envPath)
    cd $envPath
    & '.\venv\Scripts\python.exe' 'main.py'
} -ArgumentList $backendPath

# Wait for backend to be ready
Write-Host '⏳ Waiting for backend to initialize...' -ForegroundColor Yellow
$backendReady = $false
for ($i = 0; $i -lt 30; $i++) {
    try {
        $response = Invoke-WebRequest -Uri 'http://localhost:8000/api/health' -UseBasicParsing -ErrorAction SilentlyContinue
        if ($response.StatusCode -eq 200) {
            $backendReady = $true
            break
        }
    } catch {}
    Start-Sleep -Seconds 1
}

if ($backendReady) {
    Write-Host '✅ Backend is ready!' -ForegroundColor Green
    
    # Start Frontend (which will auto-open the browser)
    Write-Host '🌐 Starting Vite Frontend on port 5173...' -ForegroundColor Green
    Set-Location $frontendPath
    
    if (-Not (Test-Path 'node_modules')) {
        Write-Host '📦 Installing Node dependencies...' -ForegroundColor Yellow
        npm install
    }
    
    npm run dev
} else {
    Write-Host '❌ Backend failed to start. Check terminal output.' -ForegroundColor Red
    Receive-Job -Name 'UrDoc_Backend'
}

# Cleanup on exit
Register-EngineEvent -SourceIdentifier PowerShell.Exiting -Action {
    Get-Job -Name 'UrDoc_Backend' | Stop-Job | Remove-Job
}

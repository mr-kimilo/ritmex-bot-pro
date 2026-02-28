# Wave Mode Auto-Restart Script (PowerShell)
# Restarts process periodically to prevent memory leaks
# Usage: powershell -ExecutionPolicy Bypass -File bat\start_wave_autorestart.ps1

param(
    [int]$RestartHours = 4,           # Restart interval in hours
    [string]$Instance = "bnb-btc"     # Instance name
)

$ErrorActionPreference = "Continue"
$Host.UI.RawUI.WindowTitle = "Wave Mode Auto-Restart"

# Change to project root
Set-Location $PSScriptRoot\..

$logFile = "log\autorestart.log"

function Write-Log {
    param([string]$Message)
    $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    $logEntry = "[$timestamp] $Message"
    Write-Host $logEntry
    Add-Content -Path $logFile -Value $logEntry -ErrorAction SilentlyContinue
}

function Stop-AllNodeProcesses {
    Write-Log "Stopping all node processes..."
    Get-Process -Name "node" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
}

# Main
Write-Host ""
Write-Host "========================================"
Write-Host "  Wave Mode Auto-Restart (PowerShell)"
Write-Host "========================================"
Write-Host ""
Write-Host "  Instance: $Instance"
Write-Host "  Restart Interval: $RestartHours hours"
Write-Host "  Log File: $logFile"
Write-Host ""
Write-Host "  Press Ctrl+C to stop"
Write-Host "========================================"
Write-Host ""

$runCount = 0

while ($true) {
    $runCount++
    Write-Log "========== Run #$runCount =========="
    
    # Ensure no stale processes
    Stop-AllNodeProcesses
    
    $startTime = Get-Date
    $nextRestart = $startTime.AddHours($RestartHours)
    Write-Log "Starting trading bot..."
    Write-Log "Next restart: $($nextRestart.ToString('yyyy-MM-dd HH:mm:ss'))"
    
    Write-Host ""
    Write-Host "========================================"
    
    # Run npm directly (foreground) - strategy auto-selects after 3 seconds
    & npm run "start:$Instance"
    $exitCode = $LASTEXITCODE
    
    Write-Host "========================================"
    Write-Host ""
    
    Write-Log "Process exited with code: $exitCode"
    
    # Check if we should restart
    $runTime = (Get-Date) - $startTime
    
    if ($runTime.TotalMinutes -lt 1) {
        # Crashed very quickly, wait longer
        Write-Log "Process crashed quickly, waiting 30 seconds..."
        Start-Sleep -Seconds 30
    } else {
        Write-Log "Waiting 5 seconds before restart..."
        Start-Sleep -Seconds 5
    }
}

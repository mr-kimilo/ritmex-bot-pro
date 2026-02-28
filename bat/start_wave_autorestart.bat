@echo off
chcp 65001 >nul 2>&1
REM Wave Mode Auto-Restart Script
REM This batch file calls the PowerShell script for better reliability
REM Usage: Double-click or create a shortcut to this file

cd /d "%~dp0\.."

echo ========================================
echo   Wave Mode Auto-Restart
echo ========================================
echo.
echo Starting PowerShell script...
echo.

REM Call PowerShell script with bypass execution policy
powershell -ExecutionPolicy Bypass -NoProfile -File "%~dp0start_wave_autorestart.ps1"

REM If PowerShell fails, fall back to simple loop
if %errorlevel% neq 0 (
    echo.
    echo PowerShell script failed, using fallback mode...
    echo.
    :loop
    echo [%date% %time%] Starting trading bot...
    call npm run start:bnb-btc
    echo [%date% %time%] Process exited, restarting in 10 seconds...
    timeout /t 10 /nobreak >nul
    goto loop
)

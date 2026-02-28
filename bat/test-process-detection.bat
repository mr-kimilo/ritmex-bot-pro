@echo off
REM Test script for watch_offset_mm.bat process detection
REM Usage: Run from project root

setlocal EnableDelayedExpansion

echo ========================================
echo Testing Offset MM Watcher Detection
echo ========================================
echo.

cd /d "%~dp0\.."

echo [Test 1/4] Check for trading-robot processes...
tasklist /v 2>nul | findstr /i "trading-robot"
if errorlevel 1 (
    echo     No trading-robot process found
) else (
    echo     trading-robot process detected
)
echo.

echo [Test 2/4] Check for PID file...
if exist ".offset_mm.pid" (
    set /p PID=<.offset_mm.pid
    echo     PID file exists: !PID!
    tasklist /FI "PID eq !PID!" 2>nul | find "!PID!" >nul
    if errorlevel 1 (
        echo     WARNING: Process not running (stale PID file)
    ) else (
        echo     OK: Process is running
    )
) else (
    echo     PID file does not exist
)
echo.

echo [Test 3/4] Test getPID function...
call :getPID
if defined PID (
    echo     Result: PID = !PID!
    echo     Status: SUCCESS
) else (
    echo     Result: No PID detected
    echo     Status: No running process (expected if not started)
)
echo.

echo [Test 4/4] Summary
echo ========================================
if defined PID (
    echo PASS: Process detection working correctly
) else (
    echo INFO: No process running
    echo To test with a running process:
    echo   1. Run: bat\start_offset_mm.bat
    echo   2. Wait 3 seconds
    echo   3. Run this test again
)
echo ========================================
echo.
pause
exit /b 0

REM ===== getPID Function (same as watch_offset_mm.bat) =====
:getPID
set "PID="
if exist ".offset_mm.pid" (
    set /p PID=<".offset_mm.pid"
    tasklist /FI "PID eq !PID!" 2>nul | find "!PID!" >nul
    if errorlevel 1 (
        del ".offset_mm.pid" 2>nul
        set "PID="
    )
)
if not defined PID (
    for /f "tokens=2" %%a in ('tasklist /v 2^>nul ^| findstr /i "trading-robot"') do (
        set "PID=%%a"
        goto :pidFound
    )
)
:pidFound
exit /b

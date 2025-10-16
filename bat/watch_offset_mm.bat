@echo off
REM Watcher for Offset MM (script c)
REM Every 5 minutes check if OFFSET_MM_A window exists; if exists -> stop it; if not -> start it.

title OFFSET_MM_WATCHER
echo Starting Offset MM Watcher...
echo This window will monitor and restart the trading bot every 5 minutes.
echo.

setlocal EnableDelayedExpansion

REM Start the main loop immediately
goto :mainLoop

REM Function to get PID of OFFSET_MM_A
:getPID
echo Checking for trading process...
set "PID="
REM Find any window with title starting with "trading-robot"
for /f "tokens=2" %%a in ('tasklist /v ^| findstr /i "^.*trading-robot.*$"') do (
    set "PID=%%a"
    goto :pidFound
)
:pidFound
if defined PID (
    echo Found trading process with PID [!PID!]
) else (
    echo No trading process found
)
exit /b

REM Function to start process and verify it's running
:startProcess
echo Attempting to start OFFSET_MM_A...
call "%~dp0start_offset_mm.bat"

REM Check multiple times with shorter intervals
set "ATTEMPTS=12"
set "DELAY=5"
for /l %%i in (1,1,%ATTEMPTS%) do (
    echo Checking process status [Attempt %%i of %ATTEMPTS%]...
    timeout /t %DELAY% /nobreak >nul
    call :getPID
    if defined PID (
        echo Process started successfully with PID !PID!
        exit /b
    )
)

REM Only retry if really needed
echo No process found after %ATTEMPTS% attempts
exit /b

:mainLoop
call :getPID
if defined PID (
    echo Found OFFSET_MM_A with PID [!PID!]
    taskkill /F /T /PID !PID!
    timeout /t 10 /nobreak >nul
    
    REM Check if process stopped
    call :getPID
    if defined PID (
        echo Process stop failed, retrying...
        call "%~dp0stop_offset_mm.bat"
        timeout /t 10 /nobreak >nul
        call :getPID
    )
    
    REM Start new instance if needed
    if not defined PID (
        echo Starting new instance
        call :startProcess
    )
) else (
    echo No OFFSET_MM_A found
    call :startProcess
)

echo Waiting 5 minutes until next check
timeout /t 300 /nobreak >nul
goto :mainLoop

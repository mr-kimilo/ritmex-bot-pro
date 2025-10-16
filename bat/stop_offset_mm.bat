@echo off
REM Stop Offset Market-Maker instance started by start_offset_mm.bat (script b)
REM This looks for windows titled OFFSET_MM_A and terminates the process (node) inside.

REM Find processes with window title OFFSET_MM_A using tasklist /v and filter
for /f "tokens=2,3,*" %%a in ('tasklist /v ^| findstr /i "OFFSET_MM_A"') do (
    set PID=%%b
)
if defined PID (
    echo Found OFFSET_MM_A process with PID %PID% - terminating...
    taskkill /PID %PID% /T /F
    timeout /t 1 /nobreak >nul
    echo Stopped.
) else (
    echo No OFFSET_MM_A process found.
)
exit /b 0

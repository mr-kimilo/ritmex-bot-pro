@echo off
REM Stop Offset Market-Maker instance started by start_offset_mm.bat (script b)
REM This looks for windows titled OFFSET_MM_A and terminates the process (node) inside.

cd /d "%~dp0\.."

REM 首先尝试从 PID 文件读取
set "PID="
if exist ".offset_mm.pid" (
    set /p PID=<.offset_mm.pid
    echo Found PID file with PID: %PID%
)

REM 如果没有 PID 文件，尝试通过窗口标题查找
if not defined PID (
    for /f "tokens=2,3,*" %%a in ('tasklist /v 2^>nul ^| findstr /i "OFFSET_MM_A"') do (
        set PID=%%b
    )
)

if defined PID (
    echo Found OFFSET_MM_A process with PID %PID% - terminating...
    taskkill /PID %PID% /T /F
    timeout /t 1 /nobreak >nul
    
    REM 清理 PID 文件
    if exist ".offset_mm.pid" (
        del .offset_mm.pid
        echo PID file cleaned up
    )
    
    echo Stopped.
) else (
    echo No OFFSET_MM_A process found.
    
    REM 清理可能残留的 PID 文件
    if exist ".offset_mm.pid" (
        del .offset_mm.pid
        echo Cleaned up stale PID file
    )
)
exit /b 0

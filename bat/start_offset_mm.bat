@echo off
REM Start Offset Market-Maker instance (script a)
REM Usage: double-click or run from project root: bat\start_offset_mm.bat

cd /d "%~dp0\.."
echo Starting Offset Market-Maker...

REM 清理旧的 PID 文件
if exist ".offset_mm.pid" del .offset_mm.pid

REM 启动进程并保存 PID
start "OFFSET_MM_A" powershell -NoExit -Command "$proc = Start-Process -FilePath 'npm' -ArgumentList 'run','start' -PassThru -NoNewWindow; $proc.Id | Out-File -FilePath '.offset_mm.pid' -Encoding ASCII -NoNewline; Wait-Process -Id $proc.Id"

REM 等待 PID 文件生成
timeout /t 2 /nobreak >nul

if exist ".offset_mm.pid" (
    set /p PID=<.offset_mm.pid
    echo Started successfully with PID: !PID! (window title: OFFSET_MM_A)
) else (
    echo Started (window title: OFFSET_MM_A)
)
exit /b 0

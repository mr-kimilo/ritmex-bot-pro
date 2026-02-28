@echo off
REM 浪头模式自动重启脚本
REM 防止内存溢出，每隔指定时间自动重启进程
REM 使用方法: bat\start_wave_autorestart.bat

setlocal enabledelayedexpansion

cd /d "%~dp0\.."

REM 配置参数
set RESTART_INTERVAL_HOURS=4
set /a RESTART_INTERVAL_SECONDS=%RESTART_INTERVAL_HOURS%*3600
set PID_FILE=.wave_mode.pid
set LOG_FILE=log\autorestart.log

echo ========================================
echo   浪头模式自动重启脚本
echo ========================================
echo.
echo   重启间隔: %RESTART_INTERVAL_HOURS% 小时
echo   PID文件: %PID_FILE%
echo   日志文件: %LOG_FILE%
echo.
echo   按 Ctrl+C 停止
echo ========================================
echo.

:restart_loop

REM 记录启动时间
echo [%date% %time%] 启动浪头模式... >> %LOG_FILE%
echo [%date% %time%] 启动浪头模式...

REM 清理旧的 PID 文件
if exist "%PID_FILE%" del "%PID_FILE%"

REM 启动进程（后台运行）
start "WAVE_MODE" /B cmd /c "npm run start:bnb-btc"

REM 获取PID
for /f "tokens=2" %%a in ('tasklist /fi "WINDOWTITLE eq WAVE_MODE" /fo list ^| find "PID:"') do (
    set PID=%%a
)

if defined PID (
    echo !PID! > %PID_FILE%
    echo [%date% %time%] 进程已启动 PID: !PID! >> %LOG_FILE%
    echo 进程已启动 PID: !PID!
) else (
    echo [%date% %time%] 进程启动失败 >> %LOG_FILE%
    echo 进程启动失败，5秒后重试...
    timeout /t 5 /nobreak >nul
    goto restart_loop
)

echo.
echo 等待 %RESTART_INTERVAL_HOURS% 小时后自动重启...
echo.

REM 等待指定时间
timeout /t %RESTART_INTERVAL_SECONDS% /nobreak

REM 检查进程是否还在运行
tasklist /fi "PID eq !PID!" 2>nul | find "!PID!" >nul
if %errorlevel%==0 (
    echo.
    echo [%date% %time%] 计划重启，正在终止进程 PID: !PID! >> %LOG_FILE%
    echo 计划重启，正在终止进程 PID: !PID!
    taskkill /PID !PID! /F /T >nul 2>&1
    timeout /t 3 /nobreak >nul
) else (
    echo.
    echo [%date% %time%] 进程已停止，准备重启 >> %LOG_FILE%
    echo 进程已停止，准备重启...
)

echo.
goto restart_loop

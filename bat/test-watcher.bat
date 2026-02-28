@echo off
REM 测试 watch_offset_mm.bat 的进程检测功能
REM 使用方法: 在项目根目录运行 bat\test-watcher.bat

echo ========================================
echo 测试 Offset MM Watcher 进程检测
echo ========================================
echo.

cd /d "%~dp0\.."

echo [1/4] 检查当前是否有 trading-robot 进程...
tasklist /v 2>nul | findstr /i "trading-robot"
if errorlevel 1 (
    echo     未发现 trading-robot 进程
) else (
    echo     发现 trading-robot 进程
)
echo.

echo [2/4] 检查 PID 文件是否存在...
if exist ".offset_mm.pid" (
    set /p PID=<.offset_mm.pid
    echo     PID 文件存在，内容: !PID!
    tasklist /FI "PID eq !PID!" 2>nul | find "!PID!" >nul
    if errorlevel 1 (
        echo     但进程不存在（僵尸 PID 文件）
    ) else (
        echo     进程存在且运行中
    )
) else (
    echo     PID 文件不存在
)
echo.

echo [3/4] 测试 getPID 函数...
call :getPID
echo     检测结果: PID = !PID!
echo.

echo [4/4] 测试完成
echo.
echo ========================================
echo 如果上述测试显示进程检测失败，请尝试:
echo 1. 运行 bat\start_offset_mm.bat 启动服务
echo 2. 等待 3 秒后再次运行此测试脚本
echo 3. 检查 .offset_mm.pid 文件是否生成
echo ========================================
pause
exit /b 0

REM ===== getPID 函数（与 watch_offset_mm.bat 一致）=====
:getPID
echo Checking for trading process...
set "PID="
REM 首先尝试从 PID 文件读取
if exist ".offset_mm.pid" (
    set /p PID=<".offset_mm.pid"
    REM 验证 PID 是否有效
    tasklist /FI "PID eq !PID!" 2>nul | find "!PID!" >nul
    if errorlevel 1 (
        echo PID file exists but process not found, cleaning up...
        del ".offset_mm.pid"
        set "PID="
    )
)
REM 如果 PID 文件不存在或无效，尝试通过窗口标题查找
if not defined PID (
    for /f "tokens=2" %%a in ('tasklist /v 2^>nul ^| findstr /i "trading-robot"') do (
        set "PID=%%a"
        goto :pidFound
    )
)
:pidFound
if defined PID (
    echo Found trading process with PID [!PID!]
) else (
    echo No trading process found
)
exit /b

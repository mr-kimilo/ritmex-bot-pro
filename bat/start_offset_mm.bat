@echo off
REM Start Offset Market-Maker instance (script a)
REM Usage: double-click or run from project root: bat\start_offset_mm.bat

cd /d "%~dp0\.."
echo Starting Offset Market-Maker...
start "OFFSET_MM_A" powershell -NoExit -Command "npm run start"
echo Started (window title: OFFSET_MM_A)
exit /b 0

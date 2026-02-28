# 浪头模式自动重启脚本 (PowerShell 版本)
# 防止内存溢出，每隔指定时间自动重启进程
# 使用方法: powershell -ExecutionPolicy Bypass -File bat\start_wave_autorestart.ps1

param(
    [int]$RestartHours = 4,           # 重启间隔（小时）
    [string]$Strategy = "5",          # 策略选择（5=浪头模式）
    [string]$Instance = "bnb-btc"     # 实例名称
)

$ErrorActionPreference = "Continue"
$Host.UI.RawUI.WindowTitle = "浪头模式自动重启"

# 切换到项目根目录
Set-Location $PSScriptRoot\..

$pidFile = ".wave_mode.pid"
$logFile = "log\autorestart.log"
$restartSeconds = $RestartHours * 3600

function Write-Log {
    param([string]$Message)
    $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    $logEntry = "[$timestamp] $Message"
    Write-Host $logEntry
    Add-Content -Path $logFile -Value $logEntry -ErrorAction SilentlyContinue
}

function Start-TradingProcess {
    Write-Log "启动浪头模式进程..."
    
    # 使用 Start-Process 启动 npm 并获取 PID
    $process = Start-Process -FilePath "npm" -ArgumentList "run", "start:$Instance" `
        -PassThru -NoNewWindow -RedirectStandardInput "NUL"
    
    if ($process) {
        $process.Id | Out-File -FilePath $pidFile -Encoding ASCII -NoNewline
        Write-Log "进程已启动 PID: $($process.Id)"
        return $process
    } else {
        Write-Log "进程启动失败"
        return $null
    }
}

function Stop-TradingProcess {
    param([int]$ProcessId)
    
    Write-Log "正在停止进程 PID: $ProcessId"
    
    try {
        # 尝试优雅停止
        Stop-Process -Id $ProcessId -Force -ErrorAction SilentlyContinue
        
        # 也停止所有子进程
        Get-Process | Where-Object { $_.Parent.Id -eq $ProcessId } | Stop-Process -Force -ErrorAction SilentlyContinue
        
        Start-Sleep -Seconds 2
        Write-Log "进程已停止"
    } catch {
        Write-Log "停止进程时出错: $_"
    }
}

function Get-ProcessMemory {
    param([int]$ProcessId)
    
    try {
        $process = Get-Process -Id $ProcessId -ErrorAction SilentlyContinue
        if ($process) {
            return [math]::Round($process.WorkingSet64 / 1MB, 2)
        }
    } catch {}
    return 0
}

# 主循环
Write-Host ""
Write-Host "========================================"
Write-Host "  浪头模式自动重启脚本 (PowerShell)"
Write-Host "========================================"
Write-Host ""
Write-Host "  实例: $Instance"
Write-Host "  重启间隔: $RestartHours 小时"
Write-Host "  PID文件: $pidFile"
Write-Host "  日志文件: $logFile"
Write-Host ""
Write-Host "  按 Ctrl+C 停止"
Write-Host "========================================"
Write-Host ""

$runCount = 0

while ($true) {
    $runCount++
    Write-Log "========== 第 $runCount 次运行 =========="
    
    # 启动进程
    $process = Start-TradingProcess
    
    if (-not $process) {
        Write-Log "启动失败，10秒后重试"
        Start-Sleep -Seconds 10
        continue
    }
    
    $startTime = Get-Date
    $nextRestart = $startTime.AddHours($RestartHours)
    
    Write-Log "下次计划重启时间: $($nextRestart.ToString('yyyy-MM-dd HH:mm:ss'))"
    
    # 监控循环
    while ($true) {
        Start-Sleep -Seconds 60
        
        # 检查进程是否还在运行
        $running = Get-Process -Id $process.Id -ErrorAction SilentlyContinue
        
        if (-not $running) {
            Write-Log "进程已意外退出，准备重启"
            break
        }
        
        # 检查内存使用
        $memoryMB = Get-ProcessMemory -ProcessId $process.Id
        if ($memoryMB -gt 0) {
            # 如果内存超过 500MB，提前重启
            if ($memoryMB -gt 500) {
                Write-Log "内存使用过高: ${memoryMB}MB，触发提前重启"
                Stop-TradingProcess -ProcessId $process.Id
                break
            }
        }
        
        # 检查是否到达重启时间
        if ((Get-Date) -ge $nextRestart) {
            $runningTime = (Get-Date) - $startTime
            Write-Log "已运行 $([math]::Round($runningTime.TotalHours, 2)) 小时，内存: ${memoryMB}MB，计划重启"
            Stop-TradingProcess -ProcessId $process.Id
            break
        }
    }
    
    # 清理 PID 文件
    if (Test-Path $pidFile) {
        Remove-Item $pidFile -Force -ErrorAction SilentlyContinue
    }
    
    Write-Log "等待 5 秒后重启..."
    Start-Sleep -Seconds 5
}

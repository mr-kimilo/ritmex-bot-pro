# Ritmex Bot Pro - 项目功能总结与故障排查

## 📋 项目概述

**Ritmex Bot Pro** 是一个专为 Aster 交易所设计的多策略加密货币交易机器人系统，支持多实例部署、多 API 密钥管理和 Redis 缓存优化。

### 创建时间
- 项目最后更新：2026年1月3日

### 核心技术栈
- **运行时**: Node.js 20+ / Bun
- **语言**: TypeScript
- **UI**: Ink (React for CLI)
- **数据源**: CCXT、WebSocket (Aster Exchange)
- **缓存**: Redis
- **配置管理**: dotenv、JSON 配置文件

---

## 🎯 核心功能模块

### 1. 交易策略引擎 (4种)

#### 1.1 趋势跟随策略 (Trend Engine)
- **文件**: `src/core/trend-engine.ts`
- **原理**: 基于 SMA30 均线信号
- **功能**:
  - 自动开仓：价格上穿/下穿均线时建立多空仓位
  - 动态止损：支持百分比止损和追踪止损
  - 智能止盈：贪婪止盈模式（可选）
  - 风控管理：亏损限制、滑点控制

#### 1.2 增强趋势策略 (Enhanced Trend Engine)
- **文件**: `src/core/enhanced-trend-engine.ts`
- **原理**: Redis 缓存 K 线 + KDJ/RSI 技术指标
- **功能**:
  - 多指标综合分析 (KDJ、RSI、成交量)
  - 市场情绪判断 (多/空/中性)
  - 价格区间分析
  - 波动率监控
  - 置信度评分系统

#### 1.3 做市刷单策略 (Maker Engine)
- **文件**: `src/core/maker-engine.ts`
- **原理**: 双边挂单提供流动性
- **功能**:
  - 买卖双向挂限价单
  - 自动追价（价格偏移 bidOffset/askOffset）
  - 持仓风控：止损/止盈
  - 订单协调器管理挂单生命周期

#### 1.4 偏移做市策略 (Offset Maker Engine) ⭐
- **文件**: `src/core/offset-maker-engine.ts`
- **原理**: 根据盘口深度动态调整挂单
- **功能**:
  - **深度分析**: 计算买卖盘前10档累计量
  - **不平衡检测**: 当买/卖盘比例超过 3:1 时跳过对应方向挂单
  - **极端退出**: 深度极度不平衡时平仓撤退
  - **动态订单**: 根据盘口实时调整挂单价格和数量
  - **风控**: 止损、滑点保护

---

### 2. 订单管理系统

#### 2.1 订单协调器 (Order Coordinator)
- **文件**: `src/core/order-coordinator.ts`
- **功能**:
  - 订单锁机制：防止重复下单
  - 订单追踪：pending/locks/timers 状态管理
  - 滑点保护：市价单滑点检查
  - 错误重试：未知订单错误处理

#### 2.2 订单计划器 (Order Plan)
- **文件**: `src/core/lib/order-plan.ts`
- **功能**:
  - 对比当前订单和目标订单
  - 生成最优挂单/撤单计划
  - 价格追踪检测

---

### 3. 风险管理系统

#### 3.1 静态风险管理
- **文件**: `src/utils/risk.ts`
- **功能**:
  - 固定止损点位 (lossLimit)
  - 固定止盈点位 (profitTarget)
  - 最大滑点控制 (maxCloseSlippagePct)

#### 3.2 动态风险管理
- **配置**: `ENABLE_DYNAMIC_RISK=true`
- **功能**:
  - 根据价格波动动态调整止损/止盈
  - 风险百分比自适应 (riskPercentage)
  - 目标收益百分比调整 (profitTargetPercentage)

#### 3.3 费用监控
- **文件**: `src/utils/fee-monitor.ts`
- **功能**:
  - 每日/每小时手续费统计
  - 费用阈值告警
  - 过度交易保护

---

### 4. 交易所适配器

#### 4.1 Aster Exchange Adapter
- **文件**: `src/exchanges/aster-adapter.ts`
- **功能**:
  - WebSocket 实时数据流 (账户、订单、深度、Ticker)
  - REST API 订单操作 (下单、撤单、查询)
  - 自动重连机制
  - 多交易对支持

#### 4.2 Mock Adapter (测试用)
- **文件**: `src/exchanges/mock-adapter.ts`
- **功能**: 模拟交易所响应，用于测试

---

### 5. 多实例管理系统

#### 5.1 API 配置管理
- **文件**: `config/api-config.json`
- **功能**:
  - 多 API 密钥池管理
  - 交易对与 API 映射
  - 主/备 API 自动切换

#### 5.2 实例启动脚本
- **Windows**: `bat/start_offset_mm.bat`
- **Linux**: `bat/linux/start_offset_mm.sh`
- **功能**: 启动单个交易实例，窗口标题 `OFFSET_MM_A`

#### 5.3 监控与重启 (Watcher)
- **Windows**: `bat/watch_offset_mm.bat` ⚠️ **目前有问题**
- **Linux**: `bat/linux/watch_offset_mm.sh`
- **功能**:
  - 每 4 小时检查进程状态
  - 自动杀掉旧进程并重启
  - 防止进程僵死

---

### 6. UI 界面系统

#### 6.1 策略选择界面
- **文件**: `src/ui/App.tsx`
- **功能**:
  - 4 种策略选择菜单
  - 自动选择增强趋势策略（3秒后）
  - 窗口标题设置为 `trading-robot - <策略名>`

#### 6.2 各策略 UI
- `src/ui/TrendApp.tsx` - 趋势策略界面
- `src/ui/EnhancedTrendApp.tsx` - 增强趋势界面
- `src/ui/MakerApp.tsx` - 做市策略界面
- `src/ui/OffsetMakerApp.tsx` - 偏移做市界面

---

### 7. 数据持久化与日志

#### 7.1 Redis 缓存
- **功能**:
  - K 线数据缓存 (key: `klines:{symbol}:{interval}`)
  - TTL 管理 (默认 1 小时)
  - 数据库分离 (DB 3/4)

#### 7.2 日志系统
- **文件**: `src/utils/logger.ts`
- **功能**:
  - 文件日志 (`log/` 目录)
  - 时间戳格式化
  - 日志级别过滤
  - 交易日志环形缓冲区 (maxLogEntries)

---

## 🐛 `watch_offset_mm.bat` 故障排查

### 问题现象
- **脚本**: `bat/watch_offset_mm.bat`
- **症状**: 无法检测到 `trading-robot` 进程，导致监控失败

### 根本原因分析

#### 1. 进程标题检测问题
```batch
# 当前逻辑（第20行）
for /f "tokens=2" %%a in ('tasklist /v ^| findstr /i "^.*trading-robot.*$"') do (
    set "PID=%%a"
    goto :pidFound
)
```

**问题**:
- `findstr` 正则表达式 `^.*trading-robot.*$` 在 Windows 命令行中可能匹配失败
- `tasklist /v` 的窗口标题列格式可能不稳定（标题太长会截断）
- 进程标题 `trading-robot` 是在 React 组件挂载后才设置的（`App.tsx` 第59/61行）

#### 2. 启动时序问题
```typescript
// src/ui/App.tsx 第57-62行
React.useEffect(() => {
  if (selected) {
    process.title = `trading-robot - ${selected.label}`;
  } else {
    process.title = "trading-robot - 请选择策略";
  }
}, [selected]);
```

**问题**:
- 进程启动初期（前3秒），标题是 `"trading-robot - 请选择策略"`
- 3秒后自动选择策略，标题变为 `"trading-robot - 增强趋势策略 (Redis+KDJ/RSI)"`
- Watcher 可能在标题完全设置前检测进程，导致匹配失败

#### 3. Token 解析问题
```batch
for /f "tokens=2" %%a in ('tasklist /v ^| findstr /i "OFFSET_MM_A"') do (
    set PID=%%a
)
```

**问题**:
- `tasklist /v` 输出的第2列不一定是 PID
- 正确的 PID 列应该是第2列，但如果有空格会导致列错位

---

### 解决方案

#### ✅ 方案1: 修复窗口标题检测（推荐）

修改 `bat/watch_offset_mm.bat` 第19-24行：

```batch
:getPID
echo Checking for trading process...
set "PID="
REM 使用简单的字符串匹配，不用正则
for /f "tokens=2" %%a in ('tasklist /v ^| findstr /i "trading-robot"') do (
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
```

#### ✅ 方案2: 使用进程名检测（更可靠）

修改检测逻辑，改为检测 `node.exe` 或 `powershell.exe` 进程，并通过命令行参数识别：

```batch
:getPID
echo Checking for trading process...
set "PID="
REM 查找包含 "npm run start" 的 node 进程
for /f "tokens=2" %%a in ('wmic process where "CommandLine like '%%npm run start%%'" get ProcessId ^| findstr /r "[0-9]"') do (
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
```

#### ✅ 方案3: 使用 PID 文件（最可靠）

修改 `bat/start_offset_mm.bat`，启动时记录 PID：

```batch
@echo off
cd /d "%~dp0\.."
echo Starting Offset Market-Maker...
start "OFFSET_MM_A" powershell -NoExit -Command "$proc = Start-Process npm -ArgumentList 'run','start' -PassThru; $proc.Id | Out-File -FilePath '.offset_mm.pid' -Encoding ASCII"
echo Started (window title: OFFSET_MM_A)
exit /b 0
```

修改 `bat/watch_offset_mm.bat` 读取 PID 文件：

```batch
:getPID
echo Checking for trading process...
set "PID="
if exist ".offset_mm.pid" (
    set /p PID=<.offset_mm.pid
    REM 验证 PID 是否有效
    tasklist /FI "PID eq %PID%" 2>nul | find "%PID%" >nul
    if errorlevel 1 (
        del .offset_mm.pid
        set "PID="
    )
)
if defined PID (
    echo Found trading process with PID [!PID!]
) else (
    echo No trading process found
)
exit /b
```

---

### 临时验证方法

运行以下命令检查当前进程状态：

```powershell
# 方法1: 查看所有 node 进程
Get-Process node -ErrorAction SilentlyContinue | Format-Table Id, ProcessName, MainWindowTitle

# 方法2: 查看包含 trading-robot 的窗口
Get-Process | Where-Object {$_.MainWindowTitle -like "*trading-robot*"} | Format-Table Id, ProcessName, MainWindowTitle

# 方法3: 查看所有 PowerShell 窗口
Get-Process powershell -ErrorAction SilentlyContinue | Format-Table Id, ProcessName, MainWindowTitle

# 方法4: 使用 tasklist
tasklist /v | findstr /i "OFFSET_MM_A"
tasklist /v | findstr /i "trading-robot"
```

---

## 🚀 正确的启动流程

### 单实例启动（手动测试）
```bash
# Windows
.\bat\start_offset_mm.bat

# Linux
bash bat/linux/start_offset_mm.sh
```

### 多实例启动（生产环境）
```bash
# Windows
npm run start:bnb        # 启动 BNB 交易对实例
npm run start:sol        # 启动 SOL 交易对实例
npm run start:bnb-sol    # 同时启动多个交易对

# Linux (Docker)
docker compose up -d
```

### 监控与重启
```bash
# Windows
.\bat\watch_offset_mm.bat

# Linux
bash bat/linux/watch_offset_mm.sh
```

---

## 📊 配置文件说明

### 核心配置
- `config/api-config.json` - API 密钥和交易对映射
- `.env` - 环境变量（策略参数、Redis 连接等）
- `tsconfig.json` - TypeScript 编译配置
- `package.json` - 依赖和启动脚本

### 策略参数（环境变量）
```bash
# 基础配置
TRADE_SYMBOL=BTCUSDT           # 交易对
TRADE_AMOUNT=0.001             # 交易数量
LOSS_LIMIT=0.03                # 止损阈值 (3%)
TRAILING_PROFIT=0.2            # 追踪止盈
PROFIT_TARGET_PERCENTAGE=0.02  # 目标收益 (2%)

# 做市策略
MAKER_BID_OFFSET=0             # 买单偏移
MAKER_ASK_OFFSET=0             # 卖单偏移
MAKER_PRICE_CHASE=0.3          # 追价阈值
MAKER_REFRESH_INTERVAL_MS=1500 # 刷新间隔

# 风控
ENABLE_DYNAMIC_RISK=false      # 动态风险管理
ENABLE_FEE_PROTECTION=true     # 费用保护
MAX_DAILY_FEE_PCT=2.0          # 日最大手续费 (2%)

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_CACHE_TTL=3600
```

---

## 🔧 故障排除检查清单

### 1. Redis 连接
```bash
# 测试 Redis 连接
redis-cli -h 127.0.0.1 -p 6379 PING
# 应返回: PONG

# Docker 启动 Redis
docker run -d --name ritmex-redis -p 6379:6379 redis:7
```

### 2. API 凭证
```bash
# 验证配置文件
node --import tsx tests/test-api-config.ts

# 测试 API 连接
node --import tsx tests/test-routing.ts
```

### 3. 依赖安装
```bash
npm install
# 或
bun install
```

### 4. 进程检查
```bash
# Windows
Get-Process | Where-Object {$_.ProcessName -eq "node"} | Format-Table

# Linux
ps aux | grep node
ps aux | grep trading-robot
```

### 5. 日志查看
```bash
# 查看最新日志
ls -lt log/ | head -n 5

# 实时查看日志
tail -f log/$(ls -t log/ | head -n 1)
```

---

## 📝 下一步优化建议

### 1. 监控脚本改进
- [ ] 实现可靠的 PID 检测机制（推荐使用 PID 文件）
- [ ] 添加健康检查（心跳机制）
- [ ] 增加日志记录（监控脚本的操作日志）

### 2. 部署优化
- [ ] Docker 多阶段构建优化镜像体积
- [ ] Kubernetes 部署配置
- [ ] 监控告警集成（Prometheus + Grafana）

### 3. 功能增强
- [ ] 支持更多交易所（Binance、OKX）
- [ ] 策略回测系统
- [ ] Web 管理界面

---

## 📚 相关文档

- [快速开始](./QUICK-START.md)
- [文件结构](./FILE-STRUCTURE.md)
- [多实例部署](./deployment/multi-instance-deployment.md)
- [增强趋势引擎指南](./guides/enhanced-trend-engine-guide.md)
- [API 管理指南](./guides/multi-api-management-guide.md)

---

## 💡 总结

你的项目是一个功能完善的 Aster 交易所做市机器人，核心特点：

1. **多策略支持**: 4种交易策略，适应不同市场环境
2. **偏移做市**: 根据盘口深度智能调整挂单，避免极端行情
3. **风控完善**: 多层风控机制（止损/止盈/滑点/费用监控）
4. **多实例管理**: 支持多 API 密钥和多交易对并行
5. **实时监控**: WebSocket 实时数据流 + UI 界面

**当前问题**: `watch_offset_mm.bat` 的进程检测逻辑不可靠，建议使用上述方案 3（PID 文件）修复。

---

*文档生成时间: 2026-01-03*
*项目路径: d:\coin\ritmex-bot-pro*

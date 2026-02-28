# 🚀 Ritmex Bot Pro - 快速参考

## 📌 项目概述
- **用途**: Aster 交易所多策略做市机器人
- **主要功能**: 4种交易策略（趋势/增强趋势/做市/偏移做市）
- **核心特性**: 多实例、多API、Redis缓存、实时风控

## 🎯 核心策略

| 策略 | 文件 | 特点 |
|------|------|------|
| **偏移做市** ⭐ | `offset-maker-engine.ts` | 根据盘口深度动态调整，极端退出 |
| **做市刷单** | `maker-engine.ts` | 双边挂单，自动追价 |
| **增强趋势** | `enhanced-trend-engine.ts` | KDJ/RSI多指标分析 |
| **趋势跟随** | `trend-engine.ts` | SMA30均线信号 |

## 🔧 快速命令

### 启动服务
```bash
# Windows - 单实例
.\bat\start_offset_mm.bat

# Windows - 监控模式（4小时自动重启）
.\bat\watch_offset_mm.bat

# Linux/Docker
bash bat/linux/watch_offset_mm.sh
```

### 停止服务
```bash
# Windows
.\bat\stop_offset_mm.bat

# Linux
bash bat/linux/stop_offset_mm.sh
```

### 测试进程检测
```bash
.\bat\test-process-detection.bat
```

## 🐛 故障排除

### 问题: Redis 连接失败
```bash
# 启动 Redis (Docker)
docker run -d --name ritmex-redis -p 6379:6379 redis:7

# 验证连接
redis-cli -h 127.0.0.1 -p 6379 PING
```

### 问题: watch_offset_mm.bat 检测失败
**解决**: 已修复（2026-01-03）
- ✅ 使用 PID 文件 (`.offset_mm.pid`)
- ✅ 自动清理僵尸进程
- ✅ 双重检测（文件+窗口标题）

详见: `docs/fixes/WATCHER_FIX.md`

### 问题: 进程未启动
```powershell
# 检查进程
Get-Process | Where-Object {$_.MainWindowTitle -like "*trading-robot*"}

# 检查 PID 文件
Get-Content .offset_mm.pid
Get-Process -Id (Get-Content .offset_mm.pid)

# 查看日志
ls log/ | sort -desc | select -first 1
Get-Content "log\<最新日志>"
```

## 📝 关键文件

### 配置
- `config/api-config.json` - API密钥配置
- `.env` - 环境变量（策略参数）

### 启动脚本
- `bat/start_offset_mm.bat` - 启动服务
- `bat/watch_offset_mm.bat` - 监控重启
- `bat/stop_offset_mm.bat` - 停止服务
- `bat/test-process-detection.bat` - 测试检测

### 进程管理
- `.offset_mm.pid` - 进程PID文件（自动生成）
- `log/` - 交易日志目录

## 🔐 安全配置

### API 密钥
```json
// config/api-config.json
{
  "apis": {
    "bnb_primary": {
      "apiKey": "YOUR_KEY",
      "apiSecret": "YOUR_SECRET"
    }
  },
  "trading_pairs": {
    "BTCUSDT": {
      "primary_api": "bnb_primary",
      "exchange": "aster"
    }
  }
}
```

### 环境变量
```bash
# .env
TRADE_SYMBOL=BTCUSDT
TRADE_AMOUNT=0.001
LOSS_LIMIT=0.03
MAKER_BID_OFFSET=0
MAKER_ASK_OFFSET=0
REDIS_HOST=127.0.0.1
REDIS_PORT=6379
```

## 📊 监控指标

### 实时监控
- **持仓**: 多/空/空仓
- **盈亏**: 实时 PnL
- **订单**: 挂单数量和价格
- **深度**: 买卖盘不平衡度

### 日志位置
- **文件**: `log/YYYY-MM-DD_HH-MM-SS.log`
- **终端**: 实时输出到启动窗口

## 🚀 性能优化

### Redis 缓存
- K线数据缓存（TTL: 1小时）
- 技术指标计算结果缓存
- 减少API调用频率

### 订单管理
- 订单锁机制（防重复）
- 智能追价（价格变化阈值）
- 批量撤单优化

### 风控保护
- 动态止损/止盈
- 滑点保护（最大5%）
- 手续费监控（日最大2%）

## 📚 详细文档

- [项目总结](./CALLUP.md) - 完整功能梳理
- [快速开始](./QUICK-START.md) - 安装配置指南
- [文件结构](./FILE-STRUCTURE.md) - 代码组织
- [Watcher修复](./fixes/WATCHER_FIX.md) - 监控脚本修复报告

## 💡 开发提示

### 添加新交易对
```json
// config/api-config.json
"4USDT": {
  "primary_api": "bnb_primary",
  "backup_api": "bnb_secondary",
  "exchange": "aster"
}
```

### 调整策略参数
```bash
# .env
MAKER_BID_OFFSET=0.5      # 买单偏移 0.5 USDT
MAKER_ASK_OFFSET=0.5      # 卖单偏移 0.5 USDT
MAKER_PRICE_CHASE=0.3     # 追价阈值
MAKER_REFRESH_INTERVAL_MS=1500  # 刷新间隔
```

### 测试配置
```bash
# 测试 API 配置
npm run test:api

# 测试路由
npm run test:routing

# 运行单元测试
npm run test
```

---

*快速参考生成时间: 2026-01-03*  
*项目路径: d:\coin\ritmex-bot-pro*

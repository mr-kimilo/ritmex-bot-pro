# BNB-BNBUSDT 实例配置
INSTANCE_NAME=BNB_BNB
TRADE_SYMBOL=BNBUSDT

# 静态风险管理，10倍杠杆优化 (钱包80U，BNB当前$1218)
TRADE_AMOUNT=0.1                     # 0.1 BNB ≈ $121.8 交易价值 (10倍杠杆需$12.18保证金)
LOSS_LIMIT=0.61                      # $121.8 × 0.5% = $0.61 止损 (10倍杠杆下$6.09实际亏损)
TRAILING_PROFIT=1.22                 # $121.8 × 1.0% = $1.22 追踪触发 (10倍杠杆下$12.18实际盈利)
TRAILING_CALLBACK_RATE=0.02          # 2% 回调率 (修复:在交易所允许范围内)

# 止盈止损设置 (10倍杠杆，BNB $1218)
PROFIT_LOCK_TRIGGER_USD=1.22         # 利润锁定触发点 ($121.8 × 1.0% = $1.22名义，10倍杠杆$12.18实际)
PROFIT_LOCK_OFFSET_USD=0.61          # 利润锁定偏移 ($121.8 × 0.5% = $0.61名义，10倍杠杆$6.09实际)

# 性能设置 (10倍杠杆适中响应)
POLL_INTERVAL_MS=500                 # 500ms轮询 (10倍杠杆适中响应速度)
MAX_LOG_ENTRIES=250                  # 适中日志条数
KLINE_INTERVAL=1m

# 交易精度设置 (BNB参数)
PRICE_TICK=0.1                       # BNB价格最小变动单位 $0.1
QTY_STEP=0.001                       # 数量最小变动单位 0.001 BNB
MAX_CLOSE_SLIPPAGE_PCT=0.2           # 最大平仓滑点 0.2%

# 手续费监控设置 (10倍杠杆调整)
FEE_RATE=0.0005                      # 交易手续费率 0.05%
MAX_DAILY_FEE_PCT=2.2                # 每日最大手续费 2.2% (10倍杠杆允许更多交易)
MAX_HOURLY_FEE_PCT=0.6               # 每小时最大手续费 0.6%
FEE_WARNING_THRESHOLD=1.5            # 手续费警告阈值 1.5%
ENABLE_FEE_PROTECTION=true           # 启用手续费保护
LOG_FEE_SUMMARY_INTERVAL=300000      # 5分钟汇总间隔
RESET_FEE_COUNTER_HOUR=0

# 动态风险管理 (10倍杠杆，BNB $1218优化)
ENABLE_DYNAMIC_RISK=true
DYNAMIC_RISK_THRESHOLD=0.008         # 0.8%触发 (10倍杠杆可以稍微宽松)
RISK_PERCENTAGE=0.004                # 0.4% 止损 (10倍杠杆相对安全的止损)
PROFIT_TARGET_PERCENTAGE=0.006       # 0.6% 止盈目标 (10倍杠杆合理止盈)

# 高杠杆专用风险控制 (BNB $1218, 10倍杠杆)
LEVERAGE_RATIO=10                    # 杠杆倍数 (降低到10倍)
MAX_POSITION_SIZE_USD=121.8          # 最大仓位价值 $121.8 (0.1 BNB)
MARGIN_REQUIREMENT_USD=12.18         # 保证金需求 $12.18 (80U钱包的15.2%)
LIQUIDATION_BUFFER_PCT=0.20          # 20%清算缓冲 (BNB跌20%约$974时平仓保护)
MAX_DAILY_TRADES=30                  # 每日最大交易次数 (10倍杠杆可增加交易)     

# Redis配置 (使用独立数据库)
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_DB=4                           # 使用DB4避免与其他实例冲突
REDIS_KEY_PREFIX=ritmex_bnb_bnb_     # 更新键前缀

# 增强分析配置 (10倍杠杆平衡决策)
ENHANCED_MODE_ENABLED=false
CONFIDENCE_THRESHOLD=0.65            # 65%置信度 (10倍杠杆平衡风险和机会)
ANALYSIS_INTERVAL=30000              # 30秒分析间隔 (适中频率)
MIN_SIGNAL_INTERVAL=60000            # 60秒最小信号间隔 (10倍杠杆适中响应)

# 日志配置
LOG_LEVEL=info
LOG_PREFIX=[BNB-BNB]                 # 更新日志前缀

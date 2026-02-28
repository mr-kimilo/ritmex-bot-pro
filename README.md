# Ritmex Trading Bot Pro

A sophisticated multi-instance cryptocurrency trading bot with support for multiple API keys and trading strategies.

## � Documentation

- **[Quick Reference](docs/QUICK-REFERENCE.md)** - Essential commands and troubleshooting
- **[Project Overview (CALLUP)](docs/CALLUP.md)** - Complete feature breakdown and architecture
- **[Quick Start Guide](docs/QUICK-START.md)** - Installation and setup instructions
- **[Watcher Fix Report](docs/fixes/WATCHER_FIX.md)** - Process monitoring script fixes (2026-01-03)

## �🚀 Quick Start

### Prerequisites
- Node.js 18+ or Bun runtime
- Redis server (for enhanced features)
- Valid API credentials

### Installation
```bash
npm install
# or
bun install
```

### Configuration
1. Copy configuration templates:
```bash
cp config/api-config.json.example config/api-config.json
cp config/.env.example config/.env
```

2. Edit `config/api-config.json` with your real API keys:
```json
{
  "apis": {
    "bnb_primary": {
      "apiKey": "YOUR_BNB_PRIMARY_API_KEY",
      "apiSecret": "YOUR_BNB_PRIMARY_API_SECRET"
    },
    "bnb_secondary": {
      "apiKey": "YOUR_BNB_SECONDARY_API_KEY", 
      "apiSecret": "YOUR_BNB_SECONDARY_API_SECRET"
    },
    "sol_dedicated": {
      "apiKey": "YOUR_SOL_DEDICATED_API_KEY",
      "apiSecret": "YOUR_SOL_DEDICATED_API_SECRET"
    }
  }
}
```

### 🚀 Quick Start: BNB Leverage Trading

For immediate 10x leverage BNB trading with optimized risk management:

```bash
# 1. Install dependencies
npm install

# 2. Configure API keys (see above)

# 3. Start BNB 10x leverage trading
npm run start:bnb-sol

# 4. Select strategy when prompted:
#    Choose "1" for Trend Following (SMA30) - Recommended for beginners
#    Choose "2" for Enhanced Trend (Redis+KDJ/RSI) - Advanced users with Redis

# 5. Monitor your trading:
#    ✅ Wallet: 80 USDT
#    ✅ Margin Used: ~$12.18 (15.2%)
#    ✅ Available: ~$67.82 (84.8%)
#    ✅ Max Daily Loss: ~$8 (10%)
```

**⚠️ Important**: The BNB leverage configuration assumes:
- 80 USDT wallet balance
- BNB price around $1218
- 10x leverage with conservative risk management
- Automatic liquidation protection at 20% BNB decline

## 🎯 Multi-Instance Trading

### Available Commands

#### Start Trading Instances
```bash
# BNB Account - BNB Trading (10x Leverage)
npm run start:bnb-sol          # Uses config/.env.bnb.sol → BNBUSDT trading

# BNB Account - ASTER Trading  
npm run start:bnb-aster        # Uses config/.env.bnb.aster → ASTERUSDT trading

# Dedicated SOL Account
npm run start:sol              # Uses config/.env.sol → SOLUSDT trading

# Dedicated BNB Account  
npm run start:bnb              # Uses config/.env.bnb → ASTERUSDT trading
```

**✨ New Feature**: All multi-instance commands now include an interactive strategy selection menu:

1. **趋势跟随策略 (SMA30)** - Basic trend following with SMA30 signals
2. **增强趋势策略 (Redis+KDJ/RSI)** - Enhanced trend analysis with technical indicators (requires Redis)
3. **做市刷单策略** - Market making with liquidity provision
4. **偏移做市策略** - Offset market making with depth-based positioning

Simply run any instance command and choose your preferred trading strategy!

#### System Management
```bash
# Check system status
bat\status.bat

# Validate configuration
bat\validate-config.bat

# Test API configuration
npm run test:api

# Test configuration routing
npm run test:config
```

### Configuration Files

| Instance | Config File | Trading Pair | API Used | Leverage | Notes |
|----------|-------------|--------------|----------|----------|-------|
| BNB-SOL | `config/.env.bnb.sol` | **BNBUSDT** | BNB Secondary API | **10x** | **Updated: Now trades BNB with optimized parameters** |
| BNB-ASTER | `config/.env.bnb.aster` | ASTERUSDT | BNB Primary API | - | BNB account ASTER trading |
| SOL | `config/.env.sol` | SOLUSDT | SOL Dedicated Account | - | Dedicated SOL account |
| BNB | `config/.env.bnb` | ASTERUSDT | BNB Primary API | - | BNB main instance |

### Multi-API Architecture

The bot supports multiple API keys for:
- **Same account, different APIs**: Use different API keys for different trading pairs on the same BNB account
- **Dedicated accounts**: Separate SOL account with its own API credentials
- **Load balancing**: Distribute trading load across multiple API keys

### 🎯 High-Leverage Trading Configuration

The **BNB-SOL instance** (`npm run start:bnb-sol`) is specially optimized for high-leverage BNBUSDT trading:

#### **📊 Trading Parameters**
- **Trading Pair**: BNBUSDT (BNB current price ~$1218)
- **Leverage**: 10x leverage for balanced risk/reward
- **Position Size**: 0.1 BNB (~$121.8 notional value)
- **Margin Requirement**: $12.18 (15.2% of 80U wallet)

#### **🛡️ Risk Management**
- **Dynamic Stop Loss**: 0.4% (adaptive to market conditions)
- **Take Profit**: 0.6% target with trailing stop
- **Liquidation Buffer**: 20% (BNB can drop to ~$974 before forced closure)
- **Daily Trade Limit**: 30 trades maximum

#### **💰 Profit Potential**
```bash
Example: BNB moves +0.6%
├── Notional Profit: $121.8 × 0.6% = $0.73
├── Leveraged Profit: $0.73 × 10 = $7.30
└── ROI: $7.30 ÷ $80 = 9.1% return
```

#### **⚠️ Risk Example**
```bash
Example: BNB moves -0.4% (triggers stop loss)
├── Notional Loss: $121.8 × 0.4% = $0.49
├── Leveraged Loss: $0.49 × 10 = $4.90
└── Impact: $4.90 ÷ $80 = 6.1% loss (manageable)
```

## 🛠️ Features

### Core Trading Features
- **Trend Following**: SMA-based trend detection and following
- **Leveraged Trading**: 10x leverage support with advanced risk management
- **Dynamic Risk Management**: Adaptive stop-loss and take-profit based on market volatility
- **Fee Protection**: Automatic fee monitoring and limits (2.2% daily, 0.6% hourly)
- **Position Management**: Automated position sizing and liquidation protection

### Advanced Features  
- **Multi-Instance Support**: Run multiple trading pairs simultaneously with different leverage settings
- **API Key Management**: Centralized API credential management with automatic routing
- **Configuration Routing**: Automatic config file selection based on npm scripts
- **Enhanced Mode**: Redis-based market analysis and technical indicators (KDJ/RSI)
- **High-Frequency Optimization**: 500ms polling for rapid market response

### Leverage Trading Protection
- **Liquidation Buffer**: 20% safety margin before forced liquidation
- **Margin Monitoring**: Real-time margin requirement tracking (15.2% of wallet)
- **Dynamic Thresholds**: Market volatility-based trigger adjustments (0.8% threshold)
- **Emergency Stops**: Automatic trading halt on excessive losses

### Risk Management
- Dynamic risk calculation based on market conditions
- Percentage-based stop-loss and take-profit
- Fee monitoring and protection
- Position size limits

## 📊 Monitoring

### Real-time Monitoring
- Live position updates
- P&L tracking
- Fee monitoring
- Market data streaming

### Logging
- Structured JSON logging
- Instance-specific log prefixes
- Configurable log levels
- Fee summary reports

## 🔧 Development

### Run Tests
```bash
npm run test:config    # Configuration tests
npm run test:api       # API configuration tests  
npm run test:routing   # Route mapping tests
npm test              # Full test suite
```

### Development Mode
```bash
npm run dev           # Development with hot reload
bun run dev           # Using Bun runtime
```

## 📚 Documentation

Detailed documentation is available in the `docs/` directory:

- **[API Management Guide](docs/guides/multi-api-management-guide.md)** - Multi-API setup and usage
- **[Deployment Guide](docs/deployment/multi-instance-deployment.md)** - Production deployment
- **[Configuration Reference](docs/guides/enhanced-trend-engine-guide.md)** - Detailed configuration options
- **[Quick Start Guide](docs/QUICK-START.md)** - Step-by-step setup instructions

## ⚠️ Security

- Never commit API keys to version control
- Use separate API keys for different instances
- Enable IP restrictions on your exchange account
- Use read-only API keys for monitoring

## 🤝 Support

For issues and questions:
1. Check the documentation in `docs/`
2. Run system diagnostics: `bat\validate-config.bat`  
3. Review logs for error details

## 📄 License

This project is for educational and personal use only. Trading cryptocurrencies involves substantial risk of loss.

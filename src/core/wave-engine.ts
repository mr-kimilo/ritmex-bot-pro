import { TrendEngine, type TrendEngineSnapshot } from './trend-engine';
import type { TradingConfig } from '../config';
import type { ExchangeAdapter } from '../exchanges/adapter';
import type { AsterKline, AsterOrder } from '../exchanges/types';
import {
  placeMarketOrder,
  unlockOperating,
  marketClose,
  type OrderLockMap,
  type OrderTimerMap,
  type OrderPendingMap,
  type LogHandler,
} from "./order-coordinator";
import { FeeMonitor } from "../utils/fee-monitor";
import { getPosition } from "../utils/strategy";
import { logger } from "../utils/logger";
import { createTradeLog } from "../state/trade-log";
import { getNotifyService, type TradeNotifyService } from "../utils/notify-service";
import { isInTradingHours, isInPriceRange, getPriceRangeInfo, getTradingHoursInfo, getCurrentTimeUTC8 } from "../utils/schedule";

/**
 * 浪头分析结果
 */
interface WaveAnalysis {
  currentVolume: number;       // 当前K线成交量
  currentPriceChange: number;  // 当前K线价格变化(绝对值)
  avgVolume: number;           // 前5根K线平均成交量
  avgPriceChange: number;      // 前5根K线平均价格变化
  volumeRatio: number;         // 成交量倍数
  priceChangeRatio: number;    // 价格变化倍数
  isUptrend: boolean;          // 是否上涨
  shouldTrade: boolean;        // 是否满足交易条件
  signal: 'BUY' | 'SELL' | 'HOLD';
}

export interface WaveEngineSnapshot extends TrendEngineSnapshot {
  wave?: {
    enabled: boolean;
    lastAnalysis: WaveAnalysis | null;
    lastAnalysisTime: number | null;
    checkInterval: number;       // 检查间隔(ms)
    klineInterval: string;       // K线周期
    waveThreshold: number;       // 浪头倍数阈值
    lookbackPeriod: number;      // 回溯K线数量
  };
}

/**
 * 浪头模式引擎 - 基于成交量和价格变化的突破策略
 * 
 * 策略描述:
 * - 观察15分钟K线的vol和price change
 * - 每2分钟检查一次
 * - 如果当前K线的vol和price change超过前5根K线平均值的3.5倍
 * - 则按照趋势方向开仓(上涨开多，下跌开空)
 */
export class WaveEngine {
  private baseEngine: TrendEngine;
  private config: TradingConfig;
  private exchange: ExchangeAdapter;
  private feeMonitor: FeeMonitor;
  
  // 浪头分析参数
  private checkInterval = 2 * 60 * 1000;  // 2分钟检查一次
  private klineInterval = '15m';           // 15分钟K线
  private waveThreshold = 3.5;             // 浪头倍数阈值
  private lookbackPeriod = 5;              // 回溯5根K线
  private dynamicPullback = 0.20;          // 动态止盈回撤比例 20%
  
  // 动态止盈追踪
  private bestPriceAfterEntry: number | null = null;  // 开仓后的最佳价格
  private positionDirection: 'LONG' | 'SHORT' | null = null;  // 当前持仓方向
  
  // 状态追踪
  private lastAnalysis: WaveAnalysis | null = null;
  private lastAnalysisTime: number = 0;
  private klineSnapshot: AsterKline[] = [];
  private openOrders: AsterOrder[] = [];
  private checkTimer: ReturnType<typeof setInterval> | null = null;
  private isRunning = false;

  // 订单控制
  private readonly locks: OrderLockMap = {};
  private readonly timers: OrderTimerMap = {};
  private readonly pending: OrderPendingMap = {};
  
  // 日志处理
  private readonly tradeLog: ReturnType<typeof createTradeLog>;
  private readonly log: LogHandler;
  
  // 通知服务
  private notifyService: TradeNotifyService;

  constructor(config: TradingConfig, exchange: ExchangeAdapter) {
    this.config = config;
    this.exchange = exchange;
    // 禁用TrendEngine的MA自动交易，仅用于监控和风控
    this.baseEngine = new TrendEngine(config, exchange, { disableAutoTrading: true });
    
    this.tradeLog = createTradeLog(config.maxLogEntries);
    this.log = (type, msg) => this.tradeLog.push(type, msg);
    
    this.feeMonitor = new FeeMonitor({
      feeRate: config.feeRate,
      maxDailyFeePct: config.maxDailyFeePct,
      maxHourlyFeePct: config.maxHourlyFeePct,
      feeWarningThreshold: config.feeWarningThreshold,
      enableFeeProtection: config.enableFeeProtection,
      logInterval: config.logFeeSummaryInterval
    });

    // 从环境变量读取配置
    this.checkInterval = parseInt(process.env.WAVE_CHECK_INTERVAL_MS || '120000');  // 默认2分钟
    this.waveThreshold = parseFloat(process.env.WAVE_THRESHOLD || '3.5');           // 默认3.5倍
    this.lookbackPeriod = parseInt(process.env.WAVE_LOOKBACK_PERIOD || '5');        // 默认5根
    this.klineInterval = process.env.WAVE_KLINE_INTERVAL || '15m';                  // 默认15分钟
    this.dynamicPullback = parseFloat(process.env.WAVE_DYNAMIC_PULLBACK || '0.20'); // 默认20%回撤
    
    // 初始化通知服务
    this.notifyService = getNotifyService();

    console.log('🌊 浪头模式引擎初始化');
    console.log(`   检查间隔: ${this.checkInterval / 1000}秒`);
    console.log(`   K线周期: ${this.klineInterval}`);
    console.log(`   浪头阈值: ${this.waveThreshold}倍`);
    console.log(`   回溯周期: ${this.lookbackPeriod}根K线`);
    console.log(`   回撤止盈: ${(this.dynamicPullback * 100).toFixed(0)}%`);
    
    // 显示时段和价格范围配置
    const tradingHours = getTradingHoursInfo();
    if (tradingHours && tradingHours.length > 0) {
      console.log(`   ⏰ 交易时段:`);
      tradingHours.forEach(period => {
        console.log(`      ${period.start} - ${period.end} (${period.timezone})`);
      });
    } else {
      console.log(`   ⏰ 交易时段: 全天候`);
    }
    
    const priceRange = getPriceRangeInfo();
    if (priceRange && priceRange.enabled) {
      console.log(`   💰 价格范围: $${priceRange.min} - $${priceRange.max} (${priceRange.symbol})`);
    } else {
      console.log(`   💰 价格范围: 无限制`);
    }
  }

  /**
   * 启动引擎
   */
  start(): void {
    if (this.isRunning) return;
    this.isRunning = true;

    console.log('🚀 启动浪头模式引擎...');
    
    // 启动基础引擎(处理止盈止损)
    this.baseEngine.start();
    
    // 订阅15分钟K线数据
    this.subscribeKlines();
    
    // 启动浪头检测定时器
    this.checkTimer = setInterval(() => {
      this.performWaveAnalysis().catch(error => {
        console.error('❌ 浪头分析失败:', error);
      });
    }, this.checkInterval);

    // 启动动态回撤检查定时器 (每10秒检查一次)
    setInterval(() => {
      this.checkDynamicPullback().catch(error => {
        console.error('❌ 动态回撤检查失败:', error);
      });
    }, 10000);

    // 延迟5秒后执行第一次分析
    setTimeout(() => {
      this.performWaveAnalysis().catch(console.error);
    }, 5000);

    logger.writeSystem('浪头模式引擎已启动');
  }

  /**
   * 停止引擎
   */
  stop(): void {
    if (!this.isRunning) return;
    this.isRunning = false;

    if (this.checkTimer) {
      clearInterval(this.checkTimer);
      this.checkTimer = null;
    }

    this.baseEngine.stop();
    console.log('🛑 浪头模式引擎已停止');
    logger.writeSystem('浪头模式引擎已停止');
  }

  /**
   * 订阅K线数据
   */
  private subscribeKlines(): void {
    try {
      this.exchange.watchKlines(this.config.symbol, this.klineInterval, (klines) => {
        this.klineSnapshot = Array.isArray(klines) ? klines : [];
      });
      console.log(`📊 已订阅 ${this.config.symbol} ${this.klineInterval} K线数据`);
    } catch (err) {
      console.error('❌ 订阅K线失败:', err);
    }
    
    // 订阅订单数据
    try {
      this.exchange.watchOrders((orders) => {
        this.openOrders = Array.isArray(orders)
          ? orders.filter((order) => order.type !== "MARKET" && order.symbol === this.config.symbol)
          : [];
      });
      console.log(`📋 已订阅订单数据`);
    } catch (err) {
      console.error('❌ 订阅订单失败:', err);
    }
  }

  /**
   * 执行浪头分析
   */
  private async performWaveAnalysis(): Promise<void> {
    if (!this.isRunning) return;

    // 需要至少 lookbackPeriod + 1 根K线
    const requiredKlines = this.lookbackPeriod + 1;
    if (this.klineSnapshot.length < requiredKlines) {
      console.log(`⏳ 等待K线数据 (当前: ${this.klineSnapshot.length}/${requiredKlines})`);
      return;
    }

    // 获取最近的K线数据
    const recentKlines = this.klineSnapshot.slice(-requiredKlines);
    const currentKline = recentKlines[recentKlines.length - 1];
    const previousKlines = recentKlines.slice(0, this.lookbackPeriod);

    // 确保当前K线存在
    if (!currentKline) {
      console.log('⏳ 等待当前K线数据...');
      return;
    }

    // 分析当前K线
    const currentVolume = parseFloat(currentKline.volume);
    const currentOpen = parseFloat(currentKline.open);
    const currentClose = parseFloat(currentKline.close);
    const currentPriceChange = Math.abs(currentClose - currentOpen);
    const isUptrend = currentClose > currentOpen;

    // 计算前5根K线的平均值
    let totalVolume = 0;
    let totalPriceChange = 0;
    
    for (const kline of previousKlines) {
      totalVolume += parseFloat(kline.volume);
      totalPriceChange += Math.abs(parseFloat(kline.close) - parseFloat(kline.open));
    }
    
    const avgVolume = totalVolume / this.lookbackPeriod;
    const avgPriceChange = totalPriceChange / this.lookbackPeriod;

    // 计算倍数
    const volumeRatio = avgVolume > 0 ? currentVolume / avgVolume : 0;
    const priceChangeRatio = avgPriceChange > 0 ? currentPriceChange / avgPriceChange : 0;

    // 判断是否满足浪头条件
    const shouldTrade = volumeRatio >= this.waveThreshold && priceChangeRatio >= this.waveThreshold;
    
    // 生成信号
    let signal: 'BUY' | 'SELL' | 'HOLD' = 'HOLD';
    if (shouldTrade) {
      signal = isUptrend ? 'BUY' : 'SELL';
    }

    // 保存分析结果
    this.lastAnalysis = {
      currentVolume,
      currentPriceChange,
      avgVolume,
      avgPriceChange,
      volumeRatio,
      priceChangeRatio,
      isUptrend,
      shouldTrade,
      signal
    };
    this.lastAnalysisTime = Date.now();

    // 输出分析日志
    const trendIcon = isUptrend ? '📈' : '📉';
    console.log(`\n🌊 浪头分析 @ ${new Date().toLocaleTimeString()}`);
    console.log(`   ${trendIcon} 趋势: ${isUptrend ? '上涨' : '下跌'}`);
    console.log(`   📊 成交量: ${currentVolume.toFixed(2)} (平均: ${avgVolume.toFixed(2)}, ${volumeRatio.toFixed(2)}x)`);
    console.log(`   💹 价格变化: $${currentPriceChange.toFixed(4)} (平均: $${avgPriceChange.toFixed(4)}, ${priceChangeRatio.toFixed(2)}x)`);
    console.log(`   🎯 信号: ${signal} (阈值: ${this.waveThreshold}x)`);

    // 执行交易决策
    if (shouldTrade && signal !== 'HOLD') {
      await this.executeWaveTrade(signal, currentClose);
    }
  }

  /**
   * 检查动态回撤止盈
   */
  private async checkDynamicPullback(): Promise<void> {
    if (!this.isRunning) return;

    const baseSnapshot = this.baseEngine.getSnapshot();
    const position = baseSnapshot.position;
    const hasPosition = Math.abs(position.positionAmt) > 1e-8;

    // 没有持仓时重置追踪数据
    if (!hasPosition) {
      if (this.bestPriceAfterEntry !== null) {
        this.bestPriceAfterEntry = null;
        this.positionDirection = null;
      }
      return;
    }

    // 确定持仓方向
    const isLong = position.positionAmt > 0;
    const direction = isLong ? 'LONG' : 'SHORT';

    // 初始化方向追踪
    if (this.positionDirection === null) {
      this.positionDirection = direction;
      this.bestPriceAfterEntry = position.entryPrice;
      console.log(`📊 开始追踪${direction === 'LONG' ? '多头' : '空头'}持仓的最佳价格: $${this.bestPriceAfterEntry.toFixed(4)}`);
      return;
    }

    // 获取当前价格
    const currentPrice = baseSnapshot.lastPrice;
    if (currentPrice === null) return;

    // 更新最佳价格
    if (direction === 'LONG') {
      // 做多：追踪最高价
      if (this.bestPriceAfterEntry === null || currentPrice > this.bestPriceAfterEntry) {
        const oldBest = this.bestPriceAfterEntry;
        this.bestPriceAfterEntry = currentPrice;
        if (oldBest !== null) {
          const improvementPct = ((currentPrice - oldBest) / oldBest) * 100;
          console.log(`📈 更新多头最佳价格: $${oldBest.toFixed(4)} → $${currentPrice.toFixed(4)} (+${improvementPct.toFixed(2)}%)`);
        }
      }
    } else {
      // 做空：追踪最低价
      if (this.bestPriceAfterEntry === null || currentPrice < this.bestPriceAfterEntry) {
        const oldBest = this.bestPriceAfterEntry;
        this.bestPriceAfterEntry = currentPrice;
        if (oldBest !== null) {
          const improvementPct = ((oldBest - currentPrice) / oldBest) * 100;
          console.log(`📉 更新空头最佳价格: $${oldBest.toFixed(4)} → $${currentPrice.toFixed(4)} (+${improvementPct.toFixed(2)}%)`);
        }
      }
    }

    // 检查是否触发回撤止盈
    if (this.bestPriceAfterEntry !== null) {
      let pullbackPct = 0;

      if (direction === 'LONG') {
        // 做多：检查从最高点回撤
        pullbackPct = (this.bestPriceAfterEntry - currentPrice) / this.bestPriceAfterEntry;
      } else {
        // 做空：检查从最低点反弹
        pullbackPct = (currentPrice - this.bestPriceAfterEntry) / this.bestPriceAfterEntry;
      }

      // 是否满足回撤条件
      if (pullbackPct >= this.dynamicPullback) {
        console.log(`\n🎯 触发动态回撤止盈!`);
        console.log(`   方向: ${direction === 'LONG' ? '多头' : '空头'}`);
        console.log(`   最佳价格: $${this.bestPriceAfterEntry.toFixed(4)}`);
        console.log(`   当前价格: $${currentPrice.toFixed(4)}`);
        console.log(`   回撤幅度: ${(pullbackPct * 100).toFixed(2)}% (阈值: ${(this.dynamicPullback * 100).toFixed(0)}%)`);

        // 执行平仓
        try {
          const closeSide = isLong ? 'SELL' : 'BUY';
          await marketClose(
            this.exchange,
            this.config.symbol,
            this.openOrders,
            this.locks,
            this.timers,
            this.pending,
            closeSide,
            Math.abs(position.positionAmt),
            this.log
          );

          // 计算盈亏
          const pnl = (direction === 'LONG'
            ? currentPrice - position.entryPrice
            : position.entryPrice - currentPrice) * Math.abs(position.positionAmt);

          // 记录手续费
          this.feeMonitor.recordTrade({
            symbol: this.config.symbol,
            side: closeSide,
            quantity: Math.abs(position.positionAmt),
            price: currentPrice,
            orderId: `wave_pullback_${Date.now()}`
          });

          console.log(`✅ 动态回撤平仓完成: ${Math.abs(position.positionAmt)} @ $${currentPrice.toFixed(4)}`);
          logger.writeTrade(`动态回撤平仓: ${direction === 'LONG' ? '多头' : '空头'} ${Math.abs(position.positionAmt)} @ $${currentPrice.toFixed(4)}`);
          logger.writeTrade(`平仓${pnl > 0 ? '盈利' : '亏损'}: $${Math.abs(pnl).toFixed(4)} USDT`);

          // 发送平仓通知
          const closeSnapshot = this.baseEngine.getSnapshot();
          this.notifyService.notifyOrderClose({
            symbol: this.config.symbol,
            side: closeSide,
            quantity: Math.abs(position.positionAmt),
            price: currentPrice,
            pnl,
            strategy: `Wave-Pullback-${(pullbackPct * 100).toFixed(0)}%`,
            balance: undefined,
            totalProfit: closeSnapshot.totalProfit,
            totalTrades: closeSnapshot.totalTrades
          }).catch(err => console.warn('通知发送失败:', err));

          // 重置追踪数据
          this.bestPriceAfterEntry = null;
          this.positionDirection = null;

        } catch (err) {
          console.error('❌ 动态回撤平仓失败:', err);
          unlockOperating(this.locks, this.timers, this.pending, 'MARKET');
        }
      }
    }
  }

  /**
   * 执行浪头交易
   */
  private async executeWaveTrade(signal: 'BUY' | 'SELL', price: number): Promise<void> {
    // 检查是否在允许交易的时间段
    if (!isInTradingHours()) {
      const currentTime = getCurrentTimeUTC8();
      console.log(`⏰ 不在交易时段内，跳过交易 (当前时间: ${currentTime})`);
      return;
    }

    // 检查价格是否在允许的范围内
    if (!isInPriceRange(this.config.symbol, price)) {
      const priceRange = getPriceRangeInfo();
      console.log(`💰 价格不在允许范围内，跳过交易 (当前: $${price.toFixed(2)}, 范围: $${priceRange?.min} - $${priceRange?.max})`);
      return;
    }

    const baseSnapshot = this.baseEngine.getSnapshot();
    const position = baseSnapshot.position;
    const hasPosition = Math.abs(position.positionAmt) > 1e-8;
    const isLong = position.positionAmt > 0;
    const isShort = position.positionAmt < 0;

    // 检查手续费保护
    if (this.feeMonitor.shouldStopTrading()) {
      console.log('🚨 手续费保护激活，跳过交易');
      return;
    }

    // 已有仓位时的处理
    if (hasPosition) {
      // 如果信号与持仓方向相反，平仓
      if ((isLong && signal === 'SELL') || (isShort && signal === 'BUY')) {
        console.log(`🔄 浪头反转信号，准备平仓...`);
        
        try {
          const closeSide = isLong ? 'SELL' : 'BUY';
          await marketClose(
            this.exchange,
            this.config.symbol,
            this.openOrders,
            this.locks,
            this.timers,
            this.pending,
            closeSide,
            Math.abs(position.positionAmt),
            this.log
          );
          
          // 记录手续费
          this.feeMonitor.recordTrade({
            symbol: this.config.symbol,
            side: isLong ? 'SELL' : 'BUY',
            quantity: Math.abs(position.positionAmt),
            price,
            orderId: `wave_close_${Date.now()}`
          });
          
          console.log(`✅ 浪头平仓完成: ${Math.abs(position.positionAmt)} @ $${price.toFixed(4)}`);
          logger.writeTrade(`浪头平仓: ${Math.abs(position.positionAmt)} @ $${price.toFixed(4)}`);
          
          // 发送平仓通知 (包含账户信息)
          const closeSnapshot = this.baseEngine.getSnapshot();
          this.notifyService.notifyOrderClose({
            symbol: this.config.symbol,
            side: isLong ? 'SELL' : 'BUY',
            quantity: Math.abs(position.positionAmt),
            price,
            pnl: closeSnapshot.pnl,
            strategy: 'Wave',
            balance: undefined,
            totalProfit: closeSnapshot.totalProfit,
            totalTrades: closeSnapshot.totalTrades
          }).catch(err => console.warn('通知发送失败:', err));
          
          // 重置动态追踪数据
          this.bestPriceAfterEntry = null;
          this.positionDirection = null;
          
        } catch (err) {
          console.error('❌ 浪头平仓失败:', err);
          unlockOperating(this.locks, this.timers, this.pending, 'MARKET');
        }
      } else {
        console.log(`✋ 已有同向仓位，跳过开仓`);
      }
      return;
    }

    // 无仓位时开新仓
    console.log(`🌊 浪头信号触发! ${signal === 'BUY' ? '📈 做多' : '📉 做空'}`);
    
    try {
      await placeMarketOrder(
        this.exchange,
        this.config.symbol,
        this.openOrders,
        this.locks,
        this.timers,
        this.pending,
        signal,
        this.config.tradeAmount,
        this.log
      );
      
      // 记录手续费
      this.feeMonitor.recordTrade({
        symbol: this.config.symbol,
        side: signal,
        quantity: this.config.tradeAmount,
        price,
        orderId: `wave_open_${Date.now()}`
      });
      
      const direction = signal === 'BUY' ? '多头' : '空头';
      console.log(`✅ 浪头开仓成功: ${direction} ${this.config.tradeAmount} @ $${price.toFixed(4)}`);
      logger.writeTrade(`浪头开仓: ${direction} ${this.config.tradeAmount} @ $${price.toFixed(4)}`);
      
      // 初始化动态回撤追踪
      this.bestPriceAfterEntry = price;
      this.positionDirection = signal === 'BUY' ? 'LONG' : 'SHORT';
      console.log(`📊 开始追踪${direction}持仓的最佳价格: $${price.toFixed(4)}`);
      
      // 发送开仓通知 (包含账户信息)
      const openSnapshot = this.baseEngine.getSnapshot();
      const leverageRatio = parseInt(process.env.LEVERAGE_RATIO || '10');
      this.notifyService.notifyOrderOpen({
        symbol: this.config.symbol,
        side: signal,
        quantity: this.config.tradeAmount,
        price,
        strategy: 'Wave',
        balance: undefined,
        leverage: leverageRatio
      }).catch(err => console.warn('通知发送失败:', err));
      
    } catch (err) {
      console.error('❌ 浪头开仓失败:', err);
      unlockOperating(this.locks, this.timers, this.pending, 'MARKET');
    }
  }

  /**
   * 获取快照
   */
  getSnapshot(): WaveEngineSnapshot {
    const baseSnapshot = this.baseEngine.getSnapshot();
    
    return {
      ...baseSnapshot,
      wave: {
        enabled: true,
        lastAnalysis: this.lastAnalysis,
        lastAnalysisTime: this.lastAnalysisTime,
        checkInterval: this.checkInterval,
        klineInterval: this.klineInterval,
        waveThreshold: this.waveThreshold,
        lookbackPeriod: this.lookbackPeriod
      }
    };
  }

  /**
   * 事件监听(代理到基础引擎)
   */
  on(event: string, handler: (snapshot: WaveEngineSnapshot) => void): void {
    (this.baseEngine as any).on(event, handler);
  }

  off(event: string, handler: (snapshot: WaveEngineSnapshot) => void): void {
    (this.baseEngine as any).off(event, handler);
  }
}

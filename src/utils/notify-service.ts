/**
 * 交易通知服务
 * 用于在下单/平仓后发送通知消息
 */

export interface NotifyConfig {
  enabled: boolean;
  baseUrl: string;
  chatId: string;
  parseMode?: 'MarkdownV2' | 'HTML' | 'None';
  disableWebPagePreview?: boolean;
  disableNotification?: boolean;
}

export interface NotifyMessage {
  chat_id: string;
  text: string;
  parse_mode?: string;
  disable_web_page_preview?: boolean;
  disable_notification?: boolean;
}

export interface NotifyResponse {
  status: 'success' | 'error';
  message_id?: number;
  error?: string;
}

/**
 * 交易通知服务类
 */
export class TradeNotifyService {
  private config: NotifyConfig;
  private enabled: boolean;

  constructor(config?: Partial<NotifyConfig>) {
    this.config = {
      enabled: process.env.NOTIFY_ENABLED === 'true',
      baseUrl: process.env.NOTIFY_BASE_URL || 'http://127.0.0.1:8000',
      chatId: process.env.NOTIFY_CHAT_ID || '',
      parseMode: (process.env.NOTIFY_PARSE_MODE as 'MarkdownV2' | 'HTML' | 'None') || 'None',
      disableWebPagePreview: process.env.NOTIFY_DISABLE_PREVIEW === 'true',
      disableNotification: process.env.NOTIFY_SILENT === 'true',
      ...config
    };
    
    this.enabled = this.config.enabled && !!this.config.chatId;
    
    if (this.enabled) {
      console.log(`📢 交易通知服务已启用`);
      console.log(`   API地址: ${this.config.baseUrl}`);
      console.log(`   Chat ID: ${this.config.chatId.substring(0, 4)}****`);
    } else {
      console.log('📢 交易通知服务未启用');
    }
  }

  /**
   * 格式化时间 (UTC+8)
   */
  private formatTime(): string {
    const now = new Date();
    // UTC+8
    const utc8 = new Date(now.getTime() + 8 * 60 * 60 * 1000);
    const year = utc8.getUTCFullYear();
    const month = String(utc8.getUTCMonth() + 1).padStart(2, '0');
    const day = String(utc8.getUTCDate()).padStart(2, '0');
    const hour = String(utc8.getUTCHours()).padStart(2, '0');
    const minute = String(utc8.getUTCMinutes()).padStart(2, '0');
    const second = String(utc8.getUTCSeconds()).padStart(2, '0');
    return `${year}-${month}-${day} ${hour}:${minute}:${second}`;
  }

  /**
   * 发送通知消息
   */
  async sendMessage(text: string): Promise<NotifyResponse | null> {
    if (!this.enabled) return null;
    
    const message: NotifyMessage = {
      chat_id: this.config.chatId,
      text,
      parse_mode: this.config.parseMode,
      disable_web_page_preview: this.config.disableWebPagePreview,
      disable_notification: this.config.disableNotification
    };
    
    try {
      const url = `${this.config.baseUrl}/notify/sendMessage`;
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=utf-8'
        },
        body: JSON.stringify(message)
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        console.warn(`⚠️ 通知发送失败: HTTP ${response.status} - ${errorText}`);
        return { status: 'error', error: errorText };
      }
      
      const result = await response.json() as NotifyResponse;
      return result;
    } catch (error) {
      console.warn(`⚠️ 通知发送异常: ${error}`);
      return { status: 'error', error: String(error) };
    }
  }

  /**
   * 发送开仓通知
   */
  async notifyOrderOpen(params: {
    symbol: string;
    side: 'BUY' | 'SELL';
    quantity: number;
    price: number;
    strategy?: string;
    balance?: number;
    leverage?: number;
  }): Promise<void> {
    const { symbol, side, quantity, price, strategy = '浪头模式', balance, leverage } = params;
    const direction = side === 'BUY' ? 'LONG' : 'SHORT';
    const positionValue = quantity * price;
    const balanceText = balance !== undefined ? `$${balance.toFixed(2)}` : 'N/A';
    const leverageText = leverage !== undefined ? `${leverage}x` : 'N/A';
    const marginUsed = leverage && balance ? ((positionValue / leverage / balance) * 100).toFixed(1) : 'N/A';
    
    const text = `[OPEN] ${symbol} ${direction}\n` +
      `Qty: ${quantity} @ $${price.toFixed(2)}\n` +
      `Value: $${positionValue.toFixed(2)} (${leverageText})\n` +
      `Balance: ${balanceText}\n` +
      `Margin: ${marginUsed}%\n` +
      `Time: ${this.formatTime()}`;
    
    await this.sendMessage(text);
  }

  /**
   * 发送平仓通知
   */
  async notifyOrderClose(params: {
    symbol: string;
    side: 'BUY' | 'SELL';
    quantity: number;
    price: number;
    pnl?: number;
    strategy?: string;
    balance?: number;
    totalProfit?: number;
    totalTrades?: number;
  }): Promise<void> {
    const { symbol, side, quantity, price, pnl, strategy = '浪头模式', balance, totalProfit, totalTrades } = params;
    const action = side === 'BUY' ? 'CLOSE SHORT' : 'CLOSE LONG';
    const pnlText = pnl !== undefined 
      ? `${pnl >= 0 ? '+' : ''}$${pnl.toFixed(2)}` 
      : 'N/A';
    const balanceText = balance !== undefined ? `$${balance.toFixed(2)}` : 'N/A';
    const totalProfitText = totalProfit !== undefined ? `${totalProfit >= 0 ? '+' : ''}$${totalProfit.toFixed(2)}` : 'N/A';
    const tradesText = totalTrades !== undefined ? `${totalTrades}` : 'N/A';
    
    const text = `[CLOSE] ${symbol} ${action}\n` +
      `Qty: ${quantity} @ $${price.toFixed(2)}\n` +
      `PnL: ${pnlText}\n` +
      `Balance: ${balanceText}\n` +
      `Total PnL: ${totalProfitText}\n` +
      `Trades: ${tradesText}\n` +
      `Time: ${this.formatTime()}`;
    
    await this.sendMessage(text);
  }

  /**
   * 发送浪头信号通知
   */
  async notifyWaveSignal(params: {
    symbol: string;
    signal: 'BUY' | 'SELL';
    volumeRatio: number;
    priceChangeRatio: number;
    currentPrice: number;
  }): Promise<void> {
    const { symbol, signal, volumeRatio, priceChangeRatio, currentPrice } = params;
    const direction = signal === 'BUY' ? 'BULLISH' : 'BEARISH';
    
    const text = `[WAVE] ${symbol} ${direction}\n` +
      `Volume: ${volumeRatio.toFixed(2)}x\n` +
      `Price Change: ${priceChangeRatio.toFixed(2)}x\n` +
      `Price: $${currentPrice.toFixed(2)}\n` +
      `Time: ${this.formatTime()}`;
    
    await this.sendMessage(text);
  }
}

// 单例实例
let notifyServiceInstance: TradeNotifyService | null = null;

/**
 * 获取通知服务单例
 */
export function getNotifyService(): TradeNotifyService {
  if (!notifyServiceInstance) {
    notifyServiceInstance = new TradeNotifyService();
  }
  return notifyServiceInstance;
}

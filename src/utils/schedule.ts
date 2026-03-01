/**
 * 交易时段和价格范围检查工具
 */

import * as fs from 'fs';
import * as path from 'path';

interface TradingHour {
  start: string;  // 格式: "HH:MM"
  end: string;    // 格式: "HH:MM"
  timezone: string;
}

interface PriceRange {
  enabled: boolean;
  min: number;
  max: number;
  symbol: string;
}

interface ScheduleConfig {
  check_schedule: string;
  trading_hours?: TradingHour[];
  price_range?: PriceRange;
}

let scheduleCache: ScheduleConfig | null = null;
let lastLoadTime = 0;
const CACHE_TTL = 60000; // 1分钟缓存

/**
 * 加载时段配置
 */
function loadScheduleConfig(): ScheduleConfig {
  const now = Date.now();
  if (scheduleCache && (now - lastLoadTime) < CACHE_TTL) {
    return scheduleCache;
  }

  try {
    const configPath = path.join(process.cwd(), 'config', 'schedule-info.json');
    const content = fs.readFileSync(configPath, 'utf-8');
    scheduleCache = JSON.parse(content);
    lastLoadTime = now;
    return scheduleCache!;
  } catch (error) {
    console.warn('⚠️ 无法加载schedule-info.json，使用默认配置:', error);
    return {
      check_schedule: "0 0 * * *",
      trading_hours: [],
      price_range: { enabled: false, min: 0, max: Infinity, symbol: '' }
    };
  }
}

/**
 * 解析时间字符串为分钟数
 */
function parseTimeToMinutes(timeStr: string): number {
  const parts = timeStr.split(':').map(Number);
  const hours = parts[0] || 0;
  const minutes = parts[1] || 0;
  return hours * 60 + minutes;
}

/**
 * 检查当前是否在允许交易的时间段内
 */
export function isInTradingHours(): boolean {
  const config = loadScheduleConfig();
  
  // 如果没有配置交易时段，默认允许全天交易
  if (!config.trading_hours || config.trading_hours.length === 0) {
    return true;
  }

  // 获取当前时间 (UTC+8)
  const now = new Date();
  const utc8 = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  const currentHour = utc8.getUTCHours();
  const currentMinute = utc8.getUTCMinutes();
  const currentMinutes = currentHour * 60 + currentMinute;

  // 检查是否在任一时段内
  for (const period of config.trading_hours) {
    const startMinutes = parseTimeToMinutes(period.start);
    const endMinutes = parseTimeToMinutes(period.end);

    // 处理跨天情况 (如 20:00 - 24:00)
    if (endMinutes === 24 * 60) {
      // 转换为 23:59:59
      if (currentMinutes >= startMinutes) {
        return true;
      }
    } else if (startMinutes <= endMinutes) {
      // 正常时段 (如 08:00 - 12:00)
      if (currentMinutes >= startMinutes && currentMinutes < endMinutes) {
        return true;
      }
    } else {
      // 跨天时段 (如 22:00 - 02:00)
      if (currentMinutes >= startMinutes || currentMinutes < endMinutes) {
        return true;
      }
    }
  }

  return false;
}

/**
 * 检查价格是否在允许的范围内
 */
export function isInPriceRange(symbol: string, price: number): boolean {
  const config = loadScheduleConfig();
  
  // 如果没有配置价格范围或未启用，默认允许
  if (!config.price_range || !config.price_range.enabled) {
    return true;
  }

  // 检查交易对是否匹配
  if (config.price_range.symbol && config.price_range.symbol !== symbol) {
    return true; // 不匹配的交易对不受限制
  }

  // 检查价格范围
  return price >= config.price_range.min && price <= config.price_range.max;
}

/**
 * 获取价格范围信息（用于日志）
 */
export function getPriceRangeInfo(): { enabled: boolean; min: number; max: number; symbol: string } | null {
  const config = loadScheduleConfig();
  return config.price_range || null;
}

/**
 * 获取交易时段信息（用于日志）
 */
export function getTradingHoursInfo(): TradingHour[] {
  const config = loadScheduleConfig();
  return config.trading_hours || [];
}

/**
 * 格式化当前时间 (UTC+8)
 */
export function getCurrentTimeUTC8(): string {
  const now = new Date();
  const utc8 = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  const hour = String(utc8.getUTCHours()).padStart(2, '0');
  const minute = String(utc8.getUTCMinutes()).padStart(2, '0');
  return `${hour}:${minute}`;
}

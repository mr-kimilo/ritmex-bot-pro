#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
比特币交易时段分析工具
分析币安BTC/USDT最近一周的1小时K线数据，找出每天交易量和价格变化最活跃的时段
交易量权重: 0.6
价格变化权重: 0.4
"""

import ccxt
import pandas as pd
from datetime import datetime, timedelta
import json
from typing import List, Dict, Tuple
import statistics
import os

# 配置
SYMBOL = 'BTC/USDT'
TIMEFRAME = '1h'
DAYS_TO_ANALYZE = 30  # 分析一个月的数据
VOLUME_WEIGHT = 0.6
PRICE_CHANGE_WEIGHT = 0.4
TOP_HOURS_PER_DAY = 8

# 代理配置 - 常见的本地代理端口
PROXY_URLS = [
    'http://127.0.0.1:7890',  # Clash
    'http://127.0.0.1:1080',  # Shadowsocks
    'http://127.0.0.1:8080',  # 通用HTTP代理
]


def fetch_binance_data(days: int = 7) -> pd.DataFrame:
    """
    从币安获取BTC/USDT的1小时K线数据
    
    Args:
        days: 要获取的天数
    
    Returns:
        包含OHLCV数据的DataFrame
    """
    print(f"🔄 正在从币安获取 {SYMBOL} 最近 {days} 天的1小时K线数据...")
    
    # 尝试从环境变量获取代理
    proxy_url = os.environ.get('HTTP_PROXY') or os.environ.get('HTTPS_PROXY') or \
                os.environ.get('http_proxy') or os.environ.get('https_proxy')
    
    # 如果没有环境变量，尝试常见代理端口
    proxies_to_try = []
    if proxy_url:
        proxies_to_try.append(proxy_url)
        print(f"   使用环境变量代理: {proxy_url}")
    else:
        proxies_to_try.extend(PROXY_URLS)
        print(f"   未检测到环境变量代理，尝试常见代理端口...")
    
    # 也尝试不使用代理（直连）
    proxies_to_try.append(None)
    
    last_error = None
    
    for proxy in proxies_to_try:
        try:
            if proxy:
                print(f"   🔌 尝试使用代理: {proxy}")
                exchange = ccxt.binance({
                    'enableRateLimit': True,
                    'timeout': 30000,
                    'proxies': {
                        'http': proxy,
                        'https': proxy,
                    },
                    'options': {
                        'defaultType': 'spot',
                    }
                })
            else:
                print(f"   🔌 尝试直连（无代理）...")
                exchange = ccxt.binance({
                    'enableRateLimit': True,
                    'timeout': 30000,
                    'options': {
                        'defaultType': 'spot',
                    }
                })
            
            # 尝试连接
            print(f"      正在连接币安市场...")
            exchange.load_markets()
            print(f"      ✅ 成功连接！")
            
            # 成功连接后获取数据
            break
            
        except Exception as e:
            last_error = e
            error_msg = str(e)
            if 'Connection' in error_msg or 'Timeout' in error_msg:
                print(f"      ❌ 连接失败")
            else:
                print(f"      ❌ 错误: {error_msg[:80]}")
            continue
    else:
        # 所有代理都失败了
        raise Exception(f"无法连接到币安API (尝试了 {len(proxies_to_try)} 种方式): {last_error}")
    
    # 计算时间范围
    end_time = datetime.now()
    start_time = end_time - timedelta(days=days)
    since = int(start_time.timestamp() * 1000)
    
    all_candles = []
    current_since = since
    
    while True:
        try:
            candles = exchange.fetch_ohlcv(
                SYMBOL,
                timeframe=TIMEFRAME,
                since=current_since,
                limit=1000
            )
            
            if not candles:
                break
            
            all_candles.extend(candles)
            print(f"   已获取 {len(all_candles)} 根K线数据...")
            
            # 检查是否已经获取到最新数据
            last_timestamp = candles[-1][0]
            if last_timestamp >= int(end_time.timestamp() * 1000):
                break
            
            current_since = last_timestamp + 1
            
        except Exception as e:
            print(f"❌ 获取数据失败: {e}")
            break
    
    # 转换为DataFrame
    df = pd.DataFrame(all_candles, columns=['timestamp', 'open', 'high', 'low', 'close', 'volume'])
    df['datetime'] = pd.to_datetime(df['timestamp'], unit='ms')
    df['date'] = df['datetime'].dt.date
    df['hour'] = df['datetime'].dt.hour
    
    # 计算价格变化
    df['price_change'] = abs(df['close'] - df['open'])
    df['price_change_pct'] = (df['price_change'] / df['open']) * 100
    
    print(f"✅ 成功获取 {len(df)} 根K线数据")
    print(f"   时间范围: {df['datetime'].min()} 至 {df['datetime'].max()}")
    
    return df


def calculate_normalized_scores(df: pd.DataFrame) -> pd.DataFrame:
    """
    计算归一化的交易量和价格变化分数
    
    Args:
        df: 包含K线数据的DataFrame
    
    Returns:
        添加了归一化分数的DataFrame
    """
    # 归一化交易量（使用每天的最大值进行归一化）
    df['volume_norm'] = df.groupby('date')['volume'].transform(
        lambda x: (x - x.min()) / (x.max() - x.min()) if x.max() > x.min() else 0
    )
    
    # 归一化价格变化（使用每天的最大值进行归一化）
    df['price_change_norm'] = df.groupby('date')['price_change_pct'].transform(
        lambda x: (x - x.min()) / (x.max() - x.min()) if x.max() > x.min() else 0
    )
    
    # 计算加权综合得分
    df['weighted_score'] = (
        df['volume_norm'] * VOLUME_WEIGHT + 
        df['price_change_norm'] * PRICE_CHANGE_WEIGHT
    )
    
    return df


def analyze_by_day(df: pd.DataFrame) -> Dict[str, List[Dict]]:
    """
    按天分析，找出每天得分最高的时段
    
    Args:
        df: 包含分数的DataFrame
    
    Returns:
        每天的分析结果
    """
    results = {}
    
    for date in df['date'].unique():
        day_data = df[df['date'] == date].copy()
        day_data = day_data.sort_values('weighted_score', ascending=False)
        
        top_hours = day_data.head(TOP_HOURS_PER_DAY)
        
        results[str(date)] = []
        for _, row in top_hours.iterrows():
            results[str(date)].append({
                'hour': int(row['hour']),
                'datetime': row['datetime'].strftime('%Y-%m-%d %H:%M:%S'),
                'volume': float(row['volume']),
                'price_change_pct': float(row['price_change_pct']),
                'weighted_score': float(row['weighted_score']),
                'open': float(row['open']),
                'close': float(row['close']),
                'high': float(row['high']),
                'low': float(row['low'])
            })
    
    return results


def analyze_overall_patterns(df: pd.DataFrame) -> Dict:
    """
    分析整体时段模式
    
    Args:
        df: 包含分数的DataFrame
    
    Returns:
        整体分析结果
    """
    # 按小时统计平均得分
    hourly_stats = df.groupby('hour').agg({
        'weighted_score': ['mean', 'std', 'count'],
        'volume': 'mean',
        'price_change_pct': 'mean'
    }).round(4)
    
    hourly_stats.columns = ['avg_score', 'std_score', 'count', 'avg_volume', 'avg_price_change_pct']
    hourly_stats = hourly_stats.sort_values('avg_score', ascending=False)
    
    # 找出最活跃的时段
    top_hours = hourly_stats.head(TOP_HOURS_PER_DAY)
    
    return {
        'hourly_statistics': hourly_stats.to_dict('index'),
        'top_trading_hours': [int(h) for h in top_hours.index.tolist()],
        'top_hours_details': top_hours.to_dict('index')
    }


def generate_html_report(daily_results: Dict, overall_patterns: Dict, df: pd.DataFrame) -> str:
    """
    生成HTML报告
    
    Args:
        daily_results: 每日分析结果
        overall_patterns: 整体模式分析结果
        df: 原始数据
    
    Returns:
        HTML内容
    """
    html = f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>比特币交易时段分析报告</title>
    <style>
        * {{
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }}
        
        body {{
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            padding: 20px;
            line-height: 1.6;
        }}
        
        .container {{
            max-width: 1400px;
            margin: 0 auto;
            background: white;
            border-radius: 15px;
            box-shadow: 0 10px 40px rgba(0,0,0,0.2);
            overflow: hidden;
        }}
        
        .header {{
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 40px;
            text-align: center;
        }}
        
        .header h1 {{
            font-size: 2.5em;
            margin-bottom: 10px;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.3);
        }}
        
        .header p {{
            font-size: 1.1em;
            opacity: 0.95;
        }}
        
        .summary {{
            background: #f8f9fa;
            padding: 30px;
            border-bottom: 3px solid #e9ecef;
        }}
        
        .summary h2 {{
            color: #495057;
            margin-bottom: 20px;
            font-size: 1.8em;
        }}
        
        .stats-grid {{
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 20px;
            margin-top: 20px;
        }}
        
        .stat-card {{
            background: white;
            padding: 20px;
            border-radius: 10px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
            text-align: center;
            transition: transform 0.3s;
        }}
        
        .stat-card:hover {{
            transform: translateY(-5px);
            box-shadow: 0 5px 20px rgba(0,0,0,0.15);
        }}
        
        .stat-card h3 {{
            color: #6c757d;
            font-size: 0.9em;
            margin-bottom: 10px;
            text-transform: uppercase;
        }}
        
        .stat-card .value {{
            font-size: 2em;
            font-weight: bold;
            color: #667eea;
        }}
        
        .top-hours {{
            padding: 30px;
            background: white;
        }}
        
        .top-hours h2 {{
            color: #495057;
            margin-bottom: 20px;
            font-size: 1.8em;
        }}
        
        .hours-container {{
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(100px, 1fr));
            gap: 15px;
            margin-top: 20px;
        }}
        
        .hour-badge {{
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 20px;
            border-radius: 10px;
            text-align: center;
            font-size: 1.5em;
            font-weight: bold;
            box-shadow: 0 4px 15px rgba(102, 126, 234, 0.3);
            transition: transform 0.3s;
        }}
        
        .hour-badge:hover {{
            transform: scale(1.1);
        }}
        
        .daily-analysis {{
            padding: 30px;
            background: #f8f9fa;
        }}
        
        .daily-analysis h2 {{
            color: #495057;
            margin-bottom: 20px;
            font-size: 1.8em;
        }}
        
        .day-section {{
            background: white;
            margin-bottom: 30px;
            border-radius: 10px;
            overflow: hidden;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        }}
        
        .day-header {{
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 20px;
            font-size: 1.3em;
            font-weight: bold;
        }}
        
        .day-content {{
            padding: 20px;
        }}
        
        table {{
            width: 100%;
            border-collapse: collapse;
            margin-top: 10px;
        }}
        
        th {{
            background: #667eea;
            color: white;
            padding: 15px;
            text-align: left;
            font-weight: 600;
        }}
        
        td {{
            padding: 12px 15px;
            border-bottom: 1px solid #e9ecef;
        }}
        
        tr:hover td {{
            background: #f8f9fa;
        }}
        
        .score-bar {{
            height: 8px;
            background: #e9ecef;
            border-radius: 4px;
            overflow: hidden;
            margin-top: 5px;
        }}
        
        .score-fill {{
            height: 100%;
            background: linear-gradient(90deg, #667eea 0%, #764ba2 100%);
            transition: width 0.3s;
        }}
        
        .recommendation {{
            background: #d4edda;
            border-left: 4px solid #28a745;
            padding: 20px;
            margin: 30px;
            border-radius: 5px;
        }}
        
        .recommendation h3 {{
            color: #155724;
            margin-bottom: 10px;
        }}
        
        .recommendation p {{
            color: #155724;
            margin: 5px 0;
        }}
        
        .footer {{
            background: #343a40;
            color: white;
            padding: 20px;
            text-align: center;
        }}
        
        .positive {{
            color: #28a745;
            font-weight: bold;
        }}
        
        .negative {{
            color: #dc3545;
            font-weight: bold;
        }}
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🚀 比特币交易时段分析报告</h1>
            <p>基于币安 {SYMBOL} 最近 {DAYS_TO_ANALYZE} 天的1小时K线数据分析</p>
            <p>生成时间: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}</p>
        </div>
        
        <div class="summary">
            <h2>📊 数据概览</h2>
            <div class="stats-grid">
                <div class="stat-card">
                    <h3>分析天数</h3>
                    <div class="value">{DAYS_TO_ANALYZE}</div>
                </div>
                <div class="stat-card">
                    <h3>K线数据量</h3>
                    <div class="value">{len(df)}</div>
                </div>
                <div class="stat-card">
                    <h3>时间范围</h3>
                    <div class="value">{df['datetime'].min().strftime('%m-%d') if not pd.isna(df['datetime'].min()) else 'N/A'}<br>至<br>{df['datetime'].max().strftime('%m-%d') if not pd.isna(df['datetime'].max()) else 'N/A'}</div>
                </div>
                <div class="stat-card">
                    <h3>评分权重</h3>
                    <div class="value">📈 {VOLUME_WEIGHT*100:.0f}%<br>💰 {PRICE_CHANGE_WEIGHT*100:.0f}%</div>
                </div>
            </div>
        </div>
        
        <div class="top-hours">
            <h2>⭐ 推荐交易时段（UTC+8）</h2>
            <p style="color: #6c757d; margin-bottom: 20px;">
                基于一周数据的综合分析，以下时段交易量和价格波动最为活跃：
            </p>
            <div class="hours-container">
"""
    
    for hour in sorted(overall_patterns['top_trading_hours']):
        html += f'                <div class="hour-badge">{hour:02d}:00</div>\n'
    
    html += """            </div>
        </div>
        
        <div class="recommendation">
            <h3>💡 配置建议</h3>
"""
    
    top_hours = sorted(overall_patterns['top_trading_hours'])
    time_ranges = []
    start = top_hours[0]
    end = top_hours[0]
    
    for i in range(1, len(top_hours)):
        if top_hours[i] == end + 1:
            end = top_hours[i]
        else:
            time_ranges.append(f"{start:02d}:00-{(end+1):02d}:00")
            start = top_hours[i]
            end = top_hours[i]
    time_ranges.append(f"{start:02d}:00-{(end+1):02d}:00")
    
    html += f"""            <p><strong>建议在 schedule-info.json 中配置以下时间段：</strong></p>
            <p style="font-size: 1.2em; margin-top: 10px;">"""
    
    for time_range in time_ranges:
        html += f'<span style="background: #fff; padding: 5px 10px; border-radius: 5px; margin-right: 10px;">{time_range}</span>'
    
    html += """</p>
            <p style="margin-top: 15px; font-size: 0.95em;">
                这些时段内，比特币的交易量和价格波动性最高，适合执行浪头模式交易策略。
            </p>
        </div>
        
        <div class="daily-analysis">
            <h2>📅 每日详细分析</h2>
"""
    
    for date in sorted(daily_results.keys(), reverse=True):
        day_data = daily_results[date]
        day_date = datetime.strptime(date, '%Y-%m-%d').strftime('%Y年%m月%d日')
        weekday = datetime.strptime(date, '%Y-%m-%d').strftime('%A')
        weekday_cn = {'Monday': '周一', 'Tuesday': '周二', 'Wednesday': '周三', 
                      'Thursday': '周四', 'Friday': '周五', 'Saturday': '周六', 'Sunday': '周日'}
        
        html += f"""
            <div class="day-section">
                <div class="day-header">
                    {day_date} ({weekday_cn.get(weekday, weekday)})
                </div>
                <div class="day-content">
                    <table>
                        <thead>
                            <tr>
                                <th>排名</th>
                                <th>时段</th>
                                <th>开盘价</th>
                                <th>收盘价</th>
                                <th>价格变化</th>
                                <th>交易量</th>
                                <th>综合得分</th>
                            </tr>
                        </thead>
                        <tbody>
"""
        
        for idx, hour_data in enumerate(day_data, 1):
            price_change = ((hour_data['close'] - hour_data['open']) / hour_data['open']) * 100
            change_class = 'positive' if price_change >= 0 else 'negative'
            change_symbol = '▲' if price_change >= 0 else '▼'
            
            html += f"""
                            <tr>
                                <td><strong>#{idx}</strong></td>
                                <td><strong>{hour_data['hour']:02d}:00</strong></td>
                                <td>${hour_data['open']:,.2f}</td>
                                <td>${hour_data['close']:,.2f}</td>
                                <td class="{change_class}">{change_symbol} {abs(price_change):.2f}%</td>
                                <td>{hour_data['volume']:,.0f}</td>
                                <td>
                                    {hour_data['weighted_score']:.4f}
                                    <div class="score-bar">
                                        <div class="score-fill" style="width: {hour_data['weighted_score']*100}%"></div>
                                    </div>
                                </td>
                            </tr>
"""
        
        html += """
                        </tbody>
                    </table>
                </div>
            </div>
"""
    
    html += f"""
        </div>
        
        <div class="footer">
            <p>🤖 由 RitMex Bot Pro 交易系统生成</p>
            <p>数据来源: 币安 (Binance) | 分析方法: 加权评分 (交易量 {VOLUME_WEIGHT*100:.0f}% + 价格变化 {PRICE_CHANGE_WEIGHT*100:.0f}%)</p>
        </div>
    </div>
</body>
</html>
"""
    
    return html


def generate_sample_data(days: int = 7) -> pd.DataFrame:
    """
    生成示例数据用于测试（当无法连接到币安API时使用）
    
    Args:
        days: 生成的天数
    
    Returns:
        模拟的DataFrame
    """
    print(f"📊 生成 {days} 天的示例数据用于演示...")
    import random
    import numpy as np
    
    # 模拟数据
    data = []
    base_price = 65000
    base_time = datetime.now() - timedelta(days=days)
    
    for day in range(days):
        for hour in range(24):
            timestamp = base_time + timedelta(days=day, hours=hour)
            
            # 模拟一天中不同时段的活跃度
            # 北京时间8-12点和20-24点（UTC 0-4点和12-16点）更活跃
            hour_utc = hour
            if hour_utc in [0, 1, 2, 3, 4, 12, 13, 14, 15, 16]:
                volume_multiplier = 1.5 + random.uniform(0, 1.5)
                price_volatility = 0.005 + random.uniform(0, 0.01)
            else:
                volume_multiplier = 0.5 + random.uniform(0, 0.8)
                price_volatility = 0.001 + random.uniform(0, 0.003)
            
            base_volume = 1000 + random.uniform(-200, 400)
            volume = base_volume * volume_multiplier
            
            price_change = base_price * price_volatility * random.choice([-1, 1])
            open_price = base_price + random.uniform(-100, 100)
            close_price = open_price + price_change
            high_price = max(open_price, close_price) + random.uniform(0, 50)
            low_price = min(open_price, close_price) - random.uniform(0, 50)
            
            data.append({
                'timestamp': int(timestamp.timestamp() * 1000),
                'open': open_price,
                'high': high_price,
                'low': low_price,
                'close': close_price,
                'volume': volume
            })
    
    df = pd.DataFrame(data)
    df['datetime'] = pd.to_datetime(df['timestamp'], unit='ms')
    df['date'] = df['datetime'].dt.date
    df['hour'] = df['datetime'].dt.hour
    df['price_change'] = abs(df['close'] - df['open'])
    df['price_change_pct'] = (df['price_change'] / df['open']) * 100
    
    print(f"✅ 成功生成 {len(df)} 条示例数据")
    return df


def main():
    """主函数"""
    print("=" * 60)
    print("  比特币交易时段分析工具")
    print("=" * 60)
    print()
    
    try:
        # 1. 获取数据
        try:
            df = fetch_binance_data(DAYS_TO_ANALYZE)
        except Exception as e:
            print(f"\n⚠️  无法连接到币安API: {str(e)[:100]}")
            print("💡 使用示例数据生成演示报告...")
            print("    （如需使用真实数据，请检查网络连接或配置代理）")
            print()
            df = generate_sample_data(DAYS_TO_ANALYZE)
        
        # 验证数据
        if df.empty or len(df) == 0:
            print("\n❌ 未能获取到有效数据，请检查网络连接或稍后重试")
            return
        
        # 2. 计算分数
        print("\n📊 正在计算加权得分...")
        df = calculate_normalized_scores(df)
        
        # 3. 按天分析
        print("📅 正在分析每日数据...")
        daily_results = analyze_by_day(df)
        
        # 4. 整体模式分析
        print("🔍 正在分析整体模式...")
        overall_patterns = analyze_overall_patterns(df)
        
        # 5. 生成报告
        print("\n📝 正在生成HTML报告...")
        html_content = generate_html_report(daily_results, overall_patterns, df)
        
        # 6. 保存报告
        output_file = 'btc_trading_hours_analysis.html'
        with open(output_file, 'w', encoding='utf-8') as f:
            f.write(html_content)
        
        # 7. 保存JSON数据
        json_file = 'btc_trading_hours_analysis.json'
        with open(json_file, 'w', encoding='utf-8') as f:
            json.dump({
                'daily_results': daily_results,
                'overall_patterns': overall_patterns,
                'analysis_config': {
                    'symbol': SYMBOL,
                    'timeframe': TIMEFRAME,
                    'days': DAYS_TO_ANALYZE,
                    'volume_weight': VOLUME_WEIGHT,
                    'price_change_weight': PRICE_CHANGE_WEIGHT,
                    'top_hours_per_day': TOP_HOURS_PER_DAY
                }
            }, f, indent=2, ensure_ascii=False)
        
        print(f"\n✅ 分析完成！")
        print(f"   HTML报告: {output_file}")
        print(f"   JSON数据: {json_file}")
        print()
        print("🎯 推荐交易时段 (UTC+8):")
        for hour in sorted(overall_patterns['top_trading_hours']):
            stats = overall_patterns['top_hours_details'][hour]
            print(f"   {hour:02d}:00 - 平均得分: {stats['avg_score']:.4f}")
        print()
        print("💡 可直接在浏览器中打开HTML文件查看详细报告")
        
    except Exception as e:
        print(f"\n❌ 分析过程出错: {e}")
        import traceback
        traceback.print_exc()


if __name__ == '__main__':
    main()

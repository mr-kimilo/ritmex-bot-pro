#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
交易日志分析脚本
分析 2025-10-08_00-48-23.log 中的所有交易记录
"""

import re
from datetime import datetime

def analyze_trading_log(log_file):
    """分析交易日志文件"""
    
    trades = []
    total_profit = 0.0
    total_loss = 0.0
    total_open_fees = 0.0
    total_close_fees = 0.0
    
    with open(log_file, 'r', encoding='utf-8') as f:
        lines = f.readlines()
    
    i = 0
    while i < len(lines):
        line = lines[i].strip()
        
        # 匹配开仓记录
        open_match = re.search(r'手动开仓: (空头|多头) (\d+) @ \$(\d+\.\d+), 手续费: \$(\d+\.\d+)', line)
        if open_match:
            direction = open_match.group(1)
            quantity = int(open_match.group(2))
            open_price = float(open_match.group(3))
            open_fee = float(open_match.group(4))
            open_time = re.search(r'\[([\d\-:\s]+)\]', line).group(1)
            
            # 查找对应的平仓记录（下一条或下两条）
            close_line = None
            pnl_line = None
            
            if i + 1 < len(lines):
                close_line = lines[i + 1].strip()
            if i + 2 < len(lines):
                pnl_line = lines[i + 2].strip()
            
            if close_line and '手动平仓' in close_line:
                close_match = re.search(r'手动平仓: (空头|多头) (\d+) @ \$(\d+\.\d+), 手续费: \$(\d+\.\d+)', close_line)
                if close_match:
                    close_price = float(close_match.group(3))
                    close_fee = float(close_match.group(4))
                    close_time = re.search(r'\[([\d\-:\s]+)\]', close_line).group(1)
                    
                    # 查找盈亏记录
                    pnl = 0.0
                    pnl_type = None
                    if pnl_line and ('平仓盈利' in pnl_line or '平仓亏损' in pnl_line):
                        pnl_match = re.search(r'平仓(盈利|亏损): \$(\d+\.\d+)', pnl_line)
                        if pnl_match:
                            pnl_type = pnl_match.group(1)
                            pnl = float(pnl_match.group(2))
                            if pnl_type == '盈利':
                                total_profit += pnl
                            else:
                                total_loss += pnl
                    
                    total_open_fees += open_fee
                    total_close_fees += close_fee
                    
                    trade = {
                        'open_time': open_time,
                        'close_time': close_time,
                        'direction': direction,
                        'quantity': quantity,
                        'open_price': open_price,
                        'close_price': close_price,
                        'open_fee': open_fee,
                        'close_fee': close_fee,
                        'pnl': pnl if pnl_type == '盈利' else -pnl,
                        'pnl_type': pnl_type
                    }
                    trades.append(trade)
        
        i += 1
    
    # 计算统计数据
    total_trades = len(trades)
    winning_trades = sum(1 for t in trades if t['pnl'] > 0)
    losing_trades = sum(1 for t in trades if t['pnl'] < 0)
    win_rate = (winning_trades / total_trades * 100) if total_trades > 0 else 0
    
    total_fees = total_open_fees + total_close_fees
    gross_pnl = total_profit - total_loss
    net_pnl = gross_pnl - total_fees
    
    # 打印报告
    print("=" * 80)
    print("📊 交易日志分析报告")
    print("=" * 80)
    print(f"📅 日志文件: {log_file}")
    print(f"⏰ 分析时间: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    print()
    
    print("📈 交易统计")
    print("-" * 80)
    print(f"总交易次数: {total_trades} 笔")
    print(f"盈利交易: {winning_trades} 笔 ({win_rate:.2f}%)")
    print(f"亏损交易: {losing_trades} 笔 ({100-win_rate:.2f}%)")
    print()
    
    print("💰 盈亏统计")
    print("-" * 80)
    print(f"总盈利: ${total_profit:.4f} USDT")
    print(f"总亏损: ${total_loss:.4f} USDT")
    print(f"毛盈亏: ${gross_pnl:.4f} USDT")
    print()
    
    print("💸 手续费统计")
    print("-" * 80)
    print(f"开仓手续费: ${total_open_fees:.4f} USDT")
    print(f"平仓手续费: ${total_close_fees:.4f} USDT")
    print(f"总手续费: ${total_fees:.4f} USDT")
    print()
    
    print("🎯 最终结果")
    print("=" * 80)
    print(f"净盈亏 (扣除手续费): ${net_pnl:.4f} USDT")
    if net_pnl > 0:
        print(f"✅ 盈利 ${net_pnl:.4f} USDT")
    else:
        print(f"❌ 亏损 ${abs(net_pnl):.4f} USDT")
    print("=" * 80)
    print()
    
    # 打印详细交易记录
    print("📋 详细交易记录")
    print("-" * 80)
    print(f"{'序号':<4} {'时间':<11} {'方向':<4} {'数量':<4} {'开仓价':<8} {'平仓价':<8} {'手续费':<10} {'盈亏':<10}")
    print("-" * 80)
    
    for idx, trade in enumerate(trades, 1):
        total_fee = trade['open_fee'] + trade['close_fee']
        pnl_str = f"${trade['pnl']:.4f}"
        if trade['pnl'] > 0:
            pnl_str = f"+{pnl_str}"
        
        print(f"{idx:<4} {trade['open_time'][11:16]:<11} {trade['direction']:<4} "
              f"{trade['quantity']:<4} ${trade['open_price']:<7.4f} ${trade['close_price']:<7.4f} "
              f"${total_fee:<9.6f} {pnl_str:<10}")
    
    print("=" * 80)
    
    return {
        'total_trades': total_trades,
        'winning_trades': winning_trades,
        'losing_trades': losing_trades,
        'win_rate': win_rate,
        'total_profit': total_profit,
        'total_loss': total_loss,
        'gross_pnl': gross_pnl,
        'total_fees': total_fees,
        'net_pnl': net_pnl
    }

if __name__ == '__main__':
    log_file = 'log/2025-10-08_00-48-23.log'
    results = analyze_trading_log(log_file)

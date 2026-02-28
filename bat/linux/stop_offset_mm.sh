#!/bin/bash

# 停止 Offset Market-Maker 实例
# 查找进程名包含 trading-robot 或 offset_mm_a 的进程并杀掉

PID=$(ps aux | grep '[t]rading-robot\|[o]ffset_mm_a' | awk '{print $2}' | head -n 1)

if [ -n "$PID" ]; then
    echo "Found OFFSET_MM_A process with PID $PID - terminating..."
    kill -9 "$PID"
    sleep 1
    echo "Stopped."
else
    echo "No OFFSET_MM_A process found."
fi
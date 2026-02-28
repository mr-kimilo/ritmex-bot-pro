#!/bin/bash

# Watcher for Offset MM (script c)
# 每4小时检查一次 OFFSET_MM_A 进程，如果存在则杀掉并重启，否则直接启动

echo "Starting Offset MM Watcher..."
echo "This window will monitor and restart the trading bot every 4 hours."
echo

get_pid() {
    # 查找进程名包含 trading-robot 的进程PID
    PID=$(ps aux | grep '[t]rading-robot' | awk '{print $2}' | head -n 1)
}

start_process() {
    echo "Attempting to start OFFSET_MM_A..."
    bash "$(dirname "$0")/start_offset_mm.sh"

    # 最多尝试12次，每次间隔5秒
    for i in {1..12}; do
        echo "Checking process status [Attempt $i of 12]..."
        sleep 5
        get_pid
        if [ -n "$PID" ]; then
            echo "Process started successfully with PID $PID"
            return
        fi
    done

    echo "No process found after 12 attempts"
}

main_loop() {
    while true; do
        get_pid
        if [ -n "$PID" ]; then
            echo "Found OFFSET_MM_A with PID [$PID]"
            kill -9 "$PID"
            sleep 10

            # 检查是否杀死
            get_pid
            if [ -n "$PID" ]; then
                echo "Process stop failed, retrying..."
                bash "$(dirname "$0")/stop_offset_mm.sh"
                sleep 10
                get_pid
            fi

            # 如果没找到进程则重启
            if [ -z "$PID" ]; then
                echo "Starting new instance"
                start_process
            fi
        else
            echo "No OFFSET_MM_A found"
            start_process
        fi

        echo "Waiting 4 hours until next check"
        sleep 14400
    done
}

main_loop
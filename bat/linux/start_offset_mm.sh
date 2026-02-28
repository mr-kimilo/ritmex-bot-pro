#!/bin/bash
# filepath: d:/coin/ritmex-bot-pro/bat/linux/start_offset_mm.sh

cd "$(dirname "$0")/../"
echo "Starting Offset Market-Maker..."
nohup npm run start > logs/offset_mm_a.log 2>&1 &
echo "Started (background process: npm run start)"
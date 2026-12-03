#!/usr/bin/env bash
set -e
echo "=================================================="
echo "  圣诞奇境 · macOS / Linux 局域网启动脚本"
echo "=================================================="
if [ ! -d "node_modules" ]; then
  npm install
fi
echo "提示：如局域网设备仍无法访问，请在系统防火墙放行 TCP 5173 端口，并确保路由器未开启 AP 隔离。"
npm run dev

#!/usr/bin/env bash
set -e
echo "=================================================="
echo "  Christmas Wonderland · macOS / Linux LAN Launcher"
echo "=================================================="
if [ ! -d "node_modules" ]; then
  npm install
fi
echo "Tip: If LAN devices cannot connect, allow TCP port 5173 in your firewall and disable AP isolation."
npm run dev

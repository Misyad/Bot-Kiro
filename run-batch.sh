#!/bin/bash
# Kiro Bulk Add Bot Runner

if [ ! -f akun.txt ]; then
  echo "❌ Error: akun.txt not found"
  echo "Create akun.txt with format: email|password (one per line)"
  exit 1
fi

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
LOG_FILE="/tmp/kiro-batch-${TIMESTAMP}.log"

echo "🚀 Starting Kiro Bulk Add Bot..."
echo "📋 Log file: $LOG_FILE"
echo ""

xvfb-run --auto-servernum --server-args="-screen 0 1920x1080x24" node bot.js 2>&1 | tee "$LOG_FILE"

echo ""
echo "✅ Batch completed!"
echo "📊 Check log: $LOG_FILE"
echo "🔍 Verify dashboard: https://router.projecthasan.com/dashboard/providers/kiro"

#!/bin/bash
# Parallel Kiro Bulk Add (5 instances)

if [ ! -f akun-all.txt ]; then
  echo "❌ Error: akun-all.txt not found (should contain 100 accounts)"
  exit 1
fi

TIMESTAMP=$(date +%Y%m%d_%H%M%S)

# Split akun-all.txt into 5 batches (20 accounts each)
split -l 20 --numeric-suffixes=1 akun-all.txt akun-batch-

echo "🚀 Starting 5 parallel bot instances..."
echo "📅 Started: $(date)"
echo ""

# Run 5 instances with different Xvfb displays
for i in {1..5}; do
  BATCH_FILE="akun-batch-0$i"
  if [ -f "$BATCH_FILE" ]; then
    cp "$BATCH_FILE" "akun-instance-$i.txt"
    LOG_FILE="/tmp/kiro-parallel-${TIMESTAMP}-instance-$i.log"
    
    echo "🤖 Instance $i: Processing $BATCH_FILE (20 accounts) -> $LOG_FILE"
    
    # Run in background with unique Xvfb display
    (
      export DISPLAY=:$(( 99 + $i ))
      Xvfb $DISPLAY -screen 0 1920x1080x24 > /dev/null 2>&1 &
      XVFB_PID=$!
      
      # Modify bot to use instance-specific akun.txt
      sed "s/akun\.txt/akun-instance-$i.txt/" bot.js > bot-instance-$i.js
      
      node bot-instance-$i.js > "$LOG_FILE" 2>&1
      
      kill $XVFB_PID 2>/dev/null
      rm -f bot-instance-$i.js akun-instance-$i.txt
    ) &
    
  fi
done

echo ""
echo "⏳ All 5 instances running in parallel..."
echo "📊 Estimated completion: 60-90 minutes"
echo "📋 Monitor logs: tail -f /tmp/kiro-parallel-${TIMESTAMP}-instance-*.log"
echo ""

# Wait for all background jobs
wait

echo ""
echo "✅ All instances completed!"
echo "📅 Finished: $(date)"
echo ""
echo "📊 Summary:"
for i in {1..5}; do
  LOG_FILE="/tmp/kiro-parallel-${TIMESTAMP}-instance-$i.log"
  if [ -f "$LOG_FILE" ]; then
    echo "Instance $i: $(grep -A 2 'FINAL SUMMARY' "$LOG_FILE" | grep Success | cut -d: -f2)"
  fi
done

echo ""
echo "🔍 Verify dashboard: https://router.projecthasan.com/dashboard/providers/kiro"

# Cleanup
rm -f akun-batch-*

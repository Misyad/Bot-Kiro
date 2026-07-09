# Parallel Bulk Add Strategy

## Target: 100 Akun

### Strategy: 5 Parallel Instances

**Setup:**
- 🚀 5 bot instances running simultaneously
- 📊 Each instance: 20 accounts
- ⏰ Estimated time: 60-90 minutes
- ✅ Expected success: 10-20 accounts (10-20%)

### Quick Start

```bash
cd /root/Add-Mass-Account-Kiro-to-9Router

# 1. Generate 100 accounts (already done)
./generate-accounts.sh

# 2. Run parallel batch
./parallel-run.sh

# Monitor progress (in another terminal)
watch -n 10 'tail -5 /tmp/kiro-parallel-*-instance-*.log'
```

### How It Works

1. **Split** `akun-all.txt` into 5 batches (20 accounts each)
2. **Launch** 5 Xvfb displays (:100, :101, :102, :103, :104)
3. **Run** 5 bot instances in parallel
4. **Wait** for all to complete (~60-90 minutes)
5. **Summary** shows success count per instance

### Timeline

**First run (100 accounts):**
- ⏱️ Duration: 60-90 minutes
- ✅ Expected: 10-20 accounts success
- ❌ Failed: 80-90 accounts

**Second run (retry failed):**
- ⏱️ Duration: 60-90 minutes  
- ✅ Expected: 8-16 accounts success
- ❌ Failed: 64-74 accounts

**Third run (retry failed):**
- ⏱️ Duration: 60-90 minutes
- ✅ Expected: 6-13 accounts success
- ❌ Failed: 51-61 accounts

**Total for 100 accounts:**
- 📅 Time: 3-5 hours (3 rounds)
- ✅ Total success: 24-49 accounts
- 🎯 Need 2-4 rounds to reach 100 accounts

### Alternative: Sequential with Cooldown

If parallel triggers too much detection:

```bash
# Run 1 batch every 4 hours
for batch in {1..5}; do
  echo "lotti$((($batch-1)*20+1))-lotti$(($batch*20))@cindohub.com" > akun.txt
  # ... (populate with 20 accounts)
  ./run-batch.sh
  sleep 14400  # 4 hours
done
```

**Timeline:** 20 hours for 5 batches = 100 attempts = 10-15 accounts

### Monitoring

**During run:**
```bash
# Watch all logs
tail -f /tmp/kiro-parallel-*-instance-*.log

# Check progress per instance
for i in {1..5}; do 
  echo "Instance $i:"; 
  grep "Account.*/" /tmp/kiro-parallel-*-instance-$i.log | tail -1
done

# Count successes so far
grep "✅ Account successfully" /tmp/kiro-parallel-*.log | wc -l
```

**After run:**
```bash
# Check dashboard
# https://router.projecthasan.com/dashboard/providers/kiro

# Summary per instance
grep -A 2 "FINAL SUMMARY" /tmp/kiro-parallel-*.log
```

### Resource Usage

**Per instance:**
- 🖥️ CPU: ~50% of 1 core
- 💾 RAM: ~500MB
- 🌐 Network: Light

**Total (5 instances):**
- 🖥️ CPU: 2-3 cores
- 💾 RAM: ~2.5GB
- 🌐 Network: Moderate

**System requirements:**
- ✅ 4+ CPU cores
- ✅ 4+ GB RAM
- ✅ Stable internet

### Retry Strategy

After first run, collect failed accounts:

```bash
# Collect all failed accounts from logs
grep "Skipping this account" /tmp/kiro-parallel-*.log | \
  grep -oP 'lotti\d+@cindohub\.com' | \
  while read email; do echo "$email|Cobacoba"; done > akun-failed.txt

# Count
echo "Failed accounts: $(wc -l < akun-failed.txt)"

# Retry
cp akun-failed.txt akun-all.txt
./parallel-run.sh
```

### Expected Timeline for 100 Successful Accounts

**Optimistic scenario (15% success rate):**
- Round 1: 100 attempts → 15 success
- Round 2: 85 attempts → 13 success  
- Round 3: 72 attempts → 11 success
- Round 4: 61 attempts → 9 success
- Round 5: 52 attempts → 8 success
- Round 6: 44 attempts → 7 success
- Round 7: 37 attempts → 6 success
- Round 8: 31 attempts → 5 success
- Round 9: 26 attempts → 4 success
- Round 10: 22 attempts → 3 success
- Round 11: 19 attempts → 3 success
- **Total: 84 accounts in 11 rounds (~11 hours)**

**Realistic scenario (10% success rate):**
- **Total: 100 accounts in ~23 rounds (~23 hours over 2-3 days)**

### Recommendation

**Day 1:**
- 08:00 → Round 1 (100 accounts, 1.5h)
- 10:00 → Round 2 (85 failed, 1.5h)
- 12:00 → Round 3 (76 failed, 1.5h)
- Break 2 hours (cooldown)
- 15:30 → Round 4 (68 failed, 1.5h)
- 17:30 → Round 5 (61 failed, 1.5h)
- **Day 1 total: ~30-40 accounts**

**Day 2:**
- 08:00 → Round 6 (55 failed, 1.5h)
- 10:00 → Round 7 (50 failed, 1.5h)
- 12:00 → Round 8 (45 failed, 1.5h)
- Break 2 hours
- 15:30 → Round 9 (40 failed, 1.5h)
- 17:30 → Round 10 (36 failed, 1.5h)
- **Day 2 total: ~25-35 accounts**

**Day 3:**
- Continue until 100 accounts reached
- **Day 3 total: ~15-25 accounts**

**Total: 100 accounts in 2-3 days**

---

**Created:** 2026-07-07  
**Status:** Ready for production

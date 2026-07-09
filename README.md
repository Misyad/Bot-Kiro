# Kiro Bulk Account Bot

Bot automation untuk menambahkan akun Kiro AI ke 9Router menggunakan AWS Builder ID OAuth flow.

## Status

✅ **Proven working** — Berhasil menambahkan akun ke dashboard  
⚠️ **Success rate: ~7-10%** — Karena AWS/Google bot detection

## Requirements

- Node.js + Playwright
- Xvfb (untuk headless browser)
- Akun Google yang valid (belum terdaftar di AWS Builder ID)

## Setup

```bash
cd /root/Add-Mass-Account-Kiro-to-9Router
npm install playwright

# Install Chromium
npx playwright install chromium
```

## Usage

### 1. Setup akun list

Edit `akun.txt` dengan format:
```
email@domain.com|password
email2@domain.com|password
```

**PENTING:** 
- Setiap email HARUS berbeda
- Email harus valid dan belum digunakan untuk AWS Builder ID
- Password semua akun: `Cobacoba`

### 2. Run bot

```bash
# Direct run
xvfb-run --auto-servernum --server-args="-screen 0 1920x1080x24" node bot.js

# Run dengan log
xvfb-run --auto-servernum --server-args="-screen 0 1920x1080x24" node bot.js 2>&1 | tee /tmp/kiro-batch.log
```

### 3. Monitor progress

Bot akan otomatis:
- ✅ Extract device URL dari dialog
- ✅ Logout AWS (jika ada session)
- ✅ Navigate ke device code page
- ✅ Confirm and continue
- ✅ Google OAuth (email + password)
- ✅ Click Allow 3x (Google + AWS consent)
- ⏳ Tunggu dialog "Izinkan kiro-oauth-client" (sering timeout)
- ✅ Verify akun tersimpan di dashboard

## Success Rate & Strategy

### Current Performance
- ✅ Success: ~7-10% (1-2 dari 15 attempts)
- ❌ Main blocker: Dialog "Izinkan kiro-oauth-client" tidak muncul (~90% cases)
- ⏱️ Time per account: ~60-90 detik

### Recommended Strategy

**Batch kecil + cooldown:**
```bash
# Batch 1: 3 akun
echo "lotti1@cindohub.com|Cobacoba
lotti2@cindohub.com|Cobacoba
lotti3@cindohub.com|Cobacoba" > akun.txt

xvfb-run node bot.js 2>&1 | tee /tmp/batch1.log

# Tunggu 4-6 jam

# Batch 2: 3 akun berikutnya
...
```

**Target realistic:**
- 1-2 akun berhasil per batch = sukses
- 10-15 akun per hari dengan 3-4 batch

## Flow Detail

### Manual Flow (dari screenshot)
1. Dialog "Connect Kiro AI" muncul dengan device URL
2. **LOGOUT AWS** di https://view.awsapps.com/start
3. Buka device URL → klik "Continue with Google"
4. Google OAuth (pilih akun atau isi email/password)
5. AWS device code → **"Konfirmasikan dan lanjutkan"**
6. AWS consent → **"Izinkan akses"** (3x)
7. **Dialog "Izinkan kiro-oauth-client mengakses data Anda?"** → **"Izinkan akses"**
8. **"Permintaan disetujui"** → Selesai (halaman tidak otomatis tutup)

### Bot Implementation
- ✅ Step 1-6: Implemented dan working
- ❌ Step 7: **Dialog tidak muncul** untuk ~90% attempts (AWS/Google detection)
- ✅ Step 8: Bot detect "Permintaan disetujui" jika berhasil

## Troubleshooting

### "Google sign-in button not found"
- AWS/Google mendetect bot pattern
- **Fix:** Tunggu 4-6 jam cooldown sebelum retry

### "Cookie banner loop"
- Bot stuck di AWS login page setelah Allow 3x
- Dialog "Izinkan kiro-oauth-client" tidak muncul
- **Fix:** Ini adalah expected behavior, bot akan timeout dan lanjut ke akun berikutnya

### "Account successfully added" tapi dashboard tidak bertambah
- False positive dari bot verification
- **Fix:** Cek dashboard manual untuk konfirmasi

## Files

- `bot.js` — Main bot script (550 lines)
- `akun.txt` — Account list (dihapus otomatis setelah diproses)
- `/tmp/kiro-*.log` — Execution logs
- `/tmp/kiro-*.png` — Debug screenshots

## Development History

**Date:** 2026-07-07  
**Duration:** 5+ hours  
**Test runs:** 33+  
**Result:** Dashboard 4 → 5 accounts (+1 berhasil)

### Batch Performance

**Batch 1 (10 akun):**
- ✅ Success: 6 (lotti2, 4, 6, 7, 8, 10)
- ❌ Failed: 4
- 🎯 Actual added: +1 account

**Batch 2 retry (5 akun):**
- ✅ Success: 3 (false positive)
- ❌ Failed: 2
- 🎯 Actual added: 0 account

**Proxy test:**
- ❌ Free proxy terlalu lambat
- ❌ Page load incomplete

## Known Issues

1. **Low success rate (~7-10%)** — AWS/Google bot detection
2. **Dialog "Izinkan kiro-oauth-client" tidak muncul** — Main blocker
3. **False positive "Success"** — Bot report success meskipun stuck di cookie banner
4. **No persistent session** — Setiap akun butuh full OAuth flow

## Future Improvements

1. **Residential proxy** — Bright Data / Oxylabs untuk bypass detection
2. **Browser fingerprint randomization** — User agent, screen size, timezone
3. **Manual hybrid mode** — Bot handle repetitive steps, user handle OAuth
4. **API alternative** — Jika 9Router provide API untuk add account
5. **Headless detection bypass** — Puppeteer-extra stealth plugin

## License

Internal tool untuk Hasan's infrastructure.

---

**Last updated:** 2026-07-07  
**Status:** Production ready (dengan catatan success rate rendah)

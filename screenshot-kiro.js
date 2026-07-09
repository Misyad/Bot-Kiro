const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/root/.cache/ms-playwright/chromium-1228/chrome-linux64/chrome',
    headless: 'new',
    defaultViewport: { width: 1920, height: 1080 },
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu']
  });

  const page = await browser.newPage();
  console.log('Navigating...');
  await page.goto('https://router.projecthasan.com/dashboard/providers/kiro', { waitUntil: 'domcontentloaded', timeout: 15000 });
  
  await page.waitForTimeout(3000);
  
  console.log('Taking screenshot...');
  await page.screenshot({ path: '/root/kiro-page.png', fullPage: true });
  
  console.log('Screenshot saved to /root/kiro-page.png');
  await browser.close();
  process.exit(0);
})();

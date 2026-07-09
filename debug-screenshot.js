const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  await page.goto('https://router.projecthasan.com/dashboard/providers/kiro', { 
    waitUntil: 'networkidle', 
    timeout: 30000 
  });
  
  await page.waitForTimeout(3000);
  await page.screenshot({ path: '/tmp/kiro-debug-page.png', fullPage: true });
  
  // Check all buttons
  const buttons = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('button')).map(btn => ({
      text: btn.textContent.trim(),
      visible: btn.offsetParent !== null
    }));
  });
  
  console.log('Buttons found:', JSON.stringify(buttons, null, 2));
  
  await browser.close();
})();

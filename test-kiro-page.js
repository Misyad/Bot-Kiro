const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/root/.cache/ms-playwright/chromium-1228/chrome-linux64/chrome',
    headless: 'new',
    defaultViewport: { width: 1920, height: 1080 },
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu']
  });

  const page = await browser.newPage();
  await page.goto('https://router.projecthasan.com/dashboard/providers/kiro', { waitUntil: 'networkidle2', timeout: 30000 });
  
  const pageInfo = await page.evaluate(() => {
    const buttons = [];
    document.querySelectorAll('button').forEach(btn => {
      buttons.push({
        text: btn.textContent.trim(),
        id: btn.id,
        class: btn.className,
        disabled: btn.disabled
      });
    });
    
    const links = [];
    document.querySelectorAll('a').forEach(a => {
      const text = a.textContent.trim();
      if (text.toLowerCase().includes('add') || text.toLowerCase().includes('oauth') || text.toLowerCase().includes('connect')) {
        links.push({
          text: text,
          href: a.href,
          class: a.className
        });
      }
    });
    
    return {
      title: document.title,
      url: window.location.href,
      buttons: buttons,
      links: links,
      html: document.body.innerHTML.substring(0, 2000)
    };
  });
  
  console.log(JSON.stringify(pageInfo, null, 2));
  await browser.close();
})();

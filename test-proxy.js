const { chromium } = require('playwright');

async function testProxy() {
  // Test beberapa free proxy
  const proxies = [
    { server: 'http://47.88.62.42:80' },
    { server: 'http://103.127.1.130:80' },
    { server: 'http://138.68.60.8:8080' }
  ];
  
  for (const proxy of proxies) {
    console.log('\n🔍 Testing proxy:', proxy.server);
    try {
      const browser = await chromium.launch({ 
        headless: true,
        proxy: proxy
      });
      const context = await browser.newContext();
      const page = await context.newPage();
      
      // Test IP
      await page.goto('https://api.ipify.org?format=json', { timeout: 10000 });
      const ip = await page.textContent('body');
      console.log('✅ Proxy working! IP:', ip);
      
      await browser.close();
      return proxy; // Return first working proxy
    } catch (err) {
      console.log('❌ Proxy failed:', err.message);
    }
  }
  
  console.log('\n❌ No working free proxy found');
  return null;
}

testProxy().then(proxy => {
  if (proxy) {
    console.log('\n✅ Use this proxy in bot.js:', JSON.stringify(proxy, null, 2));
  }
});

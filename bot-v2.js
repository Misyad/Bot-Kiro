const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');

const TARGET_URL = 'https://router.projecthasan.com';
const AKUN_FILE = path.join(__dirname, 'akun.txt');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function readAccounts() {
  const content = fs.readFileSync(AKUN_FILE, 'utf-8').trim();
  if (!content) return [];
  return content.split('\n').map((line) => {
    const [email, password] = line.trim().split('|');
    return { email, password, raw: line.trim() };
  }).filter((a) => a.email && a.password);
}

function removeAccount(rawLine) {
  const content = fs.readFileSync(AKUN_FILE, 'utf-8');
  const lines = content.split('\n').filter((l) => l.trim() !== rawLine);
  fs.writeFileSync(AKUN_FILE, lines.join('\n'));
}

async function processAccount(email, password, index, total) {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`Account ${index}/${total}: ${email}`);
  console.log('='.repeat(60));
  
  const browser = await puppeteer.launch({
    executablePath: '/root/.cache/ms-playwright/chromium-1228/chrome-linux64/chrome',
    headless: 'new',
    defaultViewport: { width: 1920, height: 1080 },
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu'
    ]
  });
  
  try {
    const page = await browser.newPage();
    await sleep(2000); // Wait for page to be ready
    
    // STEP 1: Navigate to Kiro provider page
    console.log('\n[1/6] Navigating to 9Router Kiro page...');
    await page.goto(TARGET_URL + '/dashboard/providers/kiro', { 
      waitUntil: 'domcontentloaded',  // Changed from networkidle2
      timeout: 60000 
    });
    
    // Wait for page to actually render (Next.js client-side)
    console.log('Waiting for page content to load...');
    await sleep(5000);
    
    // Wait for specific element that indicates page is ready
    try {
      await page.waitForSelector('button, h1, [class*="provider"]', { timeout: 10000 });
      console.log('✓ Page loaded');
    } catch (e) {
      console.log('⚠ Page elements not found, continuing anyway...');
    }
    
    // STEP 2: Click Add button
    console.log('\n[2/6] Clicking Add button...');
    const addClicked = await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      for (const btn of buttons) {
        const text = btn.textContent.toLowerCase();
        if (text.includes('add') && !text.includes('create key') && !text.includes('test')) {
          btn.click();
          return true;
        }
      }
      return false;
    });
    
    if (!addClicked) {
      throw new Error('Add button not found');
    }
    
    await sleep(2000);
    console.log('✓ Add button clicked');
    
    // STEP 3: Wait for "Connect Kiro" modal and click "AWS Builder ID"
    console.log('\n[3/6] Looking for "Connect Kiro" modal...');
    await sleep(2000);
    
    const awsBuilderClicked = await page.evaluate(() => {
      // Look for modal with "Connect Kiro" or "AWS Builder ID"
      const elements = Array.from(document.querySelectorAll('*'));
      for (const el of elements) {
        const text = el.textContent;
        if (text.includes('AWS Builder ID') && text.includes('Recommended for most users')) {
          // Find the clickable parent (button or div with click handler)
          let clickable = el;
          while (clickable && clickable.parentElement) {
            if (clickable.tagName === 'BUTTON' || 
                clickable.onclick || 
                clickable.getAttribute('role') === 'button') {
              clickable.click();
              return true;
            }
            clickable = clickable.parentElement;
          }
          // If no explicit button, try clicking the element itself
          el.click();
          return true;
        }
      }
      return false;
    });
    
    if (!awsBuilderClicked) {
      throw new Error('AWS Builder ID option not found in modal');
    }
    
    await sleep(3000);
    console.log('✓ AWS Builder ID selected');
    
    // STEP 4: Extract device authorization URL and code
    console.log('\n[4/6] Extracting authorization URL and code...');
    
    const authInfo = await page.evaluate(() => {
      const text = document.body.innerText;
      
      // Find URL (starts with https://view.awsapps.com/start/)
      const urlMatch = text.match(/(https:\/\/view\.awsapps\.com\/start\/[^\s]+)/);
      
      // Find code (usually 4-4 format like LPDZ-JTDK)
      const codeMatch = text.match(/([A-Z0-9]{4}-[A-Z0-9]{4})/);
      
      return {
        url: urlMatch ? urlMatch[1] : null,
        code: codeMatch ? codeMatch[1] : null
      };
    });
    
    if (!authInfo.url) {
      throw new Error('Authorization URL not found');
    }
    
    console.log('✓ Authorization URL:', authInfo.url);
    console.log('✓ Verification Code:', authInfo.code || 'N/A');
    
    // STEP 5: Open authorization URL and login
    console.log('\n[5/6] Opening authorization URL and logging in...');
    
    const authPage = await browser.newPage();
    await authPage.goto(authInfo.url, { waitUntil: 'networkidle2', timeout: 30000 });
    await sleep(2000);
    
    // Check if already logged in or need to login
    const currentUrl = authPage.url();
    console.log('Auth page URL:', currentUrl);
    
    if (currentUrl.includes('profile.aws.amazon.com')) {
      console.log('✓ Already logged in to AWS Builder ID');
    } else {
      // Need to login
      console.log('Logging in with email:', email);
      
      // Fill email
      const emailSelector = 'input[type="email"], input[name="email"], input[placeholder*="email" i]';
      await authPage.waitForSelector(emailSelector, { timeout: 10000 });
      await authPage.type(emailSelector, email, { delay: 100 });
      await sleep(1000);
      
      // Click next/continue
      const nextClicked = await authPage.evaluate(() => {
        const buttons = Array.from(document.querySelectorAll('button, input[type="submit"]'));
        for (const btn of buttons) {
          const text = (btn.textContent || btn.value || '').toLowerCase();
          if (text.includes('next') || text.includes('continue') || text.includes('submit')) {
            btn.click();
            return true;
          }
        }
        return false;
      });
      
      if (nextClicked) {
        await sleep(3000);
        console.log('✓ Clicked Next');
      }
      
      // Fill password
      const passwordSelector = 'input[type="password"], input[name="password"]';
      try {
        await authPage.waitForSelector(passwordSelector, { timeout: 10000 });
        await authPage.type(passwordSelector, password, { delay: 100 });
        await sleep(1000);
        console.log('✓ Password entered');
        
        // Click sign in
        const signInClicked = await authPage.evaluate(() => {
          const buttons = Array.from(document.querySelectorAll('button, input[type="submit"]'));
          for (const btn of buttons) {
            const text = (btn.textContent || btn.value || '').toLowerCase();
            if (text.includes('sign in') || text.includes('login') || text.includes('submit')) {
              btn.click();
              return true;
            }
          }
          return false;
        });
        
        if (signInClicked) {
          await sleep(5000);
          console.log('✓ Signed in');
        }
      } catch (e) {
        console.log('⚠ Password field not found, might be already logged in');
      }
    }
    
    // STEP 6: Wait for authorization to complete
    console.log('\n[6/6] Waiting for authorization to complete...');
    console.log('Monitoring 9Router page for success...');
    
    // Go back to main page and wait for "Waiting for authorization" to disappear
    await page.bringToFront();
    
    let authorized = false;
    for (let i = 0; i < 30; i++) {
      await sleep(2000);
      
      const status = await page.evaluate(() => {
        const text = document.body.innerText;
        if (text.includes('Waiting for authorization')) {
          return 'waiting';
        }
        if (text.includes('connected') || text.includes('success') || text.includes('active')) {
          return 'success';
        }
        return 'unknown';
      });
      
      if (status === 'success') {
        authorized = true;
        break;
      }
      
      if (status !== 'waiting') {
        console.log(`Status check ${i + 1}/30: ${status}`);
      }
    }
    
    if (authorized) {
      console.log('\n✅ SUCCESS! Account connected');
      removeAccount(email + '|' + password);
      console.log('✓ Removed from akun.txt');
      return true;
    } else {
      console.log('\n⚠ Timeout waiting for authorization');
      console.log('The account might still be connecting, check manually');
      return false;
    }
    
  } catch (error) {
    console.error('\n❌ ERROR:', error.message);
    return false;
  } finally {
    await browser.close();
    console.log('\n✓ Browser closed');
  }
}

(async () => {
  console.log('\n' + '='.repeat(60));
  console.log('  Kiro Bulk Add Bot for 9Router (v2 - Device Flow)');
  console.log('='.repeat(60));
  console.log('Target:', TARGET_URL);
  console.log('');
  
  if (!fs.existsSync(AKUN_FILE)) {
    console.error('❌ Error: akun.txt not found!');
    process.exit(1);
  }
  
  const accounts = readAccounts();
  console.log('Total accounts:', accounts.length);
  
  if (accounts.length === 0) {
    console.log('No accounts to process.');
    process.exit(0);
  }
  
  let successCount = 0;
  let failCount = 0;
  
  for (let i = 0; i < accounts.length; i++) {
    const { email, password } = accounts[i];
    
    const success = await processAccount(email, password, i + 1, accounts.length);
    
    if (success) {
      successCount++;
    } else {
      failCount++;
    }
    
    if (i < accounts.length - 1) {
      console.log('\n⏳ Waiting 5 seconds before next account...\n');
      await sleep(5000);
    }
  }
  
  console.log('\n' + '='.repeat(60));
  console.log('  FINAL SUMMARY');
  console.log('='.repeat(60));
  console.log('✅ Success:', successCount);
  console.log('❌ Failed:', failCount);
  console.log('📊 Total:', accounts.length);
  console.log('');
  
})();

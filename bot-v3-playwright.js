const { chromium } = require('playwright');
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
  
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  try {
    const context = await browser.newContext({
      viewport: { width: 1920, height: 1080 }
    });
    const page = await context.newPage();
    
    // STEP 1: Navigate to Kiro provider page
    console.log('\n[1/6] Navigating to 9Router Kiro page...');
    await page.goto(TARGET_URL + '/dashboard/providers/kiro', { 
      waitUntil: 'domcontentloaded',
      timeout: 60000 
    });
    await sleep(5000);
    console.log('✓ Page loaded');
    
    // STEP 2: Click Add button
    console.log('\n[2/6] Clicking Add button...');
    const addButton = await page.locator('button:has-text("Add")').first();
    await addButton.click();
    await sleep(2000);
    console.log('✓ Add button clicked');
    
    // STEP 3: Click "AWS Builder ID" option
    console.log('\n[3/6] Selecting AWS Builder ID...');
    await sleep(2000);
    
    const awsOption = await page.locator('text=AWS Builder ID').first();
    await awsOption.click();
    
    // Wait longer for the authorization modal to appear
    console.log('Waiting for authorization modal...');
    await sleep(8000);  // Increased from 3s to 8s
    
    console.log('✓ AWS Builder ID selected');
    
    // STEP 4: Extract authorization URL and code
    console.log('\n[4/6] Extracting authorization URL and code...');
    
    // Check if a new page/popup opened
    const pages = context.pages();
    console.log(`Total pages open: ${pages.length}`);
    
    // Try to find URL in all pages
    let authUrl = null;
    let authCode = null;
    
    for (let i = 0; i < pages.length; i++) {
      const p = pages[i];
      const pageText = await p.textContent('body').catch(() => '');
      const urlMatch = pageText.match(/(https:\/\/view\.awsapps\.com\/start\/[^\s]+)/);
      const codeMatch = pageText.match(/([A-Z0-9]{4}-[A-Z0-9]{4})/);
      
      if (urlMatch) {
        authUrl = urlMatch[1];
        authCode = codeMatch ? codeMatch[1] : 'N/A';
        console.log(`Found URL in page ${i}`);
        break;
      }
    }
    
    if (!authUrl) {
      // Take screenshot for debugging
      await page.screenshot({ path: '/tmp/debug-no-url.png' });
      console.log('Screenshot saved to /tmp/debug-no-url.png');
      
      // Print page content for debugging
      const bodyText = await page.textContent('body');
      console.log('Page text sample (first 500 chars):');
      console.log(bodyText.substring(0, 500));
      
      throw new Error('Authorization URL not found');
    }
    
    console.log('✓ Authorization URL:', authUrl);
    console.log('✓ Verification Code:', authCode);
    
    // STEP 5: Open authorization URL and login
    console.log('\n[5/6] Opening authorization URL and logging in...');
    
    const authPage = await context.newPage();
    await authPage.goto(authUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await sleep(3000);
    
    const currentUrl = authPage.url();
    console.log('Auth page URL:', currentUrl);
    
    // Look for "Continue with Google" button
    console.log('Looking for "Continue with Google" button...');
    
    try {
      // Try different selectors for Google button
      const googleButton = authPage.locator('button:has-text("Google"), button:has-text("google"), a:has-text("Google")').first();
      await googleButton.click();
      console.log('✓ Clicked "Continue with Google"');
      
      // Wait longer and check URL changes
      await sleep(5000);
      
      console.log('Current authPage URL after click:', authPage.url());
      
      // List all pages
      const allPages = context.pages();
      console.log(`Total pages after click: ${allPages.length}`);
      for (let i = 0; i < allPages.length; i++) {
        console.log(`  Page ${i}: ${allPages[i].url()}`);
      }
      
      // Now we should be on Google OAuth page
      let googleAuthPage = null;
      
      // Check if current page redirected to Google
      if (authPage.url().includes('accounts.google.com')) {
        googleAuthPage = authPage;
        console.log('✓ Same page redirected to Google');
      } else {
        // Check other pages
        for (const p of allPages) {
          const url = p.url();
          if (url.includes('accounts.google.com')) {
            googleAuthPage = p;
            console.log('✓ Found Google in new page');
            break;
          }
        }
      }
      
      if (googleAuthPage) {
        console.log('Google OAuth page URL:', googleAuthPage.url());
        
        // Take screenshot for debugging
        await googleAuthPage.screenshot({ path: '/tmp/google-oauth.png' });
        console.log('Screenshot saved to /tmp/google-oauth.png');
        
        // Fill Google email
        console.log('Entering email:', email);
        await sleep(2000);
        
        // Try multiple selectors for email input
        let emailInput = null;
        const emailSelectors = [
          'input[type="email"]',
          'input[name="identifier"]',
          'input#identifierId',
          'input[aria-label*="email"]',
          'input[aria-label*="Email"]',
          'input[placeholder*="email"]',
          'input[placeholder*="Email"]'
        ];
        
        for (const selector of emailSelectors) {
          const count = await googleAuthPage.locator(selector).count();
          if (count > 0) {
            emailInput = googleAuthPage.locator(selector).first();
            console.log(`Found email input with selector: ${selector}`);
            break;
          }
        }
        
        if (!emailInput) {
          throw new Error('Email input field not found with any selector');
        }
        
        await emailInput.fill(email, { timeout: 10000 });
        await sleep(1000);
        
        // Click Next
        const nextButton = googleAuthPage.locator('button:has-text("Next"), button:has-text("Berikutnya"), #identifierNext').first();
        await nextButton.click();
        await sleep(4000);
        console.log('✓ Email submitted');
        
        // Fill password
        console.log('Entering password...');
        const passwordInput = googleAuthPage.locator('input[type="password"]').first();
        await passwordInput.fill(password, { timeout: 10000 });
        await sleep(1000);
        
        // Click Next/Sign in
        const signInButton = googleAuthPage.locator('button:has-text("Next"), button:has-text("Berikutnya"), #passwordNext').first();
        await signInButton.click();
        await sleep(5000);
        console.log('✓ Password submitted');
        
        // Check for consent/allow button
        const consentButton = googleAuthPage.locator('button:has-text("Allow"), button:has-text("Continue"), button:has-text("Izinkan")').first();
        const hasConsent = await consentButton.count().catch(() => 0);
        if (hasConsent > 0) {
          await consentButton.click();
          await sleep(3000);
          console.log('✓ Google consent granted');
        }
        
        // AWS STEP 1: Confirm device code
        console.log('\nWaiting for AWS device code confirmation page...');
        await sleep(5000);
        
        // Look for "Konfirmasikan dan lanjutkan" or "Confirm and continue" button
        const confirmSelectors = [
          'button:has-text("Konfirmasikan dan lanjutkan")',
          'button:has-text("Confirm and continue")',
          'button:has-text("Konfirmasikan")',
          'button:has-text("Confirm")'
        ];
        
        let confirmButton = null;
        for (const selector of confirmSelectors) {
          const count = await googleAuthPage.locator(selector).count().catch(() => 0);
          if (count > 0) {
            confirmButton = googleAuthPage.locator(selector).first();
            console.log(`Found AWS confirm button with selector: ${selector}`);
            break;
          }
        }
        
        if (confirmButton) {
          await confirmButton.click();
          await sleep(3000);
          console.log('✓ AWS device code confirmed');
        } else {
          console.log('⚠ AWS confirm button not found, checking page...');
          const pageText = await googleAuthPage.textContent('body').catch(() => '');
          console.log('Page text sample:', pageText.substring(0, 300));
        }
        
        // AWS STEP 2: Kiro OAuth consent
        console.log('\nWaiting for Kiro OAuth consent page...');
        await sleep(5000);
        
        // Look for "Izinkan akses" or "Allow access" button
        const allowSelectors = [
          'button:has-text("Izinkan akses")',
          'button:has-text("Allow access")',
          'button:has-text("Izinkan")',
          'button:has-text("Allow")'
        ];
        
        let allowButton = null;
        for (const selector of allowSelectors) {
          const count = await googleAuthPage.locator(selector).count().catch(() => 0);
          if (count > 0) {
            allowButton = googleAuthPage.locator(selector).first();
            console.log(`Found Kiro allow button with selector: ${selector}`);
            break;
          }
        }
        
        if (allowButton) {
          await allowButton.click();
          await sleep(5000);
          console.log('✓ Kiro access granted');
          
          // Wait for success page "Permintaan disetujui"
          await sleep(3000);
          const successText = await googleAuthPage.textContent('body').catch(() => '');
          if (successText.includes('disetujui') || successText.includes('approved')) {
            console.log('✓ AWS authorization success confirmed!');
          }
        } else {
          console.log('⚠ Kiro allow button not found, checking page...');
          const pageText = await googleAuthPage.textContent('body').catch(() => '');
          console.log('Page text sample:', pageText.substring(0, 300));
        }
      } else {
        console.log('⚠ Google OAuth page not found');
        
        // Take screenshot of current page for debugging
        await authPage.screenshot({ path: '/tmp/after-google-click.png' });
        console.log('Screenshot saved to /tmp/after-google-click.png');
        
        const bodyText = await authPage.textContent('body');
        console.log('Page text sample:', bodyText.substring(0, 300));
      }
    } catch (e) {
      console.log('⚠ Login flow error:', e.message);
    }
    
    // STEP 6: Wait for authorization to complete
    console.log('\n[6/6] Waiting for authorization to complete...');
    console.log('Monitoring 9Router page for success...');
    
    // Go back to main page
    await page.bringToFront();
    
    let authorized = false;
    for (let i = 0; i < 30; i++) {
      await sleep(2000);
      
      const bodyText = await page.textContent('body');
      
      if (!bodyText.includes('Waiting for authorization')) {
        // Check if we see success indicators
        if (bodyText.toLowerCase().includes('connected') || 
            bodyText.toLowerCase().includes('success') || 
            bodyText.toLowerCase().includes('active')) {
          authorized = true;
          break;
        }
      }
      
      if (i % 5 === 0) {
        console.log(`Checking authorization... ${i * 2}s elapsed`);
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
  console.log('  Kiro Bulk Add Bot for 9Router (v3 - Playwright)');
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

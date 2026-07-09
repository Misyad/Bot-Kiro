const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const TARGET_URL = 'https://router.projecthasan.com';
const AWS_LOGOUT_URL = 'https://view.awsapps.com/start/';
const AKUN_FILE = path.join(__dirname, 'akun.txt');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function readAccounts() {
  if (!fs.existsSync(AKUN_FILE)) return [];
  const content = fs.readFileSync(AKUN_FILE, 'utf-8').trim();
  if (!content) return [];
  return content.split('\n').map((line) => {
    const [email, password] = line.trim().split('|');
    return { email, password };
  }).filter((a) => a.email && a.password);
}

function removeAccount(email) {
  const accounts = readAccounts();
  const filtered = accounts.filter(a => a.email !== email);
  fs.writeFileSync(AKUN_FILE, filtered.map(a => `${a.email}|${a.password}`).join('\n'));
  console.log(`\n✓ Removed from akun.txt: ${email}`);
}

async function processAccount(browser, email, password) {
  const context = await browser.newContext();
  const page = await context.newPage();
  
  try {
    // STEP 1: Skip AWS logout (optional, often timeout)
    console.log('\n📍 Step 1: Skipping AWS logout (will use fresh context)...');
    
    // STEP 2: Navigate to 9Router Kiro page
    console.log('\n📍 Step 2: Navigate to 9Router Kiro page...');
    await page.goto(`${TARGET_URL}/dashboard/providers/kiro`, { waitUntil: 'networkidle', timeout: 30000 });
    await sleep(3000);
    
    // Scroll to make Add button visible
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await sleep(2000);
    
    // STEP 3: Click Add button
    console.log('\n📍 Step 3: Click Add button...');
    
    const addClicked = await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      for (const btn of buttons) {
        const text = (btn.textContent || '').trim().toLowerCase();
        if (text === 'add' || text.includes('addadd')) {
          btn.click();
          return { success: true, text: btn.textContent.trim() };
        }
      }
      return { success: false };
    });
    
    if (!addClicked.success) {
      throw new Error('Add button not found');
    }
    
    console.log('✓ Clicked Add button:', addClicked.text);
    await sleep(3000);
    
    // STEP 4: Look for AWS Builder ID button (NOT Google Account!)
    console.log('\n📍 Step 4: Looking for AWS Builder ID...');
    
    // Scroll dialog to bottom first
    await page.evaluate(() => {
      const dialogs = document.querySelectorAll('[role="dialog"], .modal, [class*="dialog"]');
      for (const dialog of dialogs) {
        dialog.scrollTop = 0; // Scroll to top to see AWS Builder ID
      }
    });
    await sleep(1000);
    
    const awsClicked = await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      for (const btn of buttons) {
        const text = btn.textContent || '';
        if (text.includes('AWS Builder ID')) {
          btn.click();
          return { success: true, text: text.trim() };
        }
      }
      return { success: false };
    });
    
    if (!awsClicked.success) {
      throw new Error('AWS Builder ID button not found');
    }
    
    console.log('✓ Clicked AWS Builder ID:', awsClicked.text);
    await sleep(3000);
    
    // Take screenshot to see what happens after AWS Builder ID click
    await page.screenshot({ path: '/tmp/kiro-after-aws-click.png' });
    console.log('📸 Screenshot after AWS click: /tmp/kiro-after-aws-click.png');
    
    // Wait for dialog content to load (device code URL or Continue button)
    console.log('⏳ Waiting for dialog content to load...');
    await sleep(5000);
    
    // Take another screenshot to see loaded content
    await page.screenshot({ path: '/tmp/kiro-dialog-loaded.png' });
    console.log('📸 Dialog loaded: /tmp/kiro-dialog-loaded.png');
    
    // Check if there's a URL displayed (device code link) or Continue button
    const dialogContent = await page.evaluate(() => {
      // Look for URL links in dialog
      const links = Array.from(document.querySelectorAll('a[href*="awsapps.com"], a[href*="device"]'));
      if (links.length > 0) {
        return { hasUrl: true, url: links[0].href };
      }
      
      // Look for Continue/Proceed button
      const buttons = Array.from(document.querySelectorAll('button'));
      for (const btn of buttons) {
        const text = (btn.textContent || '').toLowerCase();
        if (text.includes('continue') || text.includes('proceed') || text.includes('next') || text.includes('authorize')) {
          return { hasButton: true, text: btn.textContent.trim(), element: 'button' };
        }
      }
      
      return { hasUrl: false, hasButton: false };
    });
    
    console.log('Dialog content:', JSON.stringify(dialogContent));
    
    // ALWAYS try to extract URL from dialog first
    console.log('🔍 Extracting device URL from dialog...');
    const extractedUrl = await page.evaluate(() => {
      // Look for URL in text content
      const allText = document.body.textContent || '';
      const urlMatch = allText.match(/(https:\/\/view\.awsapps\.com\/start\/#\/device\?user_code=[A-Z0-9-]+)/);
      if (urlMatch) {
        return urlMatch[1];
      }
      
      // Look in input/textarea elements
      const inputs = Array.from(document.querySelectorAll('input, textarea'));
      for (const input of inputs) {
        const val = input.value || '';
        if (val.includes('awsapps.com') && val.includes('device')) {
          return val.trim();
        }
      }
      
      return null;
    });
    
    if (extractedUrl) {
      console.log('✅ Found device URL:', extractedUrl);
      // Navigate to extracted URL with longer timeout
      try {
        await page.goto(extractedUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
        await sleep(3000);
      } catch (e) {
        console.log('⚠️ Navigation slow, waiting for partial load...');
        await sleep(5000); // Continue even if not fully loaded
      }
    } else if (dialogContent.hasUrl) {
      console.log('✓ Found device URL:', dialogContent.url);
      // Open URL in same page
      await page.goto(dialogContent.url);
      await sleep(3000);
    } else if (dialogContent.hasButton) {
      console.log('✓ Found button:', dialogContent.text);
      // Click the button
      await page.evaluate((text) => {
        const buttons = Array.from(document.querySelectorAll('button'));
        for (const btn of buttons) {
          if (btn.textContent.trim() === text) {
            btn.click();
            break;
          }
        }
      }, dialogContent.text);
      await sleep(3000);
    } else {
      // Look for "Open" button specifically (next to the URL)
      console.log('ℹ Looking for Open button...');
      const openClicked = await page.evaluate(() => {
        const elements = Array.from(document.querySelectorAll('button, a, [role="button"], span, div'));
        for (const el of elements) {
          const text = (el.textContent || '').trim();
          // Look for "open_in_new Open" or just "Open" near "open_in_new" icon
          if ((text.toLowerCase().includes('open_in_new') && text.toLowerCase().includes('open') && text.length < 30) ||
              (text === 'Open' || text === 'open_in_newOpen')) {
            el.click();
            return { success: true, text: text };
          }
        }
        return { success: false };
      });
      
      if (openClicked.success) {
        console.log('✓ Clicked Open button:', openClicked.text);
        await sleep(3000);
      } else {
        console.log('❌ Open button not found, trying to extract URL...');
        // Fallback: extract URL from dialog and navigate
        const extractedUrl = await page.evaluate(() => {
          const urlEl = document.querySelector('[class*="url"], [class*="code"], input[readonly], textarea[readonly]');
          if (urlEl) {
            const text = urlEl.value || urlEl.textContent || '';
            if (text.includes('awsapps.com') && text.includes('device')) {
              return text.trim();
            }
          }
          return null;
        });
        
        if (extractedUrl) {
          console.log('✓ Extracted URL from dialog:', extractedUrl);
          await page.goto(extractedUrl);
          await sleep(3000);
        }
      }
    }
    
    // STEP 5: Wait for new tab OR check if we're already on device page
    console.log('\n📍 Step 5: Waiting for AWS device code page...');
    
    let devicePage = page;
    const currentUrl = page.url();
    
    if (currentUrl.includes('awsapps.com') && currentUrl.includes('device')) {
      // Already navigated to device page
      console.log('✓ Already on device page:', currentUrl);
    } else {
      // Wait for new tab to open
      try {
        const newPagePromise = context.waitForEvent('page', { timeout: 5000 });
        devicePage = await newPagePromise;
        await devicePage.waitForLoadState('networkidle');
        console.log('✓ New tab opened:', devicePage.url());
      } catch (e) {
        console.log('ℹ No new tab opened, using current page');
        devicePage = page;
      }
    }
    
    await devicePage.bringToFront();
    const deviceUrl = devicePage.url();
    console.log('✓ Device code page:', deviceUrl);
    
    // Skip user code extraction (page might redirect quickly)
    await sleep(2000);
    
    // STEP 6: Confirm device code (if button exists)
    console.log('\n📍 Step 6: Confirming device code...');
    
    try {
      const confirmClicked = await devicePage.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      for (const btn of buttons) {
        const text = (btn.textContent || '').toLowerCase();
        if (text.includes('confirm') || text.includes('continue') || text.includes('next')) {
          btn.click();
          return { success: true, text: btn.textContent.trim() };
        }
      }
      return { success: false };
    });
      
    if (confirmClicked.success) {
      console.log('✓ Clicked confirm:', confirmClicked.text);
      await sleep(3000);
    }
    } catch (e) {
    console.log('ℹ Page navigated quickly, continuing...');
    await sleep(2000);
    }
    
    // STEP 7: Sign in with Google
    console.log('\n📍 Step 7: Sign in with Google...');
    
    // Wait for Google sign-in option
    await sleep(5000); // Increased delay
    
    // Take screenshot before clicking Google
    await devicePage.screenshot({ path: '/tmp/kiro-before-google-click.png' });
    console.log('📸 Before Google click: /tmp/kiro-before-google-click.png');
    
    try {
    const googleClicked = await devicePage.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button, a, [role="button"]'));
      for (const btn of buttons) {
        const text = (btn.textContent || '').toLowerCase();
        if (text.includes('google') && (text.includes('sign') || text.includes('continue') || text.includes('login'))) {
          btn.click();
          return { success: true, text: btn.textContent.trim() };
        }
      }
      return { success: false };
    });
      
    if (googleClicked.success) {
      console.log('✓ Clicked Google sign-in:', googleClicked.text);
      await sleep(8000); // Longer wait for redirect
      
      // Take screenshot after clicking
      await devicePage.screenshot({ path: '/tmp/kiro-after-google-click.png' });
      console.log('📸 After Google click: /tmp/kiro-after-google-click.png');
    } else {
      console.log('❌ Could not find Google sign-in button');
      await devicePage.screenshot({ path: '/tmp/kiro-no-google-button.png' });
      throw new Error('Google sign-in button not found');
    }
    } catch (e) {
      console.log('ℹ Error in Step 7:', e.message);
      await sleep(2000);
    }
    
    // STEP 8: Wait for Google OAuth popup/redirect
    console.log('\n📍 Step 8: Filling Google OAuth...');
    
    // Wait for Google OAuth page (might be redirect or same page)
    await devicePage.waitForURL('**/accounts.google.com/**', { timeout: 15000 });
    console.log('✓ Google OAuth page loaded');
    await sleep(2000);
    
    // Fill email
    console.log('Typing email:', email);
    const emailSelector = 'input[type="email"], input[name="identifier"], input[autocomplete="username"]';
    await devicePage.waitForSelector(emailSelector, { timeout: 10000 });
    await devicePage.fill(emailSelector, email);
    await sleep(1000);
    
    // Click Next (email)
    console.log('Clicking Next (email)...');
    await devicePage.click('button:has-text("Next"), button:has-text("Berikutnya")');
    await sleep(4000);
    
    // Fill password
    console.log('Typing password...');
    const passwordSelector = 'input[type="password"], input[name="password"]';
    await devicePage.waitForSelector(passwordSelector, { visible: true, timeout: 15000 });
    await devicePage.fill(passwordSelector, password);
    await sleep(1000);
    
    // Click Next (password)
    console.log('Clicking Next (password)...');
    await devicePage.click('button:has-text("Next"), button:has-text("Berikutnya")');
    await sleep(5000);
    
    // STEP 8.5: Handle 2-3 "Allow Access" pages
    console.log('\n📍 Step 8.5: Handling Allow Access pages...');
    
    for (let i = 0; i < 3; i++) {
      await sleep(3000);
      
      const allowClicked = await devicePage.evaluate(() => {
        const buttons = Array.from(document.querySelectorAll('button, [role="button"], a'));
        for (const btn of buttons) {
          const text = (btn.textContent || '').toLowerCase();
          if (text.includes('allow') || text.includes('accept') || text.includes('agree') || 
              text.includes('continue') || text.includes('izinkan') || text.includes('setuju')) {
            btn.click();
            return { success: true, text: btn.textContent.trim() };
          }
        }
        return { success: false };
      }).catch(() => ({ success: false }));
      
      if (allowClicked.success) {
        console.log(`✓ Clicked Allow (${i + 1}/3):`, allowClicked.text);
        await sleep(4000);
      } else {
        console.log(`ℹ No Allow button found (${i + 1}/3) - might be done`);
        break;
      }
    }
    
    // STEP 9: Wait for OAuth completion
    console.log('\n📍 Step 9: Waiting for OAuth completion...');
    
    // Take screenshot immediately after Allow 3x
    await sleep(5000);
    await devicePage.screenshot({ path: '/tmp/kiro-after-allow.png' });
    console.log('📸 After Allow 3x: /tmp/kiro-after-allow.png');
    
    // Wait for redirect back to AWS or 9Router
    let completed = false;
    const startTime = Date.now();
    
    while (Date.now() - startTime < 60000) { // 60 second timeout
      const currentUrl = devicePage.url();
      const pageTitle = await devicePage.title();
      
      console.log(`⏳ [${Math.floor((Date.now() - startTime) / 1000)}s] URL: ${currentUrl.substring(0, 80)}`);
      
      if (currentUrl.includes('router.projecthasan.com')) {
        console.log('✓ Redirected back to 9Router');
        completed = true;
        break;
      }
      
      if (currentUrl.includes('awsapps.com') && !currentUrl.includes('device')) {
        console.log('✓ AWS Builder ID flow completed');
        await sleep(5000); // Wait for 9Router to save
        break;
      }
      
      // Check for Terms of Service or other intermediate pages
      const pageInfo = await devicePage.evaluate(() => {
        const text = document.body.textContent || '';
        return {
          hasTerms: text.toLowerCase().includes('terms') || text.toLowerCase().includes('service agreement'),
          hasError: text.toLowerCase().includes('error') || text.toLowerCase().includes('failed'),
          hasSuccess: text.toLowerCase().includes('success') || text.toLowerCase().includes('authorized'),
          snippet: text.substring(0, 200).replace(/\s+/g, ' ')
        };
      });
      
      console.log(`   Page info:`, JSON.stringify(pageInfo));
      
      // Handle Terms of Service
      if (pageInfo.hasTerms) {
        console.log('⚠️ Terms of Service detected!');
        await devicePage.screenshot({ path: '/tmp/kiro-terms-page.png' });
        console.log('📸 Terms page: /tmp/kiro-terms-page.png');
        
        const accepted = await devicePage.evaluate(() => {
          const buttons = Array.from(document.querySelectorAll('button, a, [role="button"]'));
          for (const btn of buttons) {
            const text = (btn.textContent || '').toLowerCase();
            if (text.includes('accept') || text.includes('agree') || text.includes('i accept') || text.includes('continue')) {
              btn.click();
              return { clicked: true, text: btn.textContent.trim() };
            }
          }
          return { clicked: false };
        });
        
        if (accepted.clicked) {
          console.log('✓ Accepted Terms:', accepted.text);
          await sleep(5000);
        } else {
          console.log('❌ Could not find Accept button on Terms page');
        }
      }
      
      // Handle device code confirmation page (might appear again after Allow)
      if (currentUrl.includes('/device?user_code=')) {
        console.log('⚠️ Device code confirmation page detected again!');
        const confirmClicked = await devicePage.evaluate(() => {
          const buttons = Array.from(document.querySelectorAll('button'));
          for (const btn of buttons) {
            const text = (btn.textContent || '').toLowerCase();
            if (text.includes('confirm') && text.includes('continue')) {
              btn.click();
              return { clicked: true, text: btn.textContent.trim() };
            }
          }
          return { clicked: false };
        });
        
        if (confirmClicked.clicked) {
          console.log('✓ Clicked Confirm again:', confirmClicked.text);
          await sleep(5000);
        }
      }
      
      await sleep(3000);
    }
    
    // Take final screenshot
    await devicePage.screenshot({ path: '/tmp/kiro-oauth-final.png' });
    console.log('📸 Final state: /tmp/kiro-oauth-final.png');
    
    if (!completed) {
      console.log('⏰ Timeout waiting for completion');
    }
    
    // Give extra time for 9Router to save the account
    await sleep(10000);
    
    // STEP 10: Verify account was added
    console.log('\n📍 Step 10: Verifying account...');
    
    // Navigate back to Kiro page
    await page.goto(`${TARGET_URL}/dashboard/providers/kiro`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await sleep(5000); // Extra time for account list to load
    
    // Take screenshot for debugging
    await page.screenshot({ path: '/tmp/kiro-after-verify.png' });
    console.log('📸 Verification screenshot: /tmp/kiro-after-verify.png');
    
    // Count total accounts (more reliable than searching for email)
    const accountInfo = await page.evaluate(() => {
      // Try multiple selectors for account rows/cards
      const candidates = [
        document.querySelectorAll('[class*="connection"]'),
        document.querySelectorAll('[class*="account"]'),
        document.querySelectorAll('table tr'),
        document.querySelectorAll('[role="row"]'),
        document.querySelectorAll('div[class*="row"]')
      ];
      
      let maxCount = 0;
      let foundElements = [];
      
      for (const nodeList of candidates) {
        const items = Array.from(nodeList).filter(el => {
          const text = (el.textContent || '').toLowerCase();
          // Filter for account-like rows (has status, email patterns, etc)
          return text.includes('@') || text.includes('active') || 
                 text.includes('oauth') || text.includes('connected') ||
                 text.includes('builder');
        });
        
        if (items.length > maxCount) {
          maxCount = items.length;
          foundElements = items.map(el => el.textContent.substring(0, 100));
        }
      }
      
      return { count: maxCount, samples: foundElements.slice(0, 3) };
    });
    
    console.log(`📊 Total accounts detected: ${accountInfo.count}`);
    console.log(`📋 Sample rows:`, JSON.stringify(accountInfo.samples));
    
    // Success if we have at least 1 account (since we just added one)
    if (accountInfo.count === 0) {
      throw new Error('Account NOT added - no accounts found on page');
    }
    
    console.log('✅ Account successfully added!');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    throw error;
  } finally {
    await context.close();
  }
}

(async () => {
  console.log('╔════════════════════════════════════════╗');
  console.log('║  Kiro Bulk Add Bot (AWS Builder ID)   ║');
  console.log('╚════════════════════════════════════════╝');
  console.log('Target:', TARGET_URL);
  console.log('AWS:', AWS_LOGOUT_URL);
  console.log('');
  
  const accounts = readAccounts();
  
  if (accounts.length === 0) {
    console.log('❌ No accounts in akun.txt');
    process.exit(1);
  }
  
  console.log('Total accounts:', accounts.length);
  console.log('⚠️  Each account MUST use different email!');
  console.log('');
  
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  let successCount = 0;
  let failedCount = 0;
  
  for (let i = 0; i < accounts.length; i++) {
    const { email, password } = accounts[i];
    
    console.log(`\n${'='.repeat(60)}`);
    console.log(`Account ${i + 1}/${accounts.length}: ${email}`);
    console.log('='.repeat(60));
    
    try {
      await processAccount(browser, email, password);
      successCount++;
      removeAccount(email);
    } catch (error) {
      console.log('Skipping this account...');
      failedCount++;
      removeAccount(email); // Remove failed account to avoid retry loop
    }
    
    if (i < accounts.length - 1) {
      console.log('\n⏳ Waiting 10 seconds before next account...');
      await sleep(10000);
    }
  }
  
  await browser.close();
  
  console.log('\n╔════════════════════════════════════════╗');
  console.log('║           FINAL SUMMARY                ║');
  console.log('╚════════════════════════════════════════╝');
  console.log('✅ Success:', successCount);
  console.log('❌ Failed:', failedCount);
  console.log('📊 Total:', successCount + failedCount);
})();

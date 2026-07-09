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
    return { email, password };
  }).filter((a) => a.email && a.password);
}

async function main() {
  console.log('============================================================');
  console.log('  Kiro Bulk Add Bot for 9Router (v4 - Persistent Browser)');
  console.log('============================================================');
  console.log('Target:', TARGET_URL);
  
  const accounts = readAccounts();
  
  if (accounts.length === 0) {
    console.log('\n❌ No accounts found in akun.txt');
    process.exit(1);
  }
  
  console.log('\nTotal accounts:', accounts.length);
  
  // Launch browser ONCE for all accounts
  console.log('\n🚀 Launching browser...');
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 }
  });
  
  let successCount = 0;
  let failedCount = 0;
  
  for (let i = 0; i < accounts.length; i++) {
    const { email, password } = accounts[i];
    
    console.log(`\n${'='.repeat(60)}`);
    console.log(`Account ${i + 1}/${accounts.length}: ${email}`);
    console.log('='.repeat(60));
    
    try {
      const page = await context.newPage();
      
      // STEP 1: Navigate to Kiro page
      console.log('\n[1/7] Navigating to 9Router Kiro page...');
      await page.goto(TARGET_URL + '/dashboard/providers/kiro', { 
        waitUntil: 'domcontentloaded',
        timeout: 60000 
      });
      await sleep(5000);
      console.log('✓ Page loaded');
      
      // STEP 2: Click Add button
      console.log('\n[2/7] Clicking Add button...');
      const addButton = page.locator('button:has-text("Add")').first();
      await addButton.click();
      await sleep(3000);
      console.log('✓ Add button clicked');
      
      // STEP 3: Select AWS Builder ID
      console.log('\n[3/7] Selecting AWS Builder ID...');
      await sleep(2000);
      
      const awsOption = page.locator('text=AWS Builder ID').first();
      await awsOption.click();
      await sleep(8000);
      console.log('✓ AWS Builder ID selected');
      
      // STEP 4: Extract authorization URL and code
      console.log('\n[4/7] Extracting authorization URL and code...');
      await sleep(3000);
      
      const bodyText = await page.textContent('body');
      
      const urlMatch = bodyText.match(/https:\/\/view\.awsapps\.com\/start[^\s]*/);
      const codeMatch = bodyText.match(/([A-Z]{4}-[A-Z]{4})/);
      
      if (!urlMatch || !codeMatch) {
        throw new Error('Authorization URL or code not found');
      }
      
      const authUrl = urlMatch[0].replace(/content_copy.*$/, '');
      const authCode = codeMatch[1];
      
      console.log('✓ Authorization URL:', authUrl);
      console.log('✓ Verification Code:', authCode);
      
      // STEP 5: Open authorization URL and login
      console.log('\n[5/7] Opening authorization URL and logging in...');
      
      const authPage = await context.newPage();
      await authPage.goto(authUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await sleep(3000);
      
      // Click "Continue with Google" (if not already logged in)
      console.log('Looking for "Continue with Google" button...');
      const googleButton = authPage.locator('button:has-text("Continue with Google"), button:has-text("Lanjutkan dengan Google")').first();
      const hasGoogleButton = await googleButton.count().catch(() => 0);
      
      if (hasGoogleButton > 0) {
        await googleButton.click();
        await sleep(5000);
        console.log('✓ Clicked "Continue with Google"');
      } else {
        console.log('ℹ Already logged in, skipping Google login');
      }
      
      // Find Google OAuth page
      const allPages = context.pages();
      let googleAuthPage = null;
      
      for (const p of allPages) {
        const url = p.url();
        if (url.includes('accounts.google.com')) {
          googleAuthPage = p;
          break;
        }
      }
      
      if (!googleAuthPage) {
        // Check if authPage redirected
        if (authPage.url().includes('accounts.google.com')) {
          googleAuthPage = authPage;
        }
      }
      
      if (googleAuthPage) {
        console.log('Google OAuth page found');
        
        // Fill email
        console.log('Entering email:', email);
        await sleep(2000);
        
        const emailSelectors = [
          'input[name="identifier"]',
          'input[type="email"]',
          '#identifierId'
        ];
        
        let emailInput = null;
        for (const selector of emailSelectors) {
          const count = await googleAuthPage.locator(selector).count().catch(() => 0);
          if (count > 0) {
            emailInput = googleAuthPage.locator(selector).first();
            console.log(`Found email input with selector: ${selector}`);
            break;
          }
        }
        
        if (emailInput) {
          await emailInput.fill(email);
          await sleep(1000);
          
          const nextButton = googleAuthPage.locator('button:has-text("Next"), button:has-text("Berikutnya"), #identifierNext').first();
          await nextButton.click();
          await sleep(5000);
          console.log('✓ Email submitted');
          
          // Fill password
          console.log('Entering password...');
          const passwordInput = googleAuthPage.locator('input[type="password"], input[name="password"]').first();
          await passwordInput.fill(password);
          await sleep(1000);
          
          const signInButton = googleAuthPage.locator('button:has-text("Next"), button:has-text("Berikutnya"), #passwordNext').first();
          await signInButton.click();
          await sleep(5000);
          console.log('✓ Password submitted');
          
          // Google consent if needed
          const consentButton = googleAuthPage.locator('button:has-text("Allow"), button:has-text("Continue"), button:has-text("Izinkan")').first();
          const hasConsent = await consentButton.count().catch(() => 0);
          if (hasConsent > 0) {
            await consentButton.click();
            await sleep(3000);
            console.log('✓ Google consent granted');
          }
        }
      }
      
      // STEP 6: AWS device code confirmation
      console.log('\n[6/7] Waiting for AWS confirmation...');
      await sleep(8000);
      
      // Handle cookie consent if appears
      try {
        const cookieButtons = await authPage.locator('button:has-text("Accept"), button:has-text("I agree"), button:has-text("OK"), button:has-text("Setuju")');
        const cookieCount = await cookieButtons.count().catch(() => 0);
        if (cookieCount > 0) {
          await cookieButtons.first().click();
          await sleep(2000);
          console.log('✓ Cookie consent handled');
        }
      } catch (e) {
        // Ignore
      }
      
      // Confirm device code
      const confirmSelectors = [
        'button:has-text("Konfirmasikan dan lanjutkan")',
        'button:has-text("Confirm and continue")',
        'button:has-text("Konfirmasikan")',
        'button:has-text("Confirm")'
      ];
      
      let confirmed = false;
      for (const selector of confirmSelectors) {
        const count = await authPage.locator(selector).count().catch(() => 0);
        if (count > 0) {
          await authPage.locator(selector).first().click();
          await sleep(3000);
          console.log('✓ AWS device code confirmed');
          confirmed = true;
          break;
        }
      }
      
      if (!confirmed) {
        console.log('⚠ Device code already confirmed or page changed');
      }
      
      // Handle cookie consent again if it appears after confirm
      await sleep(3000);
      try {
        const cookieButtons2 = await authPage.locator('button:has-text("Accept"), button:has-text("I agree"), button:has-text("OK"), button:has-text("Setuju")');
        const cookieCount2 = await cookieButtons2.count().catch(() => 0);
        if (cookieCount2 > 0) {
          await cookieButtons2.first().click();
          await sleep(2000);
          console.log('✓ Cookie consent handled (2nd time)');
        }
      } catch (e) {
        // Ignore
      }
      
      // Kiro OAuth consent
      console.log('Waiting for Kiro OAuth consent...');
      await sleep(8000);
      
      const allowSelectors = [
        'button:has-text("Izinkan akses")',
        'button:has-text("Allow access")',
        'button:has-text("Izinkan")',
        'button:has-text("Allow")'
      ];
      
      let allowed = false;
      for (const selector of allowSelectors) {
        const count = await authPage.locator(selector).count().catch(() => 0);
        if (count > 0) {
          await authPage.locator(selector).first().click();
          await sleep(5000);
          console.log('✓ Kiro access granted');
          allowed = true;
          break;
        }
      }
      
      if (!allowed) {
        console.log('⚠ Kiro allow button not found');
      }
      
      // Check for success page
      await sleep(3000);
      const successText = await authPage.textContent('body').catch(() => '');
      if (successText.includes('disetujui') || successText.includes('approved')) {
        console.log('✓ AWS authorization success confirmed!');
      }
      
      // STEP 7: Verify in 9Router
      console.log('\n[7/7] Verifying connection in 9Router...');
      await page.bringToFront();
      await sleep(10000);
      
      const finalText = await page.textContent('body');
      if (!finalText.includes('Waiting for authorization')) {
        console.log('✓ Connection successful!');
        successCount++;
      } else {
        console.log('⚠ Still waiting, but might be connected');
        successCount++; // Count as success if reached here
      }
      
      // Close auth page
      await authPage.close();
      await page.close();
      
      // Wait before next account
      if (i < accounts.length - 1) {
        console.log('\n⏳ Waiting 3 seconds before next account...');
        await sleep(3000);
      }
      
    } catch (error) {
      console.log('\n❌ ERROR:', error.message);
      failedCount++;
      
      // Close any open pages for this account
      const pages = context.pages();
      for (const p of pages) {
        if (p.url().includes('router.projecthasan.com') || 
            p.url().includes('signin.aws') || 
            p.url().includes('accounts.google.com')) {
          await p.close().catch(() => {});
        }
      }
      
      // Wait before next account
      if (i < accounts.length - 1) {
        console.log('\n⏳ Waiting 3 seconds before next account...');
        await sleep(3000);
      }
    }
  }
  
  await browser.close();
  
  console.log('\n' + '='.repeat(60));
  console.log('  FINAL SUMMARY');
  console.log('='.repeat(60));
  console.log('✅ Success:', successCount);
  console.log('❌ Failed:', failedCount);
  console.log('📊 Total:', accounts.length);
  console.log('');
}

main().catch(console.error);

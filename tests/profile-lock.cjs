// Serve the built Academy locally. Supply ACADEMY_PIN_SAINATH.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const unlockProfile = require('./unlock-profile.cjs');

async function run() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce', serviceWorkers: 'block' });
    await page.route(/^https:\/\//, route => route.abort());
    await page.addInitScript(() => sessionStorage.setItem('eam3:activeProfile', 'sainath'));
    await page.goto((process.argv[2] || 'http://localhost:8000/') + '#progress');
    const dialog = page.getByRole('dialog');
    const pin = page.getByLabel('Enter your 4-digit PIN');
    const wrongPin = process.env.ACADEMY_PIN_SAINATH === '0000' ? '9999' : '0000';
    for (const [index, reduceMotion] of ['reduce', 'no-preference'].entries()) {
      await page.emulateMedia({ reducedMotion });
      const card = page.locator('[data-select-profile="sainath"]');
      await card.click();
      assert(await pin.evaluate(el => el === document.activeElement));
      assert.equal(await dialog.evaluate(el => getComputedStyle(el).animationName), reduceMotion === 'no-preference' ? 'profile-contact-enter' : 'none');
      await pin.fill(wrongPin);
      await page.getByRole('button', { name: 'Unlock profile' }).click();
      await page.getByText('Incorrect PIN. Try again.').waitFor();
      assert.equal(await page.evaluate(() => EAMProfiles.getActiveProfileId()), '');
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => !window.profileTransitionBusy);
      await dialog.waitFor({ state: 'detached' });
      assert(await card.evaluate(el => el === document.activeElement));
      await page.locator('#main').focus();
      await page.keyboard.press('1');
      await unlockProfile(page, 'sainath');
      await page.locator('#profileMenuBtn').waitFor();
      assert.equal(await page.evaluate(() => EAMProfiles.getActiveProfileId()), 'sainath');
      if (index === 0) {
        await page.locator('#profileMenuBtn').click();
        await page.locator('#menuSignOut').click();
        await card.waitFor();
      }
    }
    console.log('Sainath PIN gate, wrong-PIN rejection, cancellation, shortcut, legacy session and motion checks passed.');
  } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });

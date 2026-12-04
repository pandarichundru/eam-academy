// Serve the built Academy locally. Supply ACADEMY_PIN_SAINATH, ACADEMY_PIN_BHAVANA and ACADEMY_PIN_BHARGAVI.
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
    const ids = ['sainath', 'bhavana', 'bhargavi'];
    for (const [index, id] of ids.entries()) {
      const card = page.locator('[data-select-profile="' + id + '"]');
      await card.click();
      assert(await pin.evaluate(el => el === document.activeElement));
      assert.equal(await dialog.evaluate(el => getComputedStyle(el).animationName), index === 2 ? 'profile-contact-enter' : 'none');
      await unlockProfile(page, ids[(index + 1) % ids.length]);
      await page.getByText('Incorrect PIN. Try again.').waitFor();
      assert.equal(await page.evaluate(() => EAMProfiles.getActiveProfileId()), '');
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => !window.profileTransitionBusy);
      await dialog.waitFor({state:'detached'});
      assert(await card.evaluate(el => el === document.activeElement));
      await page.locator('#main').focus();
      await page.keyboard.press(String(index + 1));
      await unlockProfile(page, id);
      await page.locator('#profileMenuBtn').waitFor();
      assert.equal(await page.evaluate(() => EAMProfiles.getActiveProfileId()), id);
      await page.locator('#profileMenuBtn').click();
      await page.locator('#menuSignOut').click();
      await card.waitFor();
      if (index === 1) await page.emulateMedia({ reducedMotion: 'no-preference' });
    }
    console.log('All three PIN gates, cross-profile rejection, cancellation, shortcuts, legacy session and motion checks passed.');
  } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });

// Run against the locally served Academy build with Playwright installed.
const assert = require('node:assert/strict');
const unlockProfile = require('./unlock-profile.cjs');
const { chromium } = require('playwright');

async function run() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce', serviceWorkers: 'block' });
    await page.route(/^https:\/\//, route => route.abort());
    await page.goto(process.argv[2] || 'http://localhost:8000/');
    await page.waitForFunction(() => typeof window.openProfileWithTransition === 'function');
    const dialog = page.getByRole('dialog', { name: 'Profile changes are managed by Sainath.' });
    const state = () => page.evaluate(() => ({
      local: { ...localStorage }, session: { ...sessionStorage }, calls: window.profileMutationCalls.slice()
    }));
    await page.evaluate(() => {
      window.profileMutationCalls = [];
      for (const method of ['createProfile', 'renameProfile', 'deleteProfile']) {
        window.EAMProfiles[method] = () => { window.profileMutationCalls.push(method); };
      }
    });

    async function check(button, configured = '', expected = null, reduce = true) {
      await page.locator('meta[name="academy-profile-contact"]').evaluate((el, value) => el.content = value, configured);
      const before = await state();
      await button.press('Enter');
      await dialog.waitFor();
      assert.equal(await dialog.locator('p').textContent(), 'To add, update, or delete a profile, please contact Sainath.');
      const close = dialog.getByRole('button', { name: 'Close' });
      const link = dialog.getByRole('link', { name: 'Contact Sainath' });
      if (expected) assert.equal(await link.getAttribute('href'), expected);
      else {
        assert.equal(await dialog.locator('a').count(), 0);
        assert.equal(await dialog.locator('strong').textContent(), 'Sainath');
      }
      const first = expected ? link : close;
      const focused = locator => locator.evaluate(el => el === document.activeElement);
      assert(await focused(first));
      assert.equal(await dialog.evaluate(el => getComputedStyle(el).animationName), reduce ? 'none' : 'profile-contact-enter');
      await page.keyboard.press('Shift+Tab');
      assert(await focused(close));
      await page.keyboard.press('Tab');
      assert(await focused(first));
      if (expected) await close.click();
      else await page.keyboard.press('Escape');
      await page.locator('dialog.profile-contact').waitFor({ state: 'detached' });
      assert(await focused(button));
      assert.deepEqual(await state(), before);
    }

    await check(page.locator('[data-add-profile]'));
    for (const button of await page.locator('[data-edit-profile], [data-delete-profile]').all()) {
      await check(button);
    }
    await page.locator('[data-select-profile="sainath"]').click();
    await unlockProfile(page, 'sainath');
    await page.locator('#profileMenuBtn').click();
    const editActions = page.getByRole('menuitem', { name: /^(edit|update) profile$/i });
    assert.deepEqual(await editActions.allTextContents(), ['Edit Profile']);
    await check(page.locator('#menuCreateProfile'), 'javascript:void(0)');
    for (const [id, value] of [
      ['menuEditProfile', 'mailto:owner@example.test'],
      ['menuEditProfile', 'https://example.test/contact'],
      ['menuDeleteProfile', 'tel:+12025550100']
    ]) await check(page.locator('#' + id), value, value);
    await page.locator('#menuMyProgress').click();
    await check(page.locator('#progressEditProfile'));
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await check(page.locator('#progressDeleteProfile'), '', null, false);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.locator('#profileMenuBtn').click();
    await page.locator('#menuSwitchProfile').click();
    await page.locator('[data-select-profile="bhavana"]').click();
    await unlockProfile(page, 'bhavana');
    await page.locator('#profileMenuBtn').click();
    await page.locator('#menuSignOut').click();
    await page.locator('[data-add-profile]').waitFor();
    console.log('Profile contact, keyboard, motion, storage, switching and sign-out checks passed.');
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });

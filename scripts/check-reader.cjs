// Run with Playwright installed and dist served locally. Pass the URL and
// an output directory, and optionally an approved baseline directory for pixel comparison.
const unlockProfile = require('../tests/unlock-profile.cjs');
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const [url, screenshots, approved] = process.argv.slice(2);

async function check() {
  fs.mkdirSync(screenshots, {recursive:true});
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const page = await browser.newPage({reducedMotion:'reduce'});
    await page.clock.setFixedTime(new Date('2026-12-01T08:00:00Z'));
    const pixels = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route(/^https:\/\//, route => route.abort());
    for (const script of ['app.js', 'profiles.js']) {
      await page.route('**/' + script, route => route.abort(), {times: 1});
      await page.goto(url);
      const retry = page.getByRole('button', {name: 'Retry', exact: true});
      await retry.waitFor();
      assert.equal(await page.locator('#main').isVisible(), false, script + ' failure exposed the signed-in shell');
      await retry.click();
      await page.locator('[data-select-profile]').first().waitFor();
    }
    async function capture(name, selector) {
      await page.locator(selector).first().waitFor();
      for (const width of [320,390,768,1440]) {
        await page.setViewportSize({width,height:850});
        await page.evaluate(() => document.fonts.ready);
        const filename = name+'-'+width+'.png';
        const image = await page.screenshot({path:path.join(screenshots,filename), animations:'disabled', caret:'hide'});
        if (approved) {
          const baseline = fs.readFileSync(path.join(approved,filename));
          const changed = await pixels.evaluate(async images => {
            const [a,b] = await Promise.all(images.map(async data => {
              const img = new Image();
              img.src = 'data:image/png;base64,' + data;
              await img.decode();
              const c = document.createElement('canvas');
              c.width = img.width;
              c.height = img.height;
              const ctx = c.getContext('2d');
              ctx.drawImage(img,0,0);
              return ctx.getImageData(0,0,c.width,c.height);
            }));
            if (a.width !== b.width || a.height !== b.height) return 'dimensions changed';
            let count = 0;
            for (let i=0; i<a.data.length; i+=4) {
              if ([0,1,2,3].some(channel => a.data[i+channel] !== b.data[i+channel])) count++;
            }
            return count;
          }, [baseline,image].map(buffer => buffer.toString('base64')));
          assert.equal(changed,0,filename+' differs from its approved screenshot ('+changed+')');
        }
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth), name+' at '+width);
      }
    }
    await capture('profiles','[data-select-profile]');
    assert.equal(await page.locator('[data-select-profile]:focus').count(),0);
    await page.keyboard.press('1');
    await unlockProfile(page, 'sainath');
    await capture('home','.atlas-hero');
    for(const [name, hash, selector] of [
      ['dictionary','tables','#tableFilter'],['sql','sql','#sqlText'],
      ['lesson','lesson/INTRO01','[data-diagram-node]']
    ]) {
      await page.evaluate(hash=>location.hash=hash,hash);
      await capture(name,selector);
    }
    await page.locator('[data-diagram-node="3"]').press('Enter');
    await page.locator('a[href="#evidence/seal"]').press('Enter');
    await page.locator('#prediction button').press('Enter');
    await page.locator('#verifyGuide').press('Enter');
    await capture('evidence','#guideResult table');
    await page.locator('#returnToOrigin').press('Enter');
    await page.locator('[data-diagram-node="3"][aria-pressed=true]').waitFor();
    // Exercise the animated handoff separately from deterministic captures.
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.locator('#profileMenuBtn').press('Enter');
    await page.locator('#menuSignOut').press('Enter');
    await page.waitForFunction(()=>document.body.dataset.view==='profiles' && !document.body.classList.contains('transitioning'));
    assert.equal(await page.locator('[data-select-profile]:focus').count(),0);
    await page.keyboard.press('1');
    await unlockProfile(page, 'sainath');
    await page.locator('.avatar-flight').waitFor();
    await page.waitForFunction(()=>document.body.dataset.view==='home' && !document.body.classList.contains('transitioning'));
    assert.equal(await page.locator('.avatar-flight,.transition-layer').count(),0);
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
}
check().catch(error=>{console.error(error);process.exitCode=1;});

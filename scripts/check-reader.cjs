// Run with Playwright installed and dist served locally. Pass the URL and
// a screenshot directory as arguments for side-by-side release review.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const [url, screenshots] = process.argv.slice(2);

async function check() {
  fs.mkdirSync(screenshots, {recursive:true});
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const page = await browser.newPage({reducedMotion:'reduce'});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route(/^https:\/\//, route => route.abort());
    await page.goto(url);
    async function capture(name, selector) {
      await page.locator(selector).first().waitFor();
      for (const width of [320,390,768,1440]) {
        await page.setViewportSize({width,height:850});
        await page.screenshot({path:screenshots+'/'+name+'-'+width+'.png'});
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth), name+' at '+width);
      }
    }
    await capture('profiles','[data-select-profile]');
    assert.equal(await page.locator('[data-select-profile]:focus').count(),0);
    await page.keyboard.press('1');
    await capture('home','.atlas-hero');
    for(const [name, hash, selector] of [
      ['dictionary','tables','#tableFilter'],['sql','sql','#sqlText'],
      ['lesson','lesson/INTRO01','[data-diagram-node]']
    ]) {
      await page.evaluate(hash=>location.hash=hash,hash);
      await capture(name,selector);
    }
    await page.locator('[data-diagram-node="3"]').press('Enter');
    await page.locator('a[href="#simulator/guide-seal"]').press('Enter');
    await page.locator('#prediction button').press('Enter');
    await page.locator('#verifyGuide').press('Enter');
    await capture('evidence','#guideResult table');
    await page.locator('#returnToOrigin').press('Enter');
    await page.locator('[data-diagram-node="3"][aria-pressed=true]').waitFor();
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
}
check().catch(error=>{console.error(error);process.exitCode=1;});

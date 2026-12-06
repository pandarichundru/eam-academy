// Run: python3 scripts/build.py
//      CHROMIUM_PATH=/usr/bin/chromium node tests/profile-sync.cjs
// A local REST double checks client routing and persistence only. It does not
// exercise hosted Supabase, its credentials, or actual production policies.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const dist = path.resolve(__dirname, '../dist');
const accountIds = ['10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002'];
const sharedId = 'u-sync-test';
const lesson = 'INTRO01';
const time = '2025-01-01T00:00:00.000Z';
const noteByAccount = ['Account A fixture note', 'Account B fixture note'];
const browserOnlyNote = 'Signed-out note stored on this device';
const editedNote = 'Account A edited fixture note';
const mime = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const db = { account_profiles: new Map(), learner_profiles: new Map() };
const observed = [];
let build = 'a';
const fixtureTag = x => 'sync-regression-' + x;
const fixtureCache = x => ':learner-workspace-v1-' + fixtureTag(x);
const types = ['account_profiles', 'learner_profiles'];

for (const [i, owner_id] of accountIds.entries()) {
  const key = owner_id + '/' + sharedId;
  const defaults = { owner_id, profile_id: sharedId, updated_at: time, deleted_at: null };
  db.account_profiles.set(key, { ...defaults, display_name: 'Synthetic learner', initials: 'SL', role: 'Learner', is_default: false, created_at: time });
  db.learner_profiles.set(key, { ...defaults, state: { notes: { [lesson]: noteByAccount[i] } } });
}

function respond(res, code, data) {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

async function stub(req, res, url) {
  const i = /^Bearer fixture-(\d)$/.exec(req.headers.authorization || '')?.[1];
  const owner = i == null ? null : accountIds[Number(i)];
  if (url.pathname === '/fixture/auth/v1/token' && url.searchParams.get('grant_type') === 'password') {
    const body = JSON.parse(await bodyOf(req));
    const index = ['a@local.test', 'b@local.test'].indexOf(body.email);
    if (index < 0 || body.password !== 'fixture-password') return respond(res, 403, {});
    return respond(res, 200, { access_token: 'fixture-' + index, expires_in: 3600, user: { id: accountIds[index], email: body.email } });
  }
  const table = url.pathname.split('/').at(-1);
  const ownerFilter = url.searchParams.get('owner_id');
  const profileFilter = url.searchParams.get('profile_id')?.slice(3);
  observed.push({ owner, table, method: req.method, ownerFilter });
  if (!owner || !types.includes(table) || (req.method !== 'POST' && ownerFilter !== 'eq.' + owner)) return respond(res, 403, {});
  const rows = db[table];
  if (req.method === 'GET') {
    return respond(res, 200, [...rows.values()].filter(row => row.owner_id === owner && (!profileFilter || row.profile_id === profileFilter)));
  }
  const payload = JSON.parse(await bodyOf(req));
  if (req.method === 'POST' && payload.owner_id === owner) {
    rows.set(owner + '/' + payload.profile_id, payload);
    return respond(res, 201, [payload]);
  }
  if (req.method === 'PATCH' && profileFilter && (!payload.owner_id || payload.owner_id === owner)) {
    const key = owner + '/' + profileFilter;
    const existing = rows.get(key);
    const updatedAt = url.searchParams.get('updated_at');
    if (!existing || (updatedAt && updatedAt !== 'eq.' + existing.updated_at)) return respond(res, 200, []);
    const row = { ...existing, ...payload };
    rows.set(key, row);
    return respond(res, 200, [row]);
  }
  return respond(res, 403, {});
}
async function bodyOf(req) {
  let body = '';
  for await (const chunk of req) body += chunk;
  return body;
}
async function handle(req, res) {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/fixture/')) return stub(req, res, url);
  if (url.pathname === '/favicon.ico') { res.writeHead(204); return res.end(); }
  const file = path.resolve(dist, '.' + (url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname));
  if (!file.startsWith(dist + path.sep)) return respond(res, 404, {});
  let data;
  try { data = await fs.readFile(file); }
  catch { return respond(res, 404, {}); }
  if (file.endsWith('/sw.js')) {
    const original = data.toString();
    const versioned = original.replace(':learner-workspace-v1', fixtureCache(build));
    assert.notEqual(versioned, original, 'fixture must change the worker cache version');
    data = Buffer.from(versioned);
  }
  res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  res.end(data);
}

async function run() {
  const server = http.createServer((req, res) => handle(req, res).catch(error => {
    console.error(error);
    respond(res, 500, {});
  }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browsers = [];
  try {
    for (let i = 0; i < 2; i++) {
      browsers.push(await chromium.launch({ executablePath: process.env.CHROMIUM_PATH }));
    }
    const contexts = await Promise.all(browsers.map(browser => browser.newContext({ reducedMotion: 'reduce' })));
    const accountAContext = await browsers[0].newContext({ reducedMotion: 'reduce' });
    for (const context of [...contexts, accountAContext]) {
      await context.route(/^https?:\/\//, route => route.request().url().startsWith(base + '/') ? route.continue() : route.abort());
      await context.addInitScript(url => {
        window.EAM_SUPABASE = { url: url + '/fixture', publishableKey: 'synthetic-fixture-key' };
      }, base);
    }
    const [a, b] = await Promise.all(contexts.map(context => context.newPage()));
    const lessonUrl = base + '/#lesson/' + lesson;
    for (const page of [a, b]) {
      await page.goto(base + '/');
      await page.waitForFunction(() => Boolean(window.EAMProfiles));
    }
    const localId = await a.evaluate(() => {
      const profile = window.EAMProfiles.createProfile('Browser-only fixture');
      window.EAMProfiles.setActiveProfileId(profile.id);
      return profile.id;
    });
    await a.goto(lessonUrl);
    const notes = a.locator('#lessonNotes');
    await notes.fill(browserOnlyNote);
    await notes.blur();
    assert.equal(await a.evaluate(({ id, lesson }) => EAMProfiles.readFor(id, 'notes', {})[lesson], { id: localId, lesson }), browserOnlyNote);
    assert.equal(await a.evaluate(() => EAMProfiles.getSyncStatus()), 'Saved on this device');
    await a.locator('#profileMenuBtn').click();
    const status = a.locator('#menuSaveStatus');
    await status.waitFor();
    assert.equal(await status.innerText(), 'Saved on this device');
    await a.keyboard.press('Escape');
    assert.equal(await a.evaluate(() => EAMProfiles.syncAll()), false);
    await a.reload();
    await notes.waitFor();
    assert.equal(await notes.inputValue(), browserOnlyNote);
    await a.waitForFunction(suffix => caches.keys().then(keys => keys.some(k => k.endsWith(suffix))), fixtureCache('a'));
    await a.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
    build = 'b';
    await a.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update().then(() => true));
    await a.waitForFunction(([old, next]) => caches.keys().then(keys =>
      keys.some(k => k.endsWith(next)) && !keys.some(k => k.endsWith(old))
    ), [fixtureCache('a'), fixtureCache('b')]);
    await a.reload();
    await notes.waitFor();
    assert.equal(await notes.inputValue(), browserOnlyNote);
    assert.deepEqual(observed, [], 'signed-out browsers must not contact cloud REST');

    // Use another context on the first browser as a clean separate device.
    const clean = await accountAContext.newPage();
    await clean.goto(base + '/');
    await clean.waitForFunction(() => Boolean(window.EAMProfiles));
    for (const [i, page] of [clean, b].entries()) {
      const signedIn = await page.evaluate(async email => {
        const api = EAMProfiles;
        const { user } = await api.signInWithPassword(email, 'fixture-password');
        return { id: user.id, synced: await api.syncAll() };
      }, ['a@local.test', 'b@local.test'][i]);
      assert.deepEqual(signedIn, { id: accountIds[i], synced: true });
      await page.evaluate(id => EAMProfiles.setActiveProfileId(id), sharedId);
      await page.goto(lessonUrl);
      await page.reload(); // Boot into the synthetic active profile, like a returning user.
      await page.locator('#lessonNotes').waitFor();
      assert.equal(await page.locator('#lessonNotes').inputValue(), noteByAccount[i]);
    }
    await clean.locator('#lessonNotes').fill(editedNote);
    await clean.locator('#lessonNotes').blur();
    assert.equal(await clean.evaluate(() => EAMProfiles.syncAll()), true);
    assert.equal(await b.evaluate(() => EAMProfiles.syncAll()), true);
    await b.reload();
    await b.locator('#lessonNotes').waitFor();
    assert.equal(await b.locator('#lessonNotes').inputValue(), noteByAccount[1]);
    assert.equal(db.learner_profiles.get(accountIds[0] + '/' + sharedId).state.notes[lesson], editedNote);
    assert.equal(db.learner_profiles.get(accountIds[1] + '/' + sharedId).state.notes[lesson], noteByAccount[1]);
    assert(observed.every(x => x.owner && types.includes(x.table) && (x.method === 'POST' || x.ownerFilter === 'eq.' + x.owner)));
    console.log('Two isolated Chromium sessions passed: no signed-out REST calls, note reload and worker-cache upgrade, and owner-scoped signed-in sync against a local REST fixture.');
  } finally {
    await Promise.all(browsers.map(browser => browser.close()));
    server.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });

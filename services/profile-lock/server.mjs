import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { pbkdf2, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(pbkdf2);
const profiles = JSON.parse(readFileSync(process.env.PIN_SETUP_FILE, 'utf8'));
const origin = process.env.ACADEMY_ORIGIN;
if (!origin) throw new Error('Set ACADEMY_ORIGIN to the Academy site origin.');
const attempts = new Map();
const windowMs = 60000;
setInterval(() => {
  for (const [key, value] of attempts) if (value.until <= Date.now()) attempts.delete(key);
}, windowMs).unref();

createServer(async (req, res) => {
  const reply = status => { res.writeHead(status); res.end(); };
  res.setHeader('Cache-Control', 'no-store');
  if (req.url !== '/verify' || req.headers.origin !== origin) return reply(403);
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'POST');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return reply(204);
  if (req.method !== 'POST') return reply(405);
  try {
    let body = '';
    for await (const data of req) {
      body += data;
      if (body.length > 256) return reply(413);
    }
    let payload;
    try { payload = JSON.parse(body); } catch { return reply(400); }
    const {id, pin} = payload || {};
    if (typeof id !== 'string' || !Object.hasOwn(profiles, id) || typeof pin !== 'string' || !/^\d{4}$/.test(pin)) return reply(400);
    let count = attempts.get(id);
    if (!count || Date.now() >= count.until) {
      count = {n:0, until:Date.now() + windowMs};
      attempts.set(id, count);
    }
    if (++count.n > 8) return reply(429);
    const {salt, check} = profiles[id];
    const actual = await derive(pin, Buffer.from(salt, 'hex'), 600000, 32, 'sha256');
    return reply(timingSafeEqual(actual, Buffer.from(check,'hex')) ? 204 : 401);
  } catch { return reply(503); }
}).listen(Number(process.env.PORT || 8787));

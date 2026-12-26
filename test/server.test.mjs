import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import net from 'node:net'; import { after } from 'node:test';
import { server, order, LIMITS } from '../src/server.mjs'; import * as budget from '../src/budget.mjs'; import { config, models, writes, trusting } from './fakes.mjs';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'auntie-')); budget.open(dir); after(() => fs.rmSync(dir, { recursive: true, force: true })); const logs = [], good = models({ writer: writes([{ fact: 1, fond: 'Thank you for the fish.', plain: 'Thank you for the fish.' }]), judge: trusting });
const up = (o = {}) => new Promise((ok) => { const s = server({ config: { ...config, addressHeader: 'x-who' }, examples: [], fetcher: good, log: (m) => logs.push(m), ...o }).listen(0, '127.0.0.1', () => ok({ s, u: `http://127.0.0.1:${s.address().port}`, port: s.address().port })); });
LIMITS.minute = 1000; // the tests are faster than people
let n = 0; const ask = (u, body, h = {}) => fetch(u + '/api/knit', { method: 'POST', headers: { 'content-type': 'application/json', 'x-who': `10.0.${n >> 8}.${n++ & 255}`, ...h }, body: typeof body === 'string' ? body : JSON.stringify(body) });
const fish = { present: 'a Zanzibar fish', giver: 'Aunt Quibble', truths: ['It sings'] };

test('a visitor gets a sweater, the lies and the note, and nothing is kept', async () => {
  const { s, u } = await up(); const r = await ask(u, fish), ev = (await r.text()).trim().split('\n').map(JSON.parse); assert.deepEqual(ev.map((e) => e.type), ['sweater', 'polite', 'note']);
  const disk = fs.readdirSync(dir).map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join(); assert.ok(!/Zanzibar|Quibble|sings/i.test(disk + logs.join())); assert.equal(budget.totals().notes, 1); s.close();
});
test('only the shelf can be read', async () => {
  const { s, u, port } = await up(); assert.equal((await fetch(u + '/')).status, 200);
  const raw = (p) => new Promise((ok) => { const c = net.connect(port, '127.0.0.1', () => c.write(`GET ${p} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`)); let d = ''; c.on('data', (x) => (d += x)).on('close', () => ok(d)); });
  for (const p of ['/../package.json', '/..%2fpackage.json', '/src/server.mjs', '/config.json', '/data/counters.json', '/.git/config', '//etc/passwd', '/fonts/../../config.dev.json']) assert.match(await raw(p), /^HTTP\/1\.1 404/, p);
  const h = (await fetch(u + '/')).headers; assert.match(h.get('content-security-policy'), /default-src 'none'.*script-src 'self'/); assert.equal(h.get('x-content-type-options'), 'nosniff'); s.close();
});
test('bad requests are turned away before any model is asked', async () => {
  let asked = 0; const { s, u } = await up({ fetcher: async () => { asked++; return Response.json({}); } });
  assert.equal((await ask(u, fish, { 'content-type': 'text/plain' })).status, 415); assert.equal((await ask(u, fish, { 'sec-fetch-site': 'cross-site' })).status, 403); assert.equal((await fetch(u + '/api/knit', { method: 'PUT' })).status, 405);
  for (const b of ['', '[]', 'null', '{"present":5}', '{"present":"  "}', '{"present":"!!!!"}', '{"present":{"a":1}}']) assert.equal((await ask(u, b)).status, 400, b);
  const big = await ask(u, { present: 'x'.repeat(5000) }).then((r) => r.status, () => 413); assert.equal(big, 413); assert.equal(asked, 0); s.close();
});
test('one visitor cannot use up the yarn', async () => {
  const { s, u } = await up(); const codes = []; for (let i = 0; i < LIMITS.perVisitorHour + 2; i++) { const r = await ask(u, fish, { 'x-who': i % 2 ? '2001:db8:1:2::1' : '2001:db8:1:2:ffff::9' }); codes.push(r.status); await r.text(); } assert.equal(codes.filter((c) => c === 429).length, 2); s.close();
});
test('when the models are used up the page is told so, and says nothing false', async () => {
  const { s, u } = await up({ fetcher: async () => new Response('', { status: 429 }) }); await new Promise((r) => setTimeout(r, 10)); const r = await ask(u, fish); const t = await r.text(); assert.ok(r.status === 503 || /"type":"closed"/.test(t)); s.close();
});
test('orders are trimmed', () => {
  const o = order(JSON.stringify({ present: 'x'.repeat(500), giver: 'y'.repeat(99), truths: [1, 'ok this', ...Array(20).fill('more')] })); assert.equal(o.present.length, LIMITS.present); assert.equal(o.giver.length, LIMITS.giver); assert.ok(o.truths.length <= LIMITS.truths);
});

test('households: one IPv6 network is one visitor, rubbish is nobody', () => {
  const h = budget.household; assert.equal(h('2001:db8:1:2::1'), h('2001:db8:1:2:9:9:9:9')); assert.notEqual(h('2001:db8:1:2::1'), h('2001:db8:1:3::1')); assert.equal(h('::ffff:1.2.3.4'), '1.2.3.4'); assert.equal(h('1.2.3.4, 5.6.7.8'), ''); assert.equal(h(undefined), '');
});
test('a crowd of addresses does not lock out the next visitor', () => { for (let i = 0; i < 6000; i++) budget.served(`11.${i >> 16}.${(i >> 8) & 255}.${i & 255}`); assert.equal(budget.welcome('12.0.0.1'), true); });
test('being told to wait costs nothing, and is not called used up', async () => {
  let free; const hold = new Promise((r) => (free = r)); const { s, u } = await up({ fetcher: async (a, b) => { await hold; return good(a, b); } }); const running = [1, 2, 3].map(() => ask(u, fish)); await Promise.all(running.map((r) => r.then((x) => x.status)));
  for (let i = 0; i < LIMITS.perVisitorHour + 1; i++) { const r = await ask(u, fish, { 'x-who': '9.9.9.9' }); assert.equal(r.status, 503); assert.equal((await r.json()).error, 'busy'); } assert.equal(budget.welcome('9.9.9.9'), true); free(); for (const r of running) await (await r).text(); s.close();
});
test('when a visitor hangs up, the second model is not asked', async () => {
  let calls = 0; const { s, u } = await up({ fetcher: async (a, b) => { calls++; await new Promise((ok, no) => { const t = setTimeout(ok, 300); b.signal.addEventListener('abort', () => { clearTimeout(t); no(new Error('gone')); }); }); return good(a, b); } });
  const c = new AbortController(), r = await fetch(u + '/api/knit', { method: 'POST', signal: c.signal, headers: { 'content-type': 'application/json', 'x-who': '8.8.4.4' }, body: JSON.stringify(fish) }); c.abort(); await r.text().catch(() => {}); await new Promise((x) => setTimeout(x, 500)); assert.equal(calls, 1); s.close();
});

test('the minute limit holds for everybody together', async () => { const old = LIMITS.minute; LIMITS.minute = 1; const { s, u } = await up(); const codes = []; for (let i = 0; i < 3; i++) { const r = await ask(u, fish); codes.push(r.status); await r.text(); } LIMITS.minute = old; s.close(); assert.ok(codes.includes(503), codes.join()); });

import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import net from 'node:net';
import { server, order, LIMITS } from '../src/server.mjs'; import * as budget from '../src/budget.mjs'; import { config, models, writes, trusting } from './fakes.mjs';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'auntie-')); budget.open(dir); const logs = [], good = models({ writer: writes([{ fact: 1, fond: 'Thank you for the fish.', plain: 'Thank you for the fish.' }]), judge: trusting });
const up = (o = {}) => new Promise((ok) => { const s = server({ config: { ...config, addressHeader: 'x-who' }, examples: [], fetcher: good, log: (m) => logs.push(m), ...o }).listen(0, '127.0.0.1', () => ok({ s, u: `http://127.0.0.1:${s.address().port}`, port: s.address().port })); });
let n = 0; const ask = (u, body, h = {}) => fetch(u + '/api/knit', { method: 'POST', headers: { 'content-type': 'application/json', 'x-who': 'v' + n++, ...h }, body: typeof body === 'string' ? body : JSON.stringify(body) });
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
  const { s, u } = await up(); const codes = []; for (let i = 0; i < LIMITS.perVisitorHour + 2; i++) { const r = await ask(u, fish, { 'x-who': 'greedy' }); codes.push(r.status); await r.text(); } assert.equal(codes.filter((c) => c === 429).length, 2); s.close();
});
test('when the models are used up the page is told so, and says nothing false', async () => {
  const { s, u } = await up({ fetcher: async () => new Response('', { status: 429 }) }); await new Promise((r) => setTimeout(r, 10)); const r = await ask(u, fish); const t = await r.text(); assert.ok(r.status === 503 || /"type":"closed"/.test(t)); s.close();
});
test('orders are trimmed', () => {
  const o = order(JSON.stringify({ present: 'x'.repeat(500), giver: 'y'.repeat(99), truths: [1, 'ok this', ...Array(20).fill('more')] })); assert.equal(o.present.length, LIMITS.present); assert.equal(o.giver.length, LIMITS.giver); assert.ok(o.truths.length <= LIMITS.truths);
});

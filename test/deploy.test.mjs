// The deployment against a pretend Sprites API: above all, it must notice when the old program is still running.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), skip = !fs.existsSync(path.join(root, '.git')) && 'needs the git repository';
const model = { name: 'm', url: 'http://sprite.internal/model', model: 'm', perDay: 1, perMinute: 1 }, settings = { front: 'front', home: 'home', frontCents: 160, homeCents: 25, visitorsPerDay: 9, box: 'http://sprite.internal/box', writers: [model], checkers: [model] };

async function deploy({ restartWorks = true, visitorsSee, showSample } = {}) {
  let copy = null, automation = '', home = null, sent = null, running = 'old', restarts = 0, ran = 0; const cents = { front: 160, home: 25 };
  const s = http.createServer((q, r) => { const parts = []; q.on('data', (c) => parts.push(c)); q.on('end', () => {
    const body = Buffer.concat(parts), say = (o) => r.end(JSON.stringify(o)), u = new URL(q.url, 'http://x'), name = u.pathname.split('/')[2], out = (stdout, exit_status = 0) => say({ type: 'exec', exit_status, stdout });
    if (u.pathname === '/api/shelf') return say({ version: visitorsSee || running });
    if (u.pathname.endsWith('/fs/write')) { const what = u.searchParams.get('path'); if (what.includes('config')) { if (name === 'front') sent = JSON.parse(body).version; else home = JSON.parse(body); } if (what.includes('morning')) copy = [name, JSON.parse(body)]; return say({}); }
    if (u.pathname.endsWith('/automations/chores')) { automation = body.toString(); return say({}); }
    if (u.pathname.endsWith('/services/http/restart')) { restarts++; if (restartWorks) running = sent; return say({ type: 'complete' }); }
    if (u.pathname.endsWith('/policy/network')) return say({ rules: [{ domain: '*', action: 'deny' }] });
    if (u.pathname.endsWith('/exec')) { const a = JSON.parse(body).argv.join(' ');
      if (a.includes('morning.json')) return out(name === 'home' ? JSON.stringify({ state: 'done', at: '2026-12-28T08:00:00Z', by: 'hand', id: 7 }) : ''); if (a.includes('node --version')) return out('v22.1.0\n/home/auntie'); if (a.includes('/api/shelf')) return out(JSON.stringify({ version: running === 'old' ? undefined : running })); if (a.includes('/api/knit')) return out('{"type":"note"}'); if (a.includes('chores.mjs')) { ran++; return out('{"done":0}'); }
      if (a.includes('example.org')) return name === 'front' ? out('', 7) : out('200'); if (a.includes('/box/')) return out(name === 'front' ? '403' : '200'); return out('200'); }
    return say({ url: `http://127.0.0.1:${s.address().port}`, spend_limit: { amount_cents: cents[name] } }); }); });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok)); const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'auntie-')), file = path.join(dir, 'settings.json'); fs.writeFileSync(file, JSON.stringify({ ...settings, ...(showSample ? { showSample, homePresentsPerDay: 1 } : {}) }));
  const p = spawn(process.execPath, [path.join(root, 'deploy/deploy.mjs'), file, '--live'], { env: { ...process.env, SPRITES_TOKEN: 'x', SPRITES_API: `http://127.0.0.1:${s.address().port}` } }); let text = ''; p.stdout.on('data', (c) => (text += c)); p.stderr.on('data', (c) => (text += c));
  const rc = await new Promise((ok) => p.on('close', ok)); s.close(); s.closeAllConnections(); fs.rmSync(dir, { recursive: true, force: true }); return { rc, text, restarts, ran, sent, copy, automation, home };
}
test('an old program that keeps running is restarted, and the version is checked from inside and outside', { skip }, async () => {
  const r = await deploy(); assert.equal(r.rc, 0, r.text); assert.equal(r.restarts, 1); assert.match(r.sent, /^[0-9a-f]{7,}-[0-9a-f]{8}$/); assert.ok(r.text.includes(`the page runs ${r.sent}`) && r.text.includes(`visitors get ${r.sent}`), r.text);
});
test('when the restart does not help, the deployment fails and says so', { skip, timeout: 40000 }, async () => { const r = await deploy({ restartWorks: false }); assert.notEqual(r.rc, 0); assert.match(r.text, /STILL RUNS THE OLD PROGRAM/); assert.equal(r.ran, 0); });
test('when visitors get something else, it fails too', { skip }, async () => { const r = await deploy({ visitorsSee: 'something-old' }); assert.notEqual(r.rc, 0); assert.match(r.text, /visitors do not get/); });
test('the copy of her round goes to the page only when sample data is switched on', { skip }, async () => {
  const off = await deploy(); assert.equal(off.rc, 0, off.text); assert.equal(off.copy, null); assert.equal(off.home.presentsPerRound, 10);
  const on = await deploy({ showSample: true }); assert.equal(on.rc, 0, on.text); assert.equal(on.copy[0], 'front'); assert.equal(on.copy[1].id, undefined); assert.equal(on.home.presentsPerRound, 1); assert.match(on.automation, /AUNTIE_BY=automation node src\/chores\.mjs/);
});

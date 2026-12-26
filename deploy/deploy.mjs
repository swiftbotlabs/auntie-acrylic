// Puts Auntie on two Sprites. Usage: SPRITES_TOKEN=... node deploy/deploy.mjs deploy/settings.json [--public] [--live]
// --live updates a page that is already open: it stays open, and the network policy is checked instead of set again.
//   front room  settings.front   the public page. No Box, no way out to the internet except the model connectors.
//   back room   settings.home    the daily chores with Box. No web address at all.
// Order matters: spend limits come first, the public switch comes last and only after every check passed.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { createHash } from 'node:crypto'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), S = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), API = process.env.SPRITES_API || 'https://api.sprites.dev/v1', token = process.env.SPRITES_TOKEN;
if (!token) { console.error('SPRITES_TOKEN is not set'); process.exit(2); }
const live = process.argv.includes('--live'), step = (t) => console.log(new Date().toISOString().slice(11, 19), t);
async function api(method, p, body, { raw = false, ok = [200, 201, 202, 204] } = {}) {
  const res = await fetch(API + p, { method, headers: { authorization: 'Bearer ' + token, 'sprites-api-version': '2026-12-01', ...(raw ? { 'content-type': 'application/octet-stream' } : { 'content-type': 'application/json' }) }, body: body === undefined ? undefined : raw ? body : JSON.stringify(body), signal: AbortSignal.timeout(120000) }), text = await res.text();
  if (!ok.includes(res.status)) throw Object.assign(new Error(`${method} ${p} answered ${res.status}: ${text.slice(0, 300)}`), { status: res.status });
  const rows = text.trim().split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return { text: l }; } }), bad = rows.find((r) => r.type === 'error'); if (bad) throw new Error(`${method} ${p}: ${JSON.stringify(bad.error).slice(0, 300)}`);
  return rows.length > 1 ? rows : rows[0] || {};
}
async function exec(name, script, timeout = 60000) { const r = await api('POST', `/sprites/${name}/exec`, { argv: Array.isArray(script) ? script : ['/bin/sh', '-c', script], timeout_ms: timeout, stream: false }), e = [].concat(r).findLast((x) => x.type === 'exec' || 'exit_status' in x) || {}; if (e.exit_status !== 0) throw new Error(`command failed on ${name}: ${(e.stderr || e.stdout || JSON.stringify(e)).slice(0, 400)}`); return (e.stdout || '').trim(); }
const git = (...a) => execFileSync('git', ['-C', root, ...a], { encoding: 'utf8' }).trim();
// The page tells which version it runs. It reads this once, when it starts, so an old program that was never restarted gives itself away.
const VERSION = `${git('rev-parse', '--short', 'HEAD')}-${createHash('sha256').update(JSON.stringify(S)).digest('hex').slice(0, 8)}`;
if (git('status', '--porcelain', '--untracked-files=no')) step('CAREFUL: there are changes that are not committed. Only the last commit is sent.');
const provider = (p, role) => ({ ...p, temperature: role === 'check' ? 0 : 0.8 });
const share = (p, box) => (box ? { ...p, perDay: S.homeCallsPerModel || 12 } : p); // both rooms draw on the same model account
const config = (box) => ({ version: VERSION, addressHeader: 'fly-client-ip', perDay: S.visitorsPerDay, code: S.code, site: S.site, writers: S.writers.map((p) => share(provider(p, 'write'), box)), checkers: S.checkers.map((p) => share(provider(p, 'check'), box)), ...(box ? { box: S.box } : {}) });

async function room(name, cents, box) {
  let old = null; try { old = await api('GET', `/sprites/${name}`); } catch (e) { if (e.status !== 404) throw e; }
  if (live && !old) throw new Error('--live is for Sprites that exist already'); if (old && !box && !live) { step(`${name}: closed while it is changed`); await api('PUT', `/sprites/${name}`, { url_settings: { auth: 'sprite' } }); }
  if (!old) { step(`${name}: create, not started`); await api('POST', '/sprites', { name, start: false, config: { max_cpus: 2, max_ram_gb: 2, idle_timeout_ms: 30000 } }); }
  step(`${name}: spend limit ${cents} cents a month`); await api('PUT', `/sprites/${name}`, { spend_limit: { amount_cents: cents } });
  const back = await api('GET', `/sprites/${name}`); if (back.spend_limit?.amount_cents !== cents) throw new Error(`${name}: the spend limit was not taken over, stopping here`);
  step(`${name}: copy the code`); const tar = execFileSync('git', ['-C', root, 'archive', '--format=tar.gz', 'HEAD', 'package.json', 'src', 'public', 'LICENSE'], { maxBuffer: 1 << 26 });
  await api('PUT', `/sprites/${name}/fs/write?path=/tmp/auntie.tar.gz`, tar, { raw: true }); await api('PUT', `/sprites/${name}/fs/write?path=/tmp/config.json`, Buffer.from(JSON.stringify(config(box), null, 1)), { raw: true });
  const v = await exec(name, 'set -e; mkdir -p "$HOME/auntie/data"; tar xzf /tmp/auntie.tar.gz -C "$HOME/auntie"; cp /tmp/config.json "$HOME/auntie/config.json"; cd "$HOME/auntie"; node --version; pwd'); const [node, dir] = v.split('\n'); if (Number(node.slice(1).split('.')[0]) < 22) throw new Error(`Node ${node} is too old`); step(`${name}: node ${node} in ${dir}`); return dir;
}
const code = (name, url, more = []) => exec(name, ['curl', '-sS', '-m', '25', '-o', '/dev/null', '-w', '%{http_code}', ...more, url]).catch((e) => 'no answer (' + e.message.slice(-120) + ')');

const front = S.front, home = S.home, dirF = await room(front, S.frontCents, false), dirH = S.box ? await room(home, S.homeCents, true) : null, OUT = 'https://example.org/';
// Each check is first shown to be able to succeed, so that a broken check cannot pass for a closed door.
let open = await code(live ? home : front, OUT); // in a live update the back room shows that the check itself works
if (!live) { await api('DELETE', `/sprites/${front}/policy/network`, undefined, { ok: [200, 202, 204, 404] }); open = await code(front, OUT); }
if (open !== '200') throw new Error(`the internet check does not work: ${open}`);
if (!live) { step(`${front}: close every way out to the internet`); await api('POST', `/sprites/${front}/policy/network`, { rules: [{ domain: '*', action: 'deny' }] }); }
const policy = await api('GET', `/sprites/${front}/policy/network`); if (!JSON.stringify(policy).includes('"deny"')) throw new Error('the network policy was not taken over');
const shut = await code(front, OUT); if (/^[23]/.test(shut)) throw new Error('the front room can still reach the internet'); step(`${front}: internet before 200, now ${shut.slice(0, 40)}`);
let answers = 0; for (const p of [...S.writers, ...S.checkers]) { const c = await code(front, p.url, ['-X', 'POST', '-H', 'content-type: application/json', '-d', JSON.stringify({ model: p.model, max_tokens: 20, messages: [{ role: 'user', content: 'Say ok.' }] })]); if (c === '200') answers++; step(`${front}: ${p.name} answers ${c}`); }
if (!answers) throw new Error('no model answers through the connectors');
if (S.box) { const mine = await code(home, `${S.box}/2.0/folders/0/items`), theirs = await code(front, `${S.box}/2.0/folders/0/items`); if (mine !== '200') throw new Error(`the back room cannot read Box: ${mine}`); if (!/^40[13]$/.test(theirs)) throw new Error(`the front room must be refused by Box with 401 or 403, but got ${theirs}. Limit the Box connector to the name of the back room.`); step(`Box: back room ${mine}, front room ${theirs}`); }
step(`${front}: start the page`); await api('PUT', `/sprites/${front}/services/http`, { endpoint: { port: 8080, protocol: 'http' }, restart: 'always', process: { argv: ['node', `${dirF}/src/server.mjs`], env: { PORT: '8080', AUNTIE_CONFIG: `${dirF}/config.json`, AUNTIE_DATA: `${dirF}/data` } } });
const running = async (tries) => { let v; for (let i = 0; i < tries; i++) { if (i) await new Promise((r) => setTimeout(r, 1000)); v = await exec(front, 'curl -sS -m 5 http://127.0.0.1:8080/api/shelf').then((t) => JSON.parse(t).version || 'an older version', () => 'no answer'); if (v === VERSION) break; } return v; };
// A service with unchanged settings is not restarted by the call above, and then goes on with the old code.
let v = await running(4); if (v !== VERSION) { step(`${front}: the page runs ${v}, so it is restarted`); await api('POST', `/sprites/${front}/services/http/restart`); v = await running(15); }
if (v !== VERSION) throw new Error(`THE PAGE STILL RUNS THE OLD PROGRAM (${v}), not ${VERSION}`); step(`${front}: the page runs ${VERSION}`);
const local = await exec(front, 'curl -sS -m 10 -o /dev/null -w "%{http_code}" http://127.0.0.1:8080/'); if (local !== '200') throw new Error(`the page answers ${local}`);
const try1 = await exec(front, `curl -sS -m 30 -X POST http://127.0.0.1:8080/api/knit -H 'content-type: application/json' -d '{"present":"a singing plastic fish","giver":"Aunt Carol","truths":["It made me laugh"]}'`); if (!/"type":"note"/.test(try1)) throw new Error('no note came out: ' + try1.slice(0, 200)); step(`${front}: a whole note was written and checked`);
if (S.box) {
  step(`${home}: first run of the chores`); step(`${home}: ` + (await exec(home, `cd ${dirH} && node src/chores.mjs`, 300000)).split('\n').pop());
  await api('PUT', `/sprites/${home}/automations/chores`, { when: { type: 'cron', expression: '0 8 * * *', timezone: S.timezone || 'UTC' }, action: { type: 'exec', argv: ['/bin/sh', '-c', `cd ${dirH} && node src/chores.mjs >> data/chores.log 2>&1`], after: 'sleep_if_woken', timeout: 600 } }); step(`${home}: wakes up every day at 8`);
}
if (process.argv.includes('--public')) { await api('PUT', `/sprites/${front}`, { url_settings: { auth: 'public' } }); step(`${front}: open to the public`); }
const f = await api('GET', `/sprites/${front}`);
if (live || process.argv.includes('--public')) { const seen = await fetch(`${f.url}/api/shelf`, { signal: AbortSignal.timeout(30000) }).then(async (r) => (await r.json()).version, (e) => e.name); if (seen !== VERSION) throw new Error(`visitors do not get ${VERSION}, but ${seen}`); step(`${front}: visitors get ${VERSION}`); }
console.log(JSON.stringify({ url: f.url, front_spend: f.spend_limit, home_spend: S.box ? (await api('GET', `/sprites/${home}`)).spend_limit : null }, null, 1));

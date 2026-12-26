// How long may the front room stay awake for the money? Measures first, then decides. Usage:
//   SPRITES_TOKEN=... node deploy/awake.mjs deploy/settings.json            only measure and say
//   ... --apply     always on if it fits both months' spend limits until settings.awakeUntil, else a short wake-up every 5 minutes
//   ... --back      back to normal: asleep after 30 seconds, no wake-ups
import fs from 'node:fs';
const S = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), API = process.env.SPRITES_API || 'https://api.sprites.dev/v1', H = { authorization: 'Bearer ' + process.env.SPRITES_TOKEN, 'sprites-api-version': '2026-12-01', 'content-type': 'application/json' }, N = S.front, has = (f) => process.argv.includes(f);
export const PRICE = { cpu: 0.0385, memory: 0.021875, hot: 0.000683 }; // USD per hour, docs.fly.io/sprites/sprites-2/overview, 26 December 2026
const call = async (m, p, b, ok = [200, 201, 202, 204]) => { const r = await fetch(API + p, { method: m, headers: H, body: b === undefined ? undefined : JSON.stringify(b), signal: AbortSignal.timeout(90000) }), t = await r.text(); if (!ok.includes(r.status)) throw new Error(`${m} ${p} answered ${r.status}: ${t.slice(0, 200)}`); return t.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)); };
const calm = async () => { await call('PUT', `/sprites/${N}`, { config: { auto_idle: true, idle_timeout_ms: 30000 } }); await call('DELETE', `/sprites/${N}/automations/stay-warm`, undefined, [200, 202, 204, 404]); };
if (has('--back')) { await calm(); console.log(`${N}: asleep after 30 seconds again`); process.exit(); }

const probe = "a=$(awk '/^cpu /{print $2+$3+$4+$7+$8}' /proc/stat); sleep 20; b=$(awk '/^cpu /{print $2+$3+$4+$7+$8}' /proc/stat); awk '/MemTotal/{t=$2}/MemFree/{f=$2}/MemAvailable/{v=$2}END{print t-f, t-v}' /proc/meminfo; echo $((b-a)) $(getconf CLK_TCK); df -k / | awk 'NR==2{print $3}'";
const out = (await call('POST', `/sprites/${N}/exec`, { argv: ['/bin/sh', '-c', probe], timeout_ms: 60000, stream: false })).findLast((e) => 'exit_status' in e), [mem, cpu, disk] = out.stdout.trim().split('\n').map((l) => l.split(' ').map(Number));
const gib = mem[0] / 1048576, cpuShare = cpu[0] / cpu[1] / 20, hot = Math.min(disk[0] / 1048576, 4), rate = gib * PRICE.memory + cpuShare * PRICE.cpu + hot * PRICE.hot; // the disk may count up to 4 GiB as hot
const sprite = (await call('GET', `/sprites/${N}`))[0], spent = sprite.spend_limit?.month_spend_cents ?? 0, limit = S.frontCents, now = Date.now(), until = Date.parse(S.awakeUntil), jan = Date.UTC(new Date(now).getUTCFullYear(), new Date(now).getUTCMonth() + 1, 1), hours = (a, b) => Math.max(0, (b - a) / 3600000);
const first = hours(now, Math.min(jan, until)), second = hours(jan, until), cents = (h) => h * rate * 100, SAFE = 1.15, fits = spent + cents(first) * SAFE <= limit && cents(second) * SAFE <= limit;
console.log(`memory in use ${gib.toFixed(2)} GiB (${(mem[1] / 1048576).toFixed(2)} without file cache), CPU ${(cpuShare * 100).toFixed(1)}% of one core, awake = ${(rate * 100).toFixed(2)} cents an hour`);
console.log(`always on until ${S.awakeUntil}: this month ${spent} + ${cents(first).toFixed(0)} cents, next month ${cents(second).toFixed(0)} cents, limit ${limit} cents each: ${fits ? 'FITS' : 'DOES NOT FIT'} with 15% to spare`);
console.log(`a wake-up every 5 minutes instead: about ${(288 * (35 / 3600) * rate * 100).toFixed(1)} cents a day`);
if (has('--apply')) {
  if (fits) { await call('PUT', `/sprites/${N}`, { config: { auto_idle: false } }); await call('DELETE', `/sprites/${N}/automations/stay-warm`, undefined, [200, 202, 204, 404]); }
  else { await calm(); await call('PUT', `/sprites/${N}/automations/stay-warm`, { when: { type: 'cron', expression: '*/5 * * * *', timezone: 'UTC' } }); }
  const k = (await call('GET', `/sprites/${N}/keep-awake`))[0]; console.log(`${N}: ${fits ? 'ALWAYS ON' : 'WAKES EVERY 5 MINUTES'}; Fly says auto_idle=${k.auto_idle} idle_timeout_ms=${k.idle_timeout_ms}`);
}

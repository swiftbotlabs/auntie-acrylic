// Shows what both Sprites cost this month, or stops and deletes them. Usage: SPRITES_TOKEN=... node deploy/spend.mjs deploy/settings.json [--close | --delete]
import fs from 'node:fs'; const S = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), API = process.env.SPRITES_API || 'https://api.sprites.dev/v1', h = { authorization: 'Bearer ' + process.env.SPRITES_TOKEN, 'sprites-api-version': '2026-12-01', 'content-type': 'application/json' }; let sum = 0;
for (const n of [S.front, S.home]) {
  if (process.argv.includes('--close')) { if (n === S.front) await fetch(`${API}/sprites/${n}`, { method: 'PUT', headers: h, body: JSON.stringify({ url_settings: { auth: 'sprite' } }) }); await fetch(`${API}/sprites/${n}/stop`, { method: 'POST', headers: h, body: '{"cold":true}' }); }
  if (process.argv.includes('--delete')) { console.log(n, 'delete:', (await fetch(`${API}/sprites/${n}`, { method: 'DELETE', headers: h })).status); continue; }
  const d = await (await fetch(`${API}/sprites/${n}`, { headers: h })).json(), l = d.spend_limit || {}; sum += l.month_spend_cents || 0; console.log(n, d.status, `${l.month_spend_cents ?? '?'} of ${l.amount_cents ?? 'NO LIMIT'} cents this month`);
}
console.log('together', sum, 'cents');

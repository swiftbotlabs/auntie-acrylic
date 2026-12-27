// Carries the record of her last round in Box from the back room to the public page. Usage: SPRITES_TOKEN=... node deploy/carry.mjs deploy/settings.json
// It runs outside, because the two rooms cannot reach each other and should not be able to. Only sample data may go this way (settings.showSample).
import fs from 'node:fs'; import { fileURLToPath } from 'node:url'; import { api, exec, step } from './api.mjs'; import { tidyRecord } from '../src/morning.mjs';
export async function carry(S, { pause = 20000, tries = 10 } = {}) {
  if (S.showSample !== true) throw new Error('settings.showSample is not true: this would put names from Box on a public page');
  let rec = null; for (let i = 0; i < tries; i++) { if (i) await new Promise((r) => setTimeout(r, pause)); rec = tidyRecord(JSON.parse(await exec(S.home, 'cat "$HOME/auntie/data/morning.json"'))); if (rec && rec.state !== 'running') break; }
  if (!rec) throw new Error('the back room has no readable record');
  await api('PUT', `/sprites/${S.front}/fs/write?path=/tmp/morning.json`, Buffer.from(JSON.stringify(rec)), { raw: true }); await exec(S.front, 'cp /tmp/morning.json "$HOME/auntie/data/morning.new" && mv "$HOME/auntie/data/morning.new" "$HOME/auntie/data/morning.json"'); // /tmp/morning.json belongs to root (the files API writes as root), so it stays there; the next copy replaces it
  step(`${S.front}: has the copy of the round of ${rec.at}, ${rec.by === 'herself' ? 'started by herself' : 'started by hand'}, ${rec.state}`); return rec;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const S = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), rec = await carry(S), { url } = await api('GET', `/sprites/${S.front}`); let seen;
  for (let i = 0; i < 5 && seen !== rec.at; i++) { if (i) await new Promise((r) => setTimeout(r, 8000)); seen = await fetch(`${url}/api/morning`, { signal: AbortSignal.timeout(30000) }).then(async (r) => (await r.json()).at, () => 'no answer'); }
  if (seen !== rec.at) throw new Error(`the page shows ${seen}, not the round of ${rec.at}`); step('visitors see it');
  if (rec.state !== 'done') process.exitCode = 3; // the page says so, and whoever runs this should know as well
}

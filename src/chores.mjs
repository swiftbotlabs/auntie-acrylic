// The private side: once a day the Sprite wakes up and runs this. Nobody on the internet can start it, and it has no web address.
// Box folder "Auntie Acrylic": Inbox (gift lists go in), one folder per giver (note and sweater come out), Ledger.csv, "Who is waiting.txt".
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { Box, fileName } from './box.mjs'; import { gifts, key, openLedger, closeLedger, waiting } from './ledger.mjs'; import { knit } from './agent.mjs'; import { sweaterPng } from './sweater.mjs'; import { Closed } from './llm.mjs'; import * as budget from './budget.mjs';
export const noteText = (n) => `Dear ${n.dear},\r\n\r\n${n.lines.map((l) => l.text).join('\r\n')}\r\n\r\nEvery word of this is true.\r\n`;

export async function chores({ box, config, now = new Date(), most = 10, log = () => {}, fetcher }) {
  const home = await box.folder(0, 'Auntie Acrylic'), inbox = await box.folder(home, 'Inbox'), files = await box.list(home), find = (n) => files.find((f) => f.type === 'file' && f.name === n)?.id || null;
  const ledgerId = find('Ledger.csv'), rows = openLedger(ledgerId ? await box.read(ledgerId) : ''), known = new Set(rows.map(key)), todo = [], skipped = [];
  for (const f of (await box.list(inbox)).filter((e) => e.type === 'file' && /\.(csv|txt)$/i.test(e.name)).slice(0, 20)) {
    if (f.size > 100000) { skipped.push(`${f.name} is too long`); continue; }
    for (const g of gifts(f.name, await box.read(f.id))) if (!known.has(key(g))) { known.add(key(g)); todo.push(g); }
  }
  let done = 0, refused = 0, stopped = '';
  for (const g of todo.slice(0, most)) {
    let sweater = null, r; try { r = await knit(g, { ...config, fetcher, log, emit: (t, d) => { if (t === 'sweater') sweater = d; } }); } catch (e) { if (e instanceof Closed) { stopped = 'The models are used up for today. The rest comes tomorrow.'; break; } throw e; }
    if (r.no) { skipped.push(`${g.giver}: she would not knit that`); rows.push({ ...g, written: 'refused', thanked: false }); refused++; continue; }
    const dir = await box.folder(home, fileName(g.giver)), what = fileName(r.label, 40);
    await box.write(dir, `${what} - note.txt`, noteText(r.note), 'text/plain'); await box.write(dir, `${what} - sweater.png`, sweaterPng(sweater).png, 'image/png');
    rows.push({ giver: g.giver, present: g.present, written: now.toISOString().slice(0, 10), thanked: false }); done++;
  }
  const left = Math.max(0, todo.length - done - refused);
  if (todo.length || !ledgerId) await box.write(home, 'Ledger.csv', closeLedger(rows), 'text/csv', ledgerId);
  await box.write(home, 'Who is waiting.txt', waiting(rows, now) + [stopped, ...skipped].filter(Boolean).map((s) => `\nNote: ${s}\n`).join(''), 'text/plain', find('Who is waiting.txt'));
  return { done, left, waiting: rows.filter((r) => !r.thanked && r.written !== 'refused').length, skipped: skipped.length, stopped: !!stopped };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), config = JSON.parse(fs.readFileSync(process.env.AUNTIE_CONFIG || path.join(root, 'config.json'), 'utf8'));
  budget.open(process.env.AUNTIE_DATA || path.join(root, 'data')); if (!config.box) { console.error('config.box is missing: the gateway address of your Box connector'); process.exit(2); }
  // Only counts are printed, so that names never end up in a log.
  chores({ box: new Box(config.box), config, log: (m) => console.log(m) }).then((r) => console.log(JSON.stringify(r)), (e) => { console.error('chores failed:', e.message.replace(/ for .*/, '')); process.exit(1); });
}

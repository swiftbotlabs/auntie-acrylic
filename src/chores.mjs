// The private side: once a day the Sprite wakes up and runs this. Nobody on the internet can start it, and it has no web address.
// Box folder "Auntie Acrylic": Inbox (gift lists go in), Notes with one folder per giver (note and sweater come out), Ledger.csv, "Who is waiting.txt".
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { Box, fileName } from './box.mjs'; import { gifts, key, openLedger, closeLedger, waiting } from './ledger.mjs'; import { knit } from './agent.mjs'; import { sweaterPng } from './sweater.mjs'; import { Closed } from './llm.mjs'; import * as budget from './budget.mjs'; import { diary } from './morning.mjs'; import { script, speak } from './voice.mjs';
export const noteText = (n) => `Dear ${n.dear},\r\n\r\n${n.lines.map((l) => l.text).join('\r\n')}\r\n\r\nEvery word of this is true.\r\n`;

export async function chores({ box, config, now = new Date(), most = 10, log = () => {}, tell = () => {}, draw = sweaterPng, aloud = null, fetcher }) {
  const home = await box.folder(0, 'Auntie Acrylic'), inbox = await box.folder(home, 'Inbox'), notes = await box.folder(home, 'Notes'), files = await box.list(home), find = (n) => files.find((f) => f.type === 'file' && f.name === n)?.id || null, today = now.toISOString().slice(0, 10);
  let ledger = find('Ledger.csv'), refused = 0, failed = 0, done = 0, stopped = ''; const rows = openLedger(ledger ? await box.read(ledger, 2000000) : ''), known = new Set(rows.map(key)), todo = [], said = [];
  for (const f of (await box.list(inbox)).filter((e) => e.type === 'file' && /\.(csv|txt)$/i.test(e.name)).slice(0, 20)) {
    if (f.size > 100000) { said.push(`${f.name} is too long to read`); continue; }
    for (const g of gifts(f.name, await box.read(f.id))) if (!known.has(key(g))) { known.add(key(g)); todo.push(g); }
  }
  // The ledger is written after every present, so that a run that is cut off never does the same work twice.
  const record = async (row) => { rows.push(row); ledger = await box.write(home, 'Ledger.csv', closeLedger(rows), 'text/csv', ledger); };
  if (!ledger) ledger = await box.write(home, 'Ledger.csv', closeLedger(rows), 'text/csv', null);
  for (const g of todo.slice(0, most)) {
    let sweater = null, r; try { r = await knit(g, { ...config, fetcher, log, emit: (t, d) => { if (t === 'sweater') sweater = d; } }); } catch (e) { if (e instanceof Closed) { stopped = 'The models are used up for today. The rest comes tomorrow.'; break; } throw e; }
    if (r.no) { refused++; said.push(`${g.giver}: she would not knit that`); await record({ ...g, written: 'refused', thanked: false }); continue; }
    try {
      const dir = await box.folder(notes, fileName(g.giver)), there = new Set((await box.list(dir)).map((f) => f.name.toLowerCase())), base = fileName(r.label, 40); let what = base;
      for (let i = 2; there.has(`${what} - note.txt`.toLowerCase()); i++) what = `${base} ${i}`; // Bob gave two mugs
      await box.write(dir, `${what} - note.txt`, noteText(r.note), 'text/plain', null); await box.write(dir, `${what} - sweater.png`, draw(sweater).png, 'image/png', null);
      const made = [`${what} - note.txt`, `${what} - sweater.png`]; if (aloud) try { await box.write(dir, `${what} - read aloud.mp3`, await aloud(r.note), 'audio/mpeg', null); made.push(`${what} - read aloud.mp3`); } catch (e) { log(`no recording this time: ${e.message.slice(0, 60)}`); } // a hoarse aunt still files her notes
      await record({ giver: g.giver, present: g.present, written: today, thanked: false }); done++;
      tell('note', { giver: g.giver, present: g.present, dear: r.note.dear, lines: r.note.lines.map((l) => l.text), files: made, sweater });
    } catch (e) { if (!e.status) throw e; failed++; log(`one present could not be filed: ${e.status}`); said.push(`${g.giver}: Box would not take the files for ${g.present}. Change the line in the list to try again`); await record({ ...g, written: 'failed', thanked: false }); }
  }
  await box.write(home, 'Who is waiting.txt', waiting(rows, now) + [stopped, ...said].filter(Boolean).map((s) => `\nNote: ${s}.\n`.replace('..', '.')).join(''), 'text/plain', find('Who is waiting.txt'));
  tell('waiting', rows.filter((r) => !r.thanked && !/^(refused|failed)$/.test(r.written)).map((r) => ({ giver: r.giver, present: r.present, since: r.written })));
  return { done, left: Math.max(0, todo.length - done - refused - failed), waiting: rows.filter((r) => !r.thanked && !/^(refused|failed)$/.test(r.written)).length, refused, failed, stopped: !!stopped };
}
/** One round, tried again when it fails: a short fault at Box must not cost a whole day. What is already filed is in the ledger, so nothing is done twice. */
export async function round({ box, config, most = 10, book = null, log = () => {}, aloud = null, fetcher, pauses = [20000, 60000, 120000], wait = (ms) => new Promise((ok) => setTimeout(ok, ms)) }) {
  let wrote = 0; const tell = (type, d) => { if (type === 'note') wrote++; book?.tell(type, d); };
  for (let i = 0; ; i++) {
    try { const r = await chores({ box, config, most: Math.max(0, most - wrote), log, tell, aloud, fetcher }); book?.end('done', { left: r.left, stopped: r.stopped, ...box.count }); return { ...r, done: wrote, tries: i + 1 }; }
    catch (e) { log(`try ${i + 1} failed: ${e.name} ${e.status || e.cause?.code || ''} ${e.step || ''}`.trim()); if (i >= pauses.length) { book?.end('failed', box.count); throw e; } await wait(pauses[i]); }
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), config = JSON.parse(fs.readFileSync(process.env.AUNTIE_CONFIG || path.join(root, 'config.json'), 'utf8'));
  const data = process.env.AUNTIE_DATA || path.join(root, 'data'); budget.open(data); if (!config.box) { console.error('config.box is missing: the gateway address of your Box connector'); process.exit(2); }
  // Only counts are printed, so that names never end up in a log.
  const box = new Box(config.box); console.log(`Box through the Sprites connector: ${new URL(config.box).pathname.split('/').slice(1, 4).join('/')}`);
  const began = new Date().toISOString(), log = (m) => console.log(m), most = config.presentsPerRound || 10, book = config.showSample ? diary(data, { by: process.env.AUNTIE_BY === 'automation' ? 'herself' : 'hand', perRound: most, log }) : null;
  round({ box, config, most, book, log, aloud: config.voice?.url ? (note) => speak(script(note), config.voice) : null }).then((r) => console.log(JSON.stringify({ at: began, by: process.env.AUNTIE_BY === 'automation' ? 'herself' : 'hand', ...r, box: box.count })), (e) => { console.error('chores failed:', began, e.name, e.status || ''); process.exit(1); });
}

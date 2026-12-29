// "Be her owner for a minute": a visitor's list goes through the very same chores as the real one, but into a box that exists only in memory.
// Nothing here can reach Box, nothing is written to disk, and it is gone when the answer is sent.
import { chores } from './chores.mjs'; import { gifts, key, openLedger, closeLedger } from './ledger.mjs'; import { clean } from './honest.mjs';
export const PRACTICE = { list: 1500, ledger: 2500, body: 9000, presents: 3, whole: 45000 };

/** Has the same methods as Box, so the chores cannot tell the difference. */
export class PracticeBox {
  constructor(step = () => {}) { this.step = step; this.items = new Map(); this.next = 1; this.looked = new Set(); this.count = { foldersRead: 0, filesDownloaded: 0, filesUploaded: 0 }; }
  put(parent, name, type, data = '') { const id = String(this.next++); this.items.set(id, { parent: String(parent), name, type, data }); return id; }
  where(id) { const i = this.items.get(String(id)); return i ? [...this.where(i.parent), i.name] : []; }
  async list(folder) { this.count.foldersRead++; if (!this.looked.has(String(folder))) { this.looked.add(String(folder)); this.step('read', this.where(folder)); } return [...this.items].filter(([, i]) => i.parent === String(folder)).map(([id, i]) => ({ id, name: i.name, type: i.type, size: i.data.length })); }
  async folder(parent, name) { const hit = (await this.list(parent)).find((e) => e.type === 'folder' && e.name.toLowerCase() === name.toLowerCase()); if (hit) return hit.id; const id = this.put(parent, name, 'folder'); this.step('folder', this.where(id)); return id; }
  async read(id) { this.count.filesDownloaded++; this.step('download', this.where(id)); return this.items.get(String(id)).data; }
  async write(folder, name, data, type, known) { const id = known === undefined ? (await this.list(folder)).find((e) => e.type === 'file' && e.name.toLowerCase() === name.toLowerCase())?.id : known; if (id) this.items.get(id).data = data; const at = id || this.put(folder, name, 'file', data); this.count.filesUploaded++; this.step('upload', this.where(at)); return at; }
}
/** Checks what a visitor sent. `fresh` is how many presents she would have to write for. Null when there is nothing to do. */
export function practiceOrder(raw) {
  let d; try { d = JSON.parse(raw); } catch { return null; } if (!d || typeof d.list !== 'string') return null;
  const all = gifts('my-list.txt', d.list.slice(0, PRACTICE.list)).filter((g) => /\p{L}/u.test(g.present)), some = all.slice(0, PRACTICE.presents); if (!some.length) return null;
  const rows = typeof d.ledger === 'string' ? openLedger(d.ledger.slice(0, PRACTICE.ledger)).slice(0, 12).map((r) => ({ ...r, giver: clean(r.giver, 40), present: clean(r.present, 140), written: clean(r.written, 10) })) : [], yes = Number.isInteger(d.yes) ? rows[d.yes] : null; if (yes) yes.thanked = true;
  const done = new Set(rows.map(key)); return { some, rows, fresh: new Set(some.map(key).filter((k) => !done.has(k))).size, dropped: all.length - some.length };
}
const line = (g) => `${g.giver}: ${[g.present, ...g.truths].map((t) => (/[.!?]$/.test(t) ? t : t + '.')).join(' ')}`;
export async function practice(order, { config, emit, log, fetcher, signal, now = new Date() }) {
  const box = new PracticeBox((did, path) => emit('step', { did, path })), home = box.put(0, 'Auntie Acrylic', 'folder'), inbox = box.put(home, 'Inbox', 'folder'); box.put(home, 'Notes', 'folder'); box.put(inbox, 'my-list.txt', 'file', order.some.map(line).join('\r\n')); if (order.rows.length) box.put(home, 'Ledger.csv', 'file', closeLedger(order.rows));
  const r = await chores({ box, config: { ...config, signal }, now, most: PRACTICE.presents, log, fetcher, draw: () => ({ png: '' }), tell: (type, d) => { if (type === 'note') emit('filed', d); } }); // the browser knits the picture itself
  const file = (name) => [...box.items.values()].find((i) => i.parent === home && i.name === name).data, ledger = file('Ledger.csv');
  emit('round', { ...r, dropped: order.dropped, count: box.count, waitingText: file('Who is waiting.txt'), ledger, rows: openLedger(ledger).map(({ giver, present, written, thanked }) => ({ giver, present, written, thanked })) }); return r;
}

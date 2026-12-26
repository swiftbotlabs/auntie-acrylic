// Daily counters on disk. They hold numbers only: no names, no presents, no addresses.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
let file = null, state = null; const minute = new Map();
const today = () => new Date().toISOString().slice(0, 10);
export function open(dir) { fs.mkdirSync(dir, { recursive: true }); file = path.join(dir, 'counters.json'); state = null; fresh(); }
function fresh() { // read again every time: the page and the daily chores share this file
  if (file) try { state = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* first start */ }
  if (!state || typeof state.total !== 'object') state = { day: today(), used: {}, total: { notes: 0, lies: 0, sent: 0 } }; if (state.day !== today()) { state.day = today(); state.used = {}; } }
function save() { if (!file) return; const t = `${file}.${process.pid}.tmp`; fs.writeFileSync(t, JSON.stringify(state)); fs.renameSync(t, file); }
/** Takes one unit from a daily and a per-minute allowance. False when either is used up. */
export function spend(name, perDay = 50, perMinute = 6) {
  fresh(); const now = Date.now(), m = (minute.get(name) || []).filter((t) => now - t < 60000);
  if ((state.used[name] || 0) >= perDay || m.length >= perMinute) { minute.set(name, m); return false; }
  m.push(now); minute.set(name, m); state.used[name] = (state.used[name] || 0) + 1; save(); return true;
}
export const total = (k, n = 1) => { fresh(); state.total[k] = (state.total[k] || 0) + n; save(); };
export const totals = () => { fresh(); return { ...state.total }; };
// Visitors are told apart by a salted hash that changes with every start and is never written down.
const salt = crypto.randomBytes(16), seen = new Map();
export function visitor(address, perHour = 8) {
  const id = crypto.createHash('sha256').update(salt).update(String(address)).digest('base64').slice(0, 16), now = Date.now();
  if (seen.size > 5000) for (const [k, v] of seen) if (now - v[v.length - 1] > 3600000) seen.delete(k);
  if (seen.size > 20000) return false;
  const v = (seen.get(id) || []).filter((t) => now - t < 3600000); if (v.length >= perHour) { seen.set(id, v); return false; }
  v.push(now); seen.set(id, v); return true;
}

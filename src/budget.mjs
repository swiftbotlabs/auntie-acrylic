// Daily counters on disk. They hold numbers only: no names, no presents, no addresses.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import net from 'node:net';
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
export const used = (name) => { fresh(); return state.used[name] || 0; };
export const total = (k, n = 1) => { fresh(); state.total[k] = (state.total[k] || 0) + n; save(); };
export const totals = () => { fresh(); return { ...state.total }; };
// Visitors are told apart by a salted hash that changes with every start and is never written down.
const salt = crypto.randomBytes(16), seen = new Map();
/** One household is one visitor: a whole address for IPv4, the first 64 bits for IPv6. '' when it is no address. */
export function household(address) {
  const a = String(address || '').trim(), v = net.isIP(a); if (!v) return ''; if (v === 4) return a;
  const [l, r = ''] = a.split('%')[0].toLowerCase().split('::'), left = l ? l.split(':') : [], right = r ? r.split(':') : [], v4 = a.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i); if (v4) return v4[1];
  return [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right].slice(0, 4).map((x) => parseInt(x, 16).toString(16)).join(':');
}
const id = (address) => crypto.createHash('sha256').update(salt).update(household(address) || 'unknown').digest('base64').slice(0, 16), recent = (k) => (seen.get(k) || []).filter((t) => Date.now() - t < 3600000);
export const welcome = (address, perHour = 8, what = '') => recent(what + id(address)).length < perHour;
/** Counts a note for this visitor. Called when the work starts, so that a refusal costs nothing. */
export function served(address, what = '') { const k = what + id(address), v = recent(k); v.push(Date.now()); seen.delete(k); seen.set(k, v); if (seen.size > 5000) seen.delete(seen.keys().next().value); }

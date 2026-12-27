// What the public page may show of a round in Box: a small record that the chores write on their own disk and that is copied over from outside.
// Only for sample data (settings.showSample). Names and presents of real people do not belong on a public page.
// The record has no ids, no links and no account in it, and it is cut to these fields again wherever it is read.
import fs from 'node:fs'; import path from 'node:path'; import { clean } from './honest.mjs';
const MOST = 40000, FILE = 'morning.json', list = (x, n) => (Array.isArray(x) ? x.slice(0, n) : []), count = (x) => (Number.isInteger(x) && x >= 0 && x < 100000 ? x : 0), one = (x, ...of) => (of.includes(x) ? x : null);
const text = (x, n) => (typeof x === 'string' ? clean(x, n) : ''), when = (x) => (typeof x === 'string' && /^20\d\d-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(x) && !Number.isNaN(Date.parse(x)) ? x : null);
function sweater(s) { const chart = list(s?.chart, 24); return chart.length && chart.every((r) => typeof r === 'string' && /^[a-z.]{1,26}$/.test(r) && r.length === chart[0].length) ? { chart, label: text(s.label, 60), seed: text(s.seed, 300) } : null; }
const item = (i) => ({ giver: text(i?.giver, 40), present: text(i?.present, 140), dear: text(i?.dear, 40), lines: list(i?.lines, 5).map((l) => text(l, 200)).filter(Boolean), files: list(i?.files, 2).map((f) => text(f, 80)).filter(Boolean), sweater: sweater(i?.sweater) });
/** Known fields only, cut to length. Null when it is not a record. */
export function tidyRecord(d) {
  const state = one(d?.state, 'running', 'done', 'failed'), at = when(d?.at), by = one(d?.by, 'herself', 'hand'); if (!state || !at || !by) return null;
  const l = d.latest, latest = when(l?.at) && one(l?.by, 'herself', 'hand') ? { at: l.at, by: l.by, items: list(l.items, 10).map(item).filter((i) => i.giver && i.lines.length) } : null;
  return { state, at, by, stopped: d.stopped === true, foldersRead: count(d.foldersRead), filesDownloaded: count(d.filesDownloaded), filesUploaded: count(d.filesUploaded), left: count(d.left), perRound: count(d.perRound), latest: latest?.items.length ? latest : null,
    waiting: list(d.waiting, 30).map((w) => ({ giver: text(w?.giver, 40), present: text(w?.present, 140), since: /^20\d\d-\d\d-\d\d$/.test(w?.since) ? w.since : null })).filter((w) => w.giver && w.since) };
}
export function load(dir) { try { const f = path.join(dir, FILE); return fs.statSync(f).size > MOST ? null : tidyRecord(JSON.parse(fs.readFileSync(f, 'utf8'))); } catch { return null; } }
function save(dir, rec) { const f = path.join(dir, FILE), t = `${f}.${process.pid}.tmp`; fs.writeFileSync(t, JSON.stringify(tidyRecord(rec))); fs.renameSync(t, f); }
/** Keeps the record of one round. It is written at the start as well, so that a round that dies does not look like one that never began. */
export function diary(dir, { by, perRound, now = new Date(), log = () => {} }) {
  const old = load(dir), at = now.toISOString(), items = [], rec = { state: 'running', at, by, perRound, latest: old?.latest || null, waiting: old?.waiting || [] };
  const put = () => { try { save(dir, rec); } catch (e) { log(`the record could not be written: ${e.code || e.name}`); } }; put(); // never a reason to stop the chores
  return { tell(type, data) { if (type === 'note') { items.push(data); rec.latest = { at, by, items }; put(); } else if (type === 'waiting') rec.waiting = data; }, end(state, counts = {}) { Object.assign(rec, counts, { state }); put(); } };
}

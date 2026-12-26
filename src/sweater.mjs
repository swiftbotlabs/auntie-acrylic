import fs from 'node:fs';
import * as K from '../public/knit.js';
import { png } from './png.mjs';
const here = new URL('./', import.meta.url);
export const yarn = JSON.parse(fs.readFileSync(new URL('yarn.json', here)));
const charts = JSON.parse(fs.readFileSync(new URL('charts.json', here)));
const seg = new Intl.Segmenter('en', { granularity: 'grapheme' });
// A calendar with a 17 on it would claim a date that nobody told her, so she knits the one without numbers. And one gesture stays off her sweaters.
const INSTEAD = { '📅': '🗓', '📆': '🗓', '🥇': '🏅', '🥈': '🏅', '🥉': '🏅', '🖕': '🎁' };
/** Can this label be knitted whole, with no word cut or left out? */
export const fits = (label) => K.lines(label).join(' ') === K.plain(label);
/** First emoji in the text that we have a chart for; a wrapped present when there is none. */
export function chartFor(text) {
  for (const { segment } of seg.segment(String(text || ''))) { const c = String.fromCodePoint(segment.codePointAt(0)), ch = INSTEAD[c] || c; if (charts[ch]) return { emoji: ch, chart: trim(charts[ch].split('/')) }; }
  return { emoji: '🎁', chart: trim(charts['🎁'].split('/')) };
}
const trim = (rows) => { const n = (r) => [...r].filter((c) => c !== '.').length; let a = 0, b = rows.length; while (a < b && n(rows[a]) === 0) a++; while (b > a && n(rows[b - 1]) === 0) b--; return rows.slice(a, b); };
export function sweaterPng({ chart, label, seed }) { const p = K.plan({ chart, label, seed, yarn }); const buf = K.paint(p, yarn); K.pompoms(p, yarn, buf); K.leds(p, buf); K.eyes(p, buf); return { plan: p, png: png(buf, K.WIDTH, K.HEIGHT) }; }

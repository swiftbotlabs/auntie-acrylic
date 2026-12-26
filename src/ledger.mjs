// Reading a gift list a human typed, and keeping the ledger. Plain text in, plain CSV out, no model involved.
import { clean } from './honest.mjs';
export function csv(text) { // quotes, commas or semicolons, any line ending
  const head = text.split(/\r?\n/, 1)[0], sep = (head.match(/;/g) || []).length > (head.match(/,/g) || []).length ? ';' : ',', rows = [[]]; let cell = '', q = false;
  for (let i = 0; i < text.length; i++) { const c = text[i]; if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; } else if (c === '"' && !cell) q = true; else if (c === sep) { rows.at(-1).push(cell); cell = ''; } else if (c === '\n') { rows.at(-1).push(cell); cell = ''; rows.push([]); } else if (c !== '\r') cell += c; }
  rows.at(-1).push(cell); return rows.map((r) => r.map((x) => x.trim())).filter((r) => r.some(Boolean));
}
// A leading =, +, - or @ would run as a formula when the ledger is opened in a spreadsheet.
const quote = (s) => { let t = String(s ?? ''); if (/^[=+\-@\t]/.test(t)) t = "'" + t; return /[",;\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
export const toCsv = (rows) => rows.map((r) => r.map(quote).join(',')).join('\r\n') + '\r\n';
/** gifts.csv (giver, present, then true things) or a .txt with lines like "Aunt Carol: a singing fish. It made me laugh." */
export function gifts(name, text) {
  const out = [], add = (giver, present, truths) => { const g = { giver: clean(giver, 40), present: clean(present, 140).replace(/[.!?\s]+$/, ''), truths: truths.map((t) => clean(t, 90)).filter((t) => t.length > 2).slice(0, 4) }; if (g.giver && g.present.length > 2) out.push(g); };
  if (/\.csv$/i.test(name)) { for (const r of csv(text)) if (!/^(giver|from|who)$/i.test(r[0])) add(r[0], r[1], r.slice(2)); }
  else for (const raw of text.split(/\r?\n/)) { const line = raw.slice(0, 1000).trim(); if (line.startsWith('#')) continue; const m = line.match(/^\s*(?:[-*•]\s*)?([^:]{1,60}):\s*(.+)$/); if (!m) continue; const [present, ...truths] = m[2].split(/(?<=[.!?])\s+/); add(m[1], present, truths); }
  return out.slice(0, 200);
}
export const key = (g) => `${g.giver}|${g.present}`.toLowerCase().replace(/[^\p{L}\p{N}|]+/gu, ' ').trim();
export const HEAD = ['Giver', 'Present', 'Note written', 'Thanked (write yes)'];
export function openLedger(text) { return (text ? csv(text) : []).filter((r) => r[0] !== HEAD[0]).map((r) => ({ giver: r[0].replace(/^'(?=[=+\-@])/, ''), present: (r[1] || '').replace(/^'(?=[=+\-@])/, ''), written: r[2] || '', thanked: /^(y|yes|x|done|true|sent)\b/i.test(r[3] || '') })); }
export const closeLedger = (rows) => toCsv([HEAD, ...rows.map((r) => [r.giver, r.present, r.written, r.thanked ? 'yes' : ''])]);
export function waiting(rows, now = new Date()) {
  const open = rows.filter((r) => !r.thanked && !/^(refused|failed)$/.test(r.written)), days = (d) => Math.max(0, Math.floor((now - new Date(d + 'T00:00:00Z')) / 86400000)); if (!open.length) return 'Everybody has been thanked. Put the kettle on.\n';
  const lines = open.map((r) => { const n = days(r.written); return `- ${r.giver}, for ${r.present}: the note has been ready ${n === 0 ? 'since today' : n === 1 ? 'for 1 day' : `for ${n} days`}.`; });
  return `Still waiting for a thank-you:\n\n${lines.join('\n')}\n\nThe notes are in the folders with their names. When one is sent, write yes next to it in Ledger.csv.\n`;
}

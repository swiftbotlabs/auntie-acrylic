// What the page says about her last round in Box. It has to be true at any hour, on any day, and also when a round went wrong.
const date = (t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }), hour = (t) => new Date(t).toISOString().slice(11, 16), dayNo = (t) => Math.floor(t / 864e5), many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
/** Today's round starts at 08:00 UTC and its copy is brought over a few minutes later. Before 08:30 yesterday's is the newest there can be. */
export function roundText(m, now) {
  const at = Date.parse(m.at), ago = dayNo(now) - dayNo(at), early = now % 864e5 < 8.5 * 36e5, stamp = `${date(at)} at ${hour(at)} UTC`, out = [];
  if (ago <= 0) out.push(`This is from today, ${stamp}.`); else if (ago === 1 && early) out.push(`This is from yesterday, ${stamp}. Today's round starts at 08:00 UTC.`); else out.push(`This is not from today. The last round we have a copy of was on ${stamp}.`);
  out.push(m.by === 'herself' ? 'She woke up by herself.' : 'We started that round by hand.');
  const n = m.latest?.at === m.at ? m.latest.items.length : 0;
  if (m.state !== 'done') out.push(m.state === 'failed' ? 'It failed before she was finished.' : 'She had not finished when the copy was made.', n ? `Before that she wrote ${many(n, 'new note')}.` : '');
  else { out.push(`She read ${many(m.foldersRead, 'folder')}, downloaded ${many(m.filesDownloaded, 'file')} and uploaded ${many(m.filesUploaded, 'file')}.`, n ? `She wrote ${many(n, 'new note')}.` : 'She wrote no new note.'); if (m.stopped) out.push('Then the free models were used up for the day, and the rest has to wait.'); }
  if (m.latest && m.latest.at !== m.at) { const l = Date.parse(m.latest.at); out.push(`Below is what she wrote last, on ${date(l)} at ${hour(l)} UTC${m.latest.by === 'hand' ? ', when we started her by hand' : ''}.`); }
  const foot = [m.perRound === 1 ? 'She has a list of made-up presents and does one in each round.' : '', 'This is a saved copy, brought over once a day. The page itself cannot reach Box.'];
  return { when: out.filter(Boolean).join(' '), foot: foot.filter(Boolean).join(' ') };
}

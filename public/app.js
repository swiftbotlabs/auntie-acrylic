import * as K from '/knit.js'; import { roundText } from '/round.js';
const $ = (id) => document.getElementById(id), el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, wait = (ms) => new Promise((r) => setTimeout(r, still ? 0 : ms));
const TRUE = ['It made me laugh', 'I did not know what to say', 'They made it themselves', 'They came a long way to bring it', 'Nobody else has one', 'It is the first one I ever had'];
const BORROW = [
  { say: 'A singing fish from Aunt Carol', present: 'a singing plastic fish that you hang on the wall', giver: 'Aunt Carol', truths: ['It made me laugh', 'She drove two hours to bring it', 'It started singing at 3 am'] },
  { say: 'Loose batteries from my brother', present: 'half a kilo of loose batteries in a sock', giver: 'my brother', truths: ['I did not know what to say', 'Nobody else has one'] },
  { say: 'A mug from my boss', present: "a mug that says World's Okayest Employee", giver: 'my boss', truths: ['I did not know what to say', 'Nobody else in the office got one'] }];
const yarn = await (await fetch('/yarn.json')).json(); let shelf = { totals: {}, examples: [] }, run = 0, current = null;

/* ---- a wall, a title and some lights, all from the same yarn ---- */
function cloth(grid, colours) { // a small piece of knitting for decoration
  const w = grid[0].length, h = grid.length, full = Array.from({ length: K.ROWS }, (_, y) => Array.from({ length: K.COLS }, (_, x) => grid[y]?.[x] ?? -1));
  const buf = K.paint({ grid: full }, colours, undefined, 0, h), c = document.createElement('canvas'); c.width = K.WIDTH; c.height = K.HEIGHT; c.getContext('2d').putImageData(new ImageData(buf, K.WIDTH, K.HEIGHT), 0, 0);
  const o = document.createElement('canvas'); o.width = w * K.SW; o.height = h * K.SH; o.getContext('2d').drawImage(c, -K.PAD, -K.PAD); return o;
}
function wall() {
  const T = ['....1....', '...111...', '....1....', '...111...', '..11111..', '...111...', '..11111..', '.1111111.', '....2....'], g = Array.from({ length: 24 }, (_, y) => Array.from({ length: 24 }, (_, x) => { const s = y >= 12, c = T[(y % 12) - 1]?.[((x + (s ? 6 : 0)) % 12) - 1]; return c === '1' ? 1 : c === '2' ? 2 : 0; }));
  const big = Array.from({ length: 26 }, (_, y) => Array.from({ length: 24 }, (_, x) => g[y % 24][x]));
  const c = cloth(big, [{ hex: '#c01227' }, { hex: '#a50d20' }, { hex: '#8e0a1a' }]), o = document.createElement('canvas'); o.width = c.width; o.height = 24 * K.SH; o.getContext('2d').drawImage(c, 0, -K.SH);
  o.toBlob((b) => document.body.style.setProperty('--wall', `url(${URL.createObjectURL(b)})`));
}
function title() {
  const rows = K.word('AUNTIE ACRYLIC'), narrow = innerWidth < 640, parts = narrow ? [K.word('AUNTIE'), K.word('ACRYLIC')] : [rows], w = Math.max(...parts.map((p) => p[0].length)) + 6, g = [];
  parts.forEach((p, li) => { const off = Math.floor((w - p[0].length) / 2); if (!li) g.push(new Array(w).fill(0), new Array(w).fill(0)); for (const r of p) g.push(Array.from({ length: w }, (_, x) => (r[x - off] === '1' ? 1 + (Math.floor((x + g.length) / 2) % 3) : 0))); g.push(new Array(w).fill(0), new Array(w).fill(0)); });
  g.unshift(Array.from({ length: w }, (_, x) => 4 + (x % 2))); g.push(Array.from({ length: w }, (_, x) => 4 + (x % 2)));
  const c = cloth(g, [{ hex: '#0c7a3e' }, { hex: '#ffe21f' }, { hex: '#ffffff' }, { hex: '#ff9ec9' }, { hex: '#ff2f92' }, { hex: '#ffe21f' }]), t = $('title'); t.width = c.width; t.height = c.height; t.getContext('2d').drawImage(c, 0, 0);
}
function bulbs(on) { const c = document.createElement('canvas'); c.width = 288; c.height = 60; const x = c.getContext('2d'); x.scale(2, 2); x.strokeStyle = '#06361c'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 6); for (let i = 0; i < 4; i++) x.quadraticCurveTo(18 + i * 36, 18, 36 + i * 36, 6); x.stroke(); K.LED.forEach((l, i) => { const lit = (i % 2 === 0) === on; x.fillStyle = l; x.globalAlpha = lit ? 1 : 0.45; if (lit) { x.shadowColor = l; x.shadowBlur = 10; } x.beginPath(); x.ellipse(18 + i * 36, 19, 5, 8, 0, 0, 7); x.fill(); x.shadowBlur = 0; x.globalAlpha = 1; }); $('lights').style.backgroundImage = `url(${c.toDataURL()})`; }

/* ---- the sweater ---- */
const sw = $('sweater'), ex = $('extras'); sw.width = ex.width = K.WIDTH; sw.height = ex.height = K.HEIGHT; let look = [0.4, 0.5], timer = 0;
addEventListener('pointermove', (e) => { const b = ex.getBoundingClientRect(); if (!b.width) return; const dx = e.clientX - b.left - b.width / 2, dy = e.clientY - b.top - b.height * 0.4, d = Math.hypot(dx, dy) || 1; look = [dx / d, dy / d]; }, { passive: true });
function extras(p, t) {
  const x = ex.getContext('2d'); x.clearRect(0, 0, ex.width, ex.height);
  for (const [gx, gy, k] of p.lights) { const lit = still || (Math.floor(t / 420) + k) % 2 === 0, X = K.PAD + gx * K.SW, Y = K.PAD + gy * K.SH; if (lit) { const g = x.createRadialGradient(X, Y, 1, X, Y, 20); g.addColorStop(0, K.LED[k]); g.addColorStop(1, K.LED[k] + '00'); x.fillStyle = g; x.fillRect(X - 20, Y - 20, 40, 40); } x.fillStyle = lit ? '#fffff0' : K.LED[k]; x.beginPath(); x.arc(X, Y, lit ? 5 : 4, 0, 7); x.fill(); }
  for (const s of [-1, 1]) { const X = K.PAD + p.face[0] * K.SW + s * 25, Y = K.PAD + p.face[1] * K.SH, R = s < 0 ? 23 : 19; x.fillStyle = '#28242f'; x.beginPath(); x.arc(X, Y, R + 2, 0, 7); x.fill(); x.fillStyle = '#fcfcfa'; x.beginPath(); x.arc(X, Y, R, 0, 7); x.fill(); x.fillStyle = '#121018'; x.beginPath(); x.arc(X + look[0] * R * 0.42, Y + look[1] * R * 0.42, R * 0.52, 0, 7); x.fill(); }
}
async function knitUp(d, id) {
  const p = K.plan({ ...d, yarn }), buf = K.paint(p, yarn); K.pompoms(p, yarn, buf);
  const off = document.createElement('canvas'); off.width = K.WIDTH; off.height = K.HEIGHT; off.getContext('2d').putImageData(new ImageData(buf, K.WIDTH, K.HEIGHT), 0, 0);
  const x = sw.getContext('2d'), t0 = performance.now(), T = still ? 1 : 2600; sw.setAttribute('aria-label', `A horrible sweater with ${d.label} on the front, wearing googly eyes.`);
  await new Promise((done) => { const f = (t) => { if (id !== run) return done(); const q = Math.min(1, (t - t0) / T), y = Math.round(K.HEIGHT * (1 - q)); x.clearRect(0, 0, sw.width, sw.height); x.drawImage(off, 0, y, K.WIDTH, K.HEIGHT - y, 0, y, K.WIDTH, K.HEIGHT - y); if (q < 1) { needles(x, y, t); requestAnimationFrame(f); } else done(); }; requestAnimationFrame(f); });
  if (id !== run) return null; const loop = (t) => { if (id !== run) return; extras(p, t); if (!still) timer = requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  const names = { zigzag: 'zigzag', candy: 'candy cane', checks: 'check', dots: 'dots', argyle: 'argyle', hearts: 'hearts', trees: 'trees', stripes: 'stripes' }, [b, l, r] = p.patterns.map((n) => names[n]);
  $('care').textContent = `Front: ${b}. Left sleeve: ${l}. Right sleeve: ${r}. ${p.stitches.toLocaleString('en')} stitches in ${p.colours.slice(0, 3).join(', ')} and worse. Ugliness: ${p.ugliness} out of 100. That is the yarn, not your present.`; return { p, off };
}
function needles(x, y, t) { const a = Math.sin(t / 60) * 0.05, m = K.WIDTH / 2 + Math.sin(t / 110) * K.WIDTH * 0.32; for (const s of [-1, 1]) { x.save(); x.translate(m, y); x.rotate(s * (0.42 + a)); x.fillStyle = s < 0 ? '#c79be8' : '#7fe0b5'; x.fillRect(-5, -230, 10, 240); x.beginPath(); x.arc(0, -232, 13, 0, 7); x.fill(); x.restore(); } }
function castOn(id) { const x = sw.getContext('2d'); ex.getContext('2d').clearRect(0, 0, ex.width, ex.height); const f = (t) => { if (id !== run || current) return; x.clearRect(0, 0, sw.width, sw.height); needles(x, K.HEIGHT * 0.62, t); if (!still) requestAnimationFrame(f); }; requestAnimationFrame(f); }

/* ---- the notes ---- */
async function politely(lines, id) { const ul = $('polite').querySelector('ul'); ul.replaceChildren(); $('polite').hidden = !lines.length; const li = lines.map((l) => { const i = el('li'); i.append(el('s', l.text), el('b', l.why)); ul.append(i); return i; }); for (const i of li) { await wait(480); if (id !== run) return; i.classList.add('out'); } }
function honestly(d) {
  hush(); hearing($('hear'), d); $('dear').textContent = `Dear ${d.dear},`; const box = $('lines'); box.replaceChildren();
  for (const l of d.lines) { const b = el('button', l.text); b.type = 'button'; b.setAttribute('aria-expanded', 'false'); b.append(el('span', `You told her: ${l.proof}`)); b.onclick = () => b.setAttribute('aria-expanded', String(b.getAttribute('aria-expanded') !== 'true')); box.append(b); }
  const c = $('caught'); c.hidden = !d.caught.length; if (d.caught.length) { c.open = false; c.querySelector('summary').textContent = `${d.caught.length} more ${d.caught.length === 1 ? 'sentence' : 'sentences'} she wrote herself and pulled out again`; c.querySelector('ul').replaceChildren(...d.caught.map((k) => { const i = el('li', k.text); i.append(el('b', k.why[0].toUpperCase() + k.why.slice(1))); return i; })); }
  $('note').hidden = false;
}
/* ---- she reads it aloud, exactly as it stands there ---- */
let playing = null; const HEAR = 'Hear her read it'; function hush() { if (!playing) return; playing.audio.pause(); playing.button.textContent = HEAR; playing = null; }
/** Gives a button its note. The sound is fetched on the first press and kept until the page is closed. */
function hearing(b, d) {
  b.hidden = !d.seal; b.textContent = HEAR; b.disabled = false; let audio = null;
  b.onclick = async () => {
    if (playing?.button === b) return hush(); hush();
    if (!audio) {
      b.disabled = true; b.textContent = 'She clears her throat'; const sorry = (t) => { b.textContent = t; setTimeout(() => { if (b.textContent === t) b.textContent = HEAR; }, 5000); };
      try { const r = await fetch('/api/say', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ dear: d.dear, lines: d.lines.map((l) => l.text ?? l), seal: d.seal }) }); if (!r.ok) return sorry((await r.json().catch(() => ({}))).error || 'She has lost her voice just now'); audio = new Audio(URL.createObjectURL(await r.blob())); audio.onended = hush; }
      catch { return sorry('She has lost her voice just now'); } finally { b.disabled = false; }
    }
    audio.currentTime = 0; try { await audio.play(); playing = { audio, button: b }; b.textContent = 'Stop her'; } catch { b.textContent = 'Press once more to hear her'; } // some phones want a fresh tap for sound
  };
}
const text = (d) => `Dear ${d.dear},\n\n${d.lines.map((l) => l.text).join('\n')}\n\nEvery word of this is true.`;

async function show(events, id, savedOn, o) {
  $('saved').hidden = !savedOn; if (savedOn) $('saved').textContent = `Auntie could not write yours just now: today's free model quota is used up, or the models are down. This is a saved example from ${savedOn}, not your present.`;
  let art = null, papers = Promise.resolve(), note = null, off = null;
  for await (const e of events) {
    if (id !== run) return;
    if (e.type === 'sweater') { current = e; art = knitUp(e, id).then((r) => (off = r)); } else if (e.type === 'polite') papers = politely(e.lines, id);
    else if (e.type === 'note') { note = e; await papers; if (id !== run) return; honestly(e); } else if (e.type === 'no') { $('result').hidden = true; $('error').textContent = e.text; } else if (e.type === 'closed') return fallback(id, o);
  }
  await art; if (note && off) current = { ...current, note, off };
}
async function fallback(id, o) { const list = shelf.examples; if (!list.length) { $('result').hidden = true; $('error').textContent = 'Auntie cannot write just now. Try again later, or tomorrow.'; return; } const e = list.find((x) => x.present === o?.present) || list[Math.floor(Math.random() * list.length)]; current = null; await show((async function* () { yield* e.events; })(), id, e.savedOn); }
async function* stream(res) { const r = res.body.getReader(), d = new TextDecoder(); let s = ''; for (;;) { const { done, value } = await r.read(); s += d.decode(value || new Uint8Array(), { stream: !done }); let i; while ((i = s.indexOf('\n')) >= 0) { const l = s.slice(0, i); s = s.slice(i + 1); if (l) yield JSON.parse(l); } if (done) return; } }
async function start(o) {
  const id = ++run; current = null; $('error').textContent = ''; $('go').disabled = true; $('go').textContent = 'Knitting'; for (const k of ['polite', 'note', 'saved']) $(k).hidden = true; $('care').textContent = ''; $('result').hidden = false; castOn(id); $('result').focus({ preventScroll: true }); $('result').scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
  try { const res = await fetch('/api/knit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(o) }); if (res.status === 503) { const e = await res.json().catch(() => ({})); if (e.error === 'busy') { $('result').hidden = true; $('error').textContent = 'She has her hands full. Try again in a minute.'; } else await fallback(id, o); } else if (!res.ok) { const e = await res.json().catch(() => ({})); $('result').hidden = true; $('error').textContent = e.error || 'Dropped a stitch. Try again.'; } else await show(stream(res), id, '', o); }
  catch { if (id === run) { $('result').hidden = true; $('error').textContent = 'The line went dead. Try again.'; } }
  if (id === run) { $('go').disabled = false; $('go').textContent = 'Knit it'; if ($('error').textContent) $('form').scrollIntoView({ block: 'center' }); counts(); }
}

/* ---- buttons ---- */
const chip = (t, on) => { const l = el('label'), i = document.createElement('input'); i.type = 'checkbox'; i.value = t; i.checked = !!on; l.append(i, t); return l; };
$('truths').append(...TRUE.map((t) => chip(t)));
$('form').onsubmit = (e) => { e.preventDefault(); const t = [...$('truths').querySelectorAll(':checked')].map((i) => i.value); if ($('own').value.trim()) t.unshift($('own').value.trim()); start({ present: $('present').value, giver: $('giver').value, truths: t.slice(0, 4) }); };
$('borrow').append(...BORROW.map((b) => { const k = el('button', b.say); k.type = 'button'; k.onclick = () => { $('present').value = b.present; $('giver').value = b.giver; $('own').value = ''; $('truths').replaceChildren(...[...new Set([...b.truths, ...TRUE])].map((t) => chip(t, b.truths.includes(t)))); start(b); }; return k; }));
$('copy').onclick = async () => { if (!current?.note) return; try { await navigator.clipboard.writeText(text(current.note)); $('copy').textContent = 'Copied'; } catch { $('copy').textContent = 'Select and copy it by hand'; } setTimeout(() => ($('copy').textContent = 'Copy the note'), 2500); };
$('again').onclick = () => { hush(); run++; $('result').hidden = true; $('go').disabled = false; $('go').textContent = 'Knit it'; $('present').value = ''; $('own').value = ''; $('present').focus(); };
$('save').onclick = async () => {
  if (!current?.off) return; const { p, off } = current.off, n = current.note, W = 1200, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = W; const lines = []; x.font = '44px Hand';
  for (const s of [`Dear ${n.dear},`, ...n.lines.map((l) => l.text), 'Every word of this is true.']) { let l = ''; for (const w of s.split(' ')) { if (l && x.measureText(l + ' ' + w).width > W - 220) { lines.push(l); l = w; } else l = l ? l + ' ' + w : w; } lines.push(l, null); }
  const h = lines.reduce((a, l) => a + (l === null ? 14 : 54), 0); c.height = 40 + 767 + 30 + h + 110; x.fillStyle = '#c01227'; x.fillRect(0, 0, W, c.height); x.fillStyle = '#fbf1da'; x.fillRect(30, 30, W - 60, c.height - 60); extras(p, 0); x.drawImage(off, 0, 40, W, 767); x.drawImage(ex, 0, 40, W, 767);
  x.fillStyle = '#2a1a2e'; x.font = '44px Hand'; let y = 40 + 767 + 60; for (const l of lines) { if (l === null) y += 14; else { x.fillText(l, 110, y); y += 54; } } x.font = '26px Comic'; x.fillStyle = '#0c5a30'; x.fillText(`Knitted by Auntie Acrylic, ${location.host}`, 110, c.height - 62);
  const blob = await new Promise((r) => c.toBlob(r, 'image/png')), file = new File([blob], 'thank-you.png', { type: 'image/png' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'thank-you.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
async function counts() { try { shelf = await (await fetch('/api/shelf')).json(); const { notes = 0, lies = 0 } = shelf.totals; $('spoken').hidden = !shelf.voice; if (shelf.code) { $('code').href = shelf.code; $('code').hidden = false; } if (notes) $('counts').textContent = `${notes} ${notes === 1 ? 'note' : 'notes'} written, ${lies} lies pulled out`; } catch { /* the page works without it */ } }

/* ---- her last round in Box: a saved copy, read-only. This page has no way to reach Box. ---- */
async function morning() {
  const box = $('morning'), when = $('m-when'); let m; try { const r = await fetch('/api/morning', { signal: AbortSignal.timeout(15000) }); m = await r.json(); if (!r.ok) throw 0; } catch { m = { state: 'unreadable' }; }
  if (m.state === 'off') return; box.hidden = false; if (!m.at) { when.textContent = 'The copy of her last round cannot be read just now. Everything else on this page works without it.'; return; }
  $('m-sample').hidden = false; const words = roundText(m, Date.now()); when.textContent = words.when; $('m-foot').textContent = words.foot;
  const items = m.latest?.items || [], fresh = items.slice(-3).reverse(); if (items.length > 3) $('m-foot').prepend(`${items.length - 3} more notes from that round are not shown. `);
  $('m-notes').replaceChildren(...fresh.map((n) => filedCard(n, 'In Box')));
  const w = m.waiting, ul = $('m-waiting').querySelector('ul'); $('m-waiting').hidden = !w.length; const days = (d) => Math.max(0, Math.floor((Date.parse(m.at) - Date.parse(d + 'T00:00:00Z')) / 864e5));
  ul.replaceChildren(...w.slice(0, 3).map((p) => { const n = days(p.since); return el('li', `${p.giver}, for ${p.present} (${n ? `${n} ${n === 1 ? 'day' : 'days'}` : 'new'})`); }), ...(w.length > 3 ? [el('li', `and ${w.length - 3} more`)] : []));
}
/** One present as she files it: the sweater, the note, and where both lie. */
function filedCard(n, box) {
  const d = el('div', '', 'filed'), c = document.createElement('canvas'), card = el('div', '', 'card'); card.append(el('p', `Dear ${n.dear},`), ...n.lines.map((l) => el('p', l)), el('p', 'Every word of this is true.'));
  if (n.sweater) { c.setAttribute('role', 'img'); c.setAttribute('aria-label', `The sweater for ${n.giver}, with ${n.sweater.label} on the front.`); c.width = K.WIDTH; c.height = K.HEIGHT; paintWhenSeen(c, n.sweater); d.append(c); }
  if (n.seal) { const b = el('button'); b.type = 'button'; hearing(b, n); card.append(b); }
  d.append(card, el('p', `${box}, in the folder Notes / ${n.giver}: ${n.files.join(', ')}`, 'where')); return d;
}
async function wallOfShame() {
  try { const w = await (await fetch('/wall.json')).json(); $('w-all').replaceChildren(...w.sweaters.map((s) => { const f = el('figure'), c = document.createElement('canvas'); c.width = K.WIDTH; c.height = K.HEIGHT; c.setAttribute('role', 'img'); c.setAttribute('aria-label', `A horrible sweater: ${s.label}`); paintWhenSeen(c, s); f.append(c, el('figcaption', `${s.label[0].toUpperCase() + s.label.slice(1)}: ${s.ugliness}`)); return f; })); } catch { $('wall').hidden = true; }
}
function paintWhenSeen(c, s) { const o = new IntersectionObserver((e) => { if (!e.some((x) => x.isIntersecting)) return; o.disconnect(); const p = K.plan({ ...s, yarn }), b = K.paint(p, yarn); K.pompoms(p, yarn, b); K.leds(p, b); K.eyes(p, b); c.getContext('2d').putImageData(new ImageData(b, K.WIDTH, K.HEIGHT), 0, 0); }, { rootMargin: '200px' }); o.observe(c); }
/* ---- be her owner for a minute: the same chores, but with a box in her memory ---- */
let turn = 0; const counted = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, DID = { read: 'looked into', folder: 'made the folder', download: 'downloaded', upload: 'uploaded' };
async function rehearse(order, first) {
  const id = ++turn, steps = $('p-steps'), mine = () => id === turn, press = [$('p-go'), ...$('p-ledger').querySelectorAll('button')]; $('p-error').textContent = ''; for (const b of press) b.disabled = true;
  const fail = (t) => { $('p-error').textContent = t; if (first) $('p-out').hidden = true; for (const b of press) b.disabled = false; $('p-error').scrollIntoView({ block: 'center' }); };
  try {
    const res = await fetch('/api/practice', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(order) });
    if (!res.ok) { const e = await res.json().catch(() => ({})); return fail(e.error === 'busy' ? 'She has her hands full. Try again in a minute.' : e.error === 'closed' ? 'She has written enough for today. Come back tomorrow, pet.' : e.error || 'Dropped a stitch. Try again.'); }
    steps.replaceChildren(); $('p-out').hidden = false; if (first) { $('p-notes').replaceChildren(); $('p-end').hidden = true; } steps.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' }); let end = null;
    for await (const e of stream(res)) {
      if (!mine()) return;
      if (e.type === 'step') { const what = e.path.slice(1).join(' / '); if (!what || (e.did === 'read' && what !== 'Inbox')) continue; const li = el('li'); li.append(el('b', DID[e.did]), ` ${what}`); steps.append(li); steps.scrollTop = steps.scrollHeight; await wait(first ? 90 : 220); }
      else if (e.type === 'filed') $('p-notes').append(filedCard(e, 'In the practice box')); else if (e.type === 'round') end = e; else if (e.type === 'closed') return fail('She was cut off. Try again in a minute.');
    }
    if (!mine()) return; if (!end) return fail('The line went dead. Try again.');
    $('p-waiting').textContent = end.waitingText.trim(); const shown = $('p-notes').childElementCount;
    $('p-ledger').replaceChildren(...end.rows.map((r, i) => { const row = el('div', '', 'row'), sent = r.thanked, odd = /^(refused|failed)$/.test(r.written); row.append(el('span', `${r.giver}, ${r.present}${odd ? ': she would not write this one' : sent ? ': yes' : ''}`)); if (!sent && !odd) { const b = el('button', 'Write yes'); b.type = 'button'; b.setAttribute('aria-label', `Write yes next to ${r.giver}`); b.onclick = () => rehearse({ list: order.list, ledger: end.ledger, yes: i }, false); row.append(b); } return row; }));
    $('p-hint').hidden = !end.rows.some((r) => !r.thanked && r.written !== 'refused' && r.written !== 'failed');
    $('p-sum').textContent = [first ? '' : 'She read your yes in the ledger. Nothing was written twice.', `This round: ${counted(end.count.filesDownloaded, 'download')} and ${counted(end.count.filesUploaded, 'upload')}.`, end.stopped ? `Her free models are used up for the moment, so ${shown ? 'the rest was' : 'nothing was'} not written.`.replace('nothing was not', 'nothing was') : '', end.dropped ? `She took the first three presents, ${end.dropped} more had to stay out.` : ''].filter(Boolean).join(' ');
    $('p-end').hidden = false; $('p-go').disabled = false; if (!first) $('p-waiting').scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' });
  } catch { if (mine()) fail('The line went dead. Try again.'); }
}
$('p-form').onsubmit = (e) => { e.preventDefault(); rehearse({ list: $('p-list').value }, true); };
// Somebody who is still filling in the form should not find her asleep when they press the button.
let poked = Date.now(); $('form').addEventListener('input', () => { if (Date.now() - poked > 20000) { poked = Date.now(); counts(); } }); $('form').addEventListener('focusin', () => { if (Date.now() - poked > 20000) { poked = Date.now(); counts(); } });
wall(); title(); bulbs(true); if (!still) { let on = true; setInterval(() => { if (!document.hidden) bulbs((on = !on)); }, 700); }
addEventListener('resize', title); counts(); morning(); wallOfShame();

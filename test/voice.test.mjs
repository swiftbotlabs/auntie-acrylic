// She reads her notes aloud: only her own, only what stands there, and everything still works when the voice does not.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { server } from '../src/server.mjs'; import { script, seal, speak, readable, VOICE } from '../src/voice.mjs'; import { chores } from '../src/chores.mjs'; import { Box } from '../src/box.mjs'; import * as budget from '../src/budget.mjs'; import { config, models, writes, trusting, fakeBox } from './fakes.mjs';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'auntie-')); budget.open(dir); test.after(() => fs.rmSync(dir, { recursive: true, force: true })); VOICE.perMinute = 1000;
const voice = { url: 'http://gateway/deepgram/v1/speak', model: 'aura-2-athena-en', perDay: 1000 }, mp3 = Buffer.alloc(900, 7), llm = models({ writer: writes([]), judge: trusting }), said = [];
const sound = (answer = () => new Response(mp3, { headers: { 'content-type': 'audio/mpeg' } })) => async (u, i) => (u.startsWith(voice.url) ? (said.push({ u, body: JSON.parse(i.body), headers: i.headers }), answer()) : llm(u, i)); let who = 0;
async function up(o = {}) { const logs = [], s = server({ config: { ...config, addressHeader: 'x-who', voice, ...o.config }, examples: o.examples || [], fetcher: o.fetcher || sound(), log: (m) => logs.push(m), data: dir }); await new Promise((ok) => s.listen(0, '127.0.0.1', ok)); const u = `http://127.0.0.1:${s.address().port}`, post = (p, b, w = `10.7.0.${++who}`) => fetch(u + p, { method: 'POST', headers: { 'content-type': 'application/json', 'x-who': w }, body: typeof b === 'string' ? b : JSON.stringify(b) }); return { u, post, logs, down: () => { s.close(); s.closeAllConnections(); } }; }
const fish = { present: 'a goldfish in a bag', giver: 'Uncle Quibble', truths: ['He is dead'] }, noteOf = async (r) => (await r.text()).trim().split('\n').map(JSON.parse).find((e) => e.type === 'note'), ask = (n) => ({ dear: n.dear, lines: n.lines.map((l) => l.text ?? l), seal: n.seal });

test('she reads word for word what stands in the note, and Deepgram is told not to keep it', async () => {
  const { post, logs, down } = await up(), n = await noteOf(await post('/api/knit', fish)), r = await post('/api/say', ask(n)); assert.equal(r.status, 200); assert.equal(r.headers.get('content-type'), 'audio/mpeg'); assert.equal((await r.arrayBuffer()).byteLength, 900);
  const s = said.at(-1); assert.equal(s.body.text, 'Dear Uncle Quibble,\nThank you for the goldfish in a bag.\nHe is dead.\nEvery word of this is true.'); assert.match(s.u, /mip_opt_out=true/); assert.ok(!s.headers.authorization); down();
  const disk = fs.readdirSync(dir).map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join(); assert.ok(!/Quibble|goldfish/.test(disk + logs.join()));
});
test('nobody can make her say anything else', async () => {
  const { post, down } = await up(), n = ask(await noteOf(await post('/api/knit', fish))), before = said.length;
  for (const bad of [{ ...n, lines: ['I love it.'] }, { ...n, dear: 'Boss' }, { ...n, lines: [...n.lines, 'And I hate you.'] }, { ...n, seal: '' }, { ...n, seal: seal('x') }, { dear: 'A', lines: ['B'] }, {}, 'x', 'null', { ...n, lines: 'He is dead.' }]) assert.equal((await post('/api/say', bad)).status, 403, JSON.stringify(bad)); assert.equal(said.length, before); down();
  const long = { dear: 'A', lines: ['x'.repeat(2000)] }; assert.equal(readable(JSON.stringify({ ...long, seal: seal(script(long)) })), null);
});
test('a voice that fails costs nothing but the sound', async () => {
  for (const answer of [() => new Response('no credit', { status: 402 }), () => new Response('{}', { headers: { 'content-type': 'application/json' } }), () => new Response('', { headers: { 'content-type': 'audio/mpeg' } }), () => { throw new TypeError('gone'); }]) {
    const { post, logs, down } = await up({ fetcher: sound(answer) }), n = await noteOf(await post('/api/knit', fish)); assert.ok(n); const r = await post('/api/say', ask(n)); assert.equal(r.status, 503); assert.match((await r.json()).error, /lost her voice/); assert.ok(!/Quibble/.test(logs.join())); down(); }
});
test('without the connector there is no seal, no button and no door', async () => {
  const { u, post, down } = await up({ config: { voice: undefined }, examples: [{ present: 'x', events: [{ type: 'note', dear: 'A', lines: [{ text: 'B.' }] }] }] }), n = await noteOf(await post('/api/knit', fish)); assert.equal(n.seal, undefined); assert.equal((await post('/api/say', ask(n))).status, 405); const s = await (await fetch(u + '/api/shelf')).json(); assert.equal(s.voice, false); assert.equal(s.examples[0].events[0].seal, undefined); down();
});
test('the saved examples and the practice round can be read aloud too', async () => {
  const { u, post, down } = await up({ examples: [{ present: 'x', events: [{ type: 'note', dear: 'A', lines: [{ text: 'B.' }] }] }] }), s = await (await fetch(u + '/api/shelf')).json(); assert.equal((await post('/api/say', ask(s.examples[0].events[0]))).status, 200);
  const ev = (await (await post('/api/practice', { list: 'Uncle Quibble: a goldfish in a bag. He is dead.' })).text()).trim().split('\n').map(JSON.parse), f = ev.find((e) => e.type === 'filed'); assert.equal((await post('/api/say', ask(f))).status, 200); down();
});
test('she gets hoarse: a limit for one visitor, which leaves the notes alone', async () => {
  const { post, down } = await up(), n = ask(await noteOf(await post('/api/knit', fish, '10.6.0.1'))), codes = []; for (let i = 0; i < 14; i++) { const r = await post('/api/say', n, '10.6.0.1'); await r.arrayBuffer(); codes.push(r.status); } assert.deepEqual([codes.filter((c) => c === 200).length, codes.at(-1)], [12, 429]); assert.ok(await noteOf(await post('/api/knit', fish, '10.6.0.1'))); down();
});
test('in the morning the recording is filed next to the note, and a hoarse aunt still files her notes', async () => {
  for (const [works, files] of [[true, ['mug - note.txt', 'mug - sweater.png', 'mug - read aloud.mp3']], [false, ['mug - note.txt', 'mug - sweater.png']]]) {
    const b = fakeBox(), home = b.put('0', 'Auntie Acrylic'), log = []; let told; b.put(b.put(home, 'Inbox'), 'x.txt', 'Quibble: a mug. It made me laugh.'); const r = await chores({ box: new Box('http://gateway/box', b.fetcher), config, fetcher: llm, log: (m) => log.push(m), tell: (t, d) => { if (t === 'note') told = d; }, aloud: (n) => speak(script(n), voice, { fetcher: sound(works ? undefined : () => new Response('', { status: 500 })) }) });
    assert.equal(r.done, 1); assert.deepEqual(told.files, files); assert.equal(!!b.get('Auntie Acrylic', 'Notes', 'Quibble', 'mug - read aloud.mp3'), works); if (works) assert.equal(said.at(-1).body.text, 'Dear Quibble,\nThank you for the mug.\nIt made me laugh.\nEvery word of this is true.'); else assert.match(log.join(), /no recording this time: voice answered 500/); assert.ok(!/Quibble/.test(log.join())); }
});

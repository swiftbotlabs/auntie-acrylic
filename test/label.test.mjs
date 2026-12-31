// What a model returns besides the note: the label on the sweater, the picture, the struck-out lines, the refusal, the checker's reasons.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { knit } from '../src/agent.mjs'; import { label } from '../src/honest.mjs'; import { chartFor, fits } from '../src/sweater.mjs'; import { config, models, writes, trusting } from './fakes.mjs';
const calendar = { giver: 'Cousin Mia', present: 'a calendar for last year', truths: ['It made me laugh'] };
const run = async (input, m) => { const ev = []; const r = await knit(input, { ...config, fetcher: models({ judge: trusting, ...m }), emit: (type, d) => ev.push({ type, ...d }) }); return { r, ev, of: (t) => ev.find((e) => e.type === t) }; };
const name = (wanted, present) => label(wanted, present, fits);

test('the label never says a year, a number or a word that the visitor did not', async () => {
  for (const wanted of ['2022 CALENDAR', '2025 calendar', 'old calendar', 'last calendar', 'calendar 17', 'useless calendar', '', null, {}, ['2022']]) { const { of, r } = await run(calendar, { writer: writes([], { label: wanted }) }); assert.equal(of('sweater').label, 'calendar for last year', String(wanted)); assert.equal(r.label, 'calendar for last year'); assert.ok(!/\d/.test(of('sweater').label + of('sweater').seed)); }
  for (const [present, wanted, is] of [['half a kilo of loose batteries', '1 kg', 'loose batteries'], ['half a kilo of loose batteries', '1 kg batteries', 'loose batteries'], ['a mug with 2 handles', '2 mugs', 'mug with 2 handles'], ['two left shoes', 'three shoes', 'two left shoes'], ['a 2022 calendar', '2023 calendar', '2022 calendar'], ['a singing plastic fish', 'talking fish', 'singing plastic fish']]) assert.equal(name(wanted, present), is, wanted);
});
test('the three examples keep their labels', () => {
  for (const [present, wanted] of [['a singing plastic fish that you hang on the wall', 'singing fish'], ['half a kilo of loose batteries in a sock', 'Loose batteries'], ["a mug that says World's Okayest Employee", 'Okayest mug']]) assert.equal(name(wanted, present), wanted);
  for (const e of JSON.parse(fs.readFileSync(new URL('../src/examples.json', import.meta.url)))) { const s = e.events.find((x) => x.type === 'sweater'); assert.equal(name(s.label, e.present), s.label); }
});
test('a sweater with a reindeer may be a reindeer sweater', () => {
  for (const [present, wanted, is] of [['a sweater with a reindeer whose nose lights up', 'reindeer sweater', 'reindeer sweater'], ['a sweater with a reindeer', 'Reindeer sweater', 'Reindeer sweater'], ['a calendar with the wrong year', 'wrong calendar', 'calendar'], ['a mug with a broken handle', 'broken mug', 'mug with a broken handle'], ['a mug with 2 handles', '2 mug', 'mug with 2 handles'], ['a lamp without a cable', 'cable lamp', 'lamp without a cable']]) assert.equal(name(wanted, present), is, wanted);
});
test('a label made of the right words can still lie, and does not get through', () => {
  for (const [present, wanted, is] of [['a toy car', 'car', 'toy car'], ['a fake Rolex', 'Rolex', 'fake Rolex'], ['a picture of a dog', 'dog', 'picture of a dog'], ['a vacuum cleaner bag', 'vacuum cleaner', 'vacuum cleaner bag'], ['socks without holes', 'holes socks', 'socks without holes'], ['a mug that says I am not old', 'old mug', 'mug that says I am not old'], ['a goldfish in a bag', 'dead goldfish', 'goldfish in a bag']]) assert.equal(name(wanted, present), is, wanted);
});
test('what is knitted is whole words, and always something', () => {
  for (const p of ['a very long description of nothing in particular', 'Kugelschreiberhalterungsset', '日本の人形', 'the', '...a', 'an extraordinarily complicated multifunctional wheelbarrow', 'café mugs']) { const l = name('', p); assert.ok(l && fits(l), p); }
  assert.equal(name('', 'Kugelschreiberhalterungsset'), 'present');
});
test('no chart shows a date or a place on a podium that nobody mentioned', () => { for (const e of ['📅', '📆']) assert.equal(chartFor(e).emoji, '🗓'); for (const e of ['🥇', '🥈', '🥉']) assert.equal(chartFor(e).emoji, '🏅'); assert.equal(chartFor('🖕').emoji, '🎁'); });
test('a sentence that is true is not struck out as a lie, and a rude one is not shown', async () => {
  const { of } = await run({ ...calendar, truths: ['It made me laugh', 'I did not love it'] }, { writer: writes([], { polite: ['Thank you, the calendar made me laugh.', 'I love it!', 'What a stupid calendar.', 'I will use it daily.'] }) });
  assert.deepEqual(of('polite').lines.map((l) => l.text), ['I love it!', 'I will use it daily.']);
});
test('a refusal is in her own words, never in those of a model', async () => { const { ev } = await run(calendar, { writer: () => ({ no: 'Your cousin Mia is a thief.' }) }); assert.equal(ev.length, 1); assert.match(ev[0].text, /^She would rather not knit that one/); });
test('one model alone cannot turn a harmless present away, but a rude one stays out', async () => {
  const say = async (input) => { const log = [], ev = []; const f = models({ writer: () => ({ no: 'No.' }), judge: trusting }), g = models({ writer: writes([]), judge: trusting }); await knit(input, { writers: [...config.writers, { ...config.writers[0], name: 'other' }], checkers: config.checkers, log: (m) => log.push(m), emit: (t) => ev.push(t), fetcher: (() => { let n = 0; return (u, i) => (u.endsWith('writer') && !n++ ? f(u, i) : g(u, i)); })() }); return { ev, log: log.join() }; };
  const a = await say(calendar); assert.deepEqual(a.ev, ['sweater', 'polite', 'note']); assert.match(a.log, /would not write this one/); assert.ok(!/Mia|calendar/.test(a.log));
  assert.deepEqual((await say({ ...calendar, truths: ['He is a stupid bitch'] })).ev, ['no']);
  for (const [present, truth] of [['a goldfish in a bag', 'He is dead'], ['a candle', 'It smells of wet dog'], ['a jar of pickled eggs', 'They are disgusting']]) assert.deepEqual((await say({ giver: 'Uncle Ted', present, truths: [truth] })).ev, ['sweater', 'polite', 'note'], truth);
});
test('the reasons of the second model are only repeated when they quote the sentence', async () => {
  const w = writes([{ fact: 3, fond: 'The calendar made me laugh last year.', plain: 'I laughed.' }]), why = async (extra) => (await run(calendar, { writer: w, judge: (d) => ({ checks: d.pairs.map((p) => ({ n: p.n, extra, ok: false })) }) })).of('note').caught.map((c) => c.why).join('|');
  assert.match(await why('last year'), /did not believe "last year"/); assert.ok(!/thief/.test(await why('Mia is a thief')));
});
test('she does not say things twice', async () => {
  const eggs = { giver: 'Rosa', present: 'a jar of pickled eggs', truths: ['There are eleven of them'] };
  for (const twice of ['Thank you for the jar of pickled eggs, the jar of pickled eggs.', 'Thank you for the the jar of pickled eggs.']) { const { of } = await run(eggs, { writer: writes([{ fact: 1, fond: twice, plain: twice }]) }); assert.ok(!of('note').lines.some((l) => l.text === twice), twice); assert.ok(of('note').lines.some((l) => l.text === 'Thank you for the jar of pickled eggs.')); }
  const { of } = await run({ giver: 'Bo', present: 'a mug', truths: ['It is a mug on a mug on a mug'] }, { writer: writes([]) }); assert.ok(of('note').lines.some((l) => l.text === 'It is a mug on a mug on a mug.'), 'the words of the visitor stay');
});
test('the wall shows real sweaters, and its points are the ones the yarn gets', async () => { const { plan } = await import('../public/knit.js'), { yarn } = await import('../src/sweater.mjs'), w = JSON.parse(fs.readFileSync(new URL('../public/wall.json', import.meta.url))); assert.equal(w.sweaters.length, 6); for (const s of w.sweaters) assert.equal(plan({ ...s, yarn }).ugliness, s.ugliness, s.label); });

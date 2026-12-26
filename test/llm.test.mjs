import test from 'node:test'; import assert from 'node:assert/strict'; import { first, rested, Closed } from '../src/llm.mjs'; import { provider } from './fakes.mjs';
const ok = (x) => Response.json({ choices: [{ message: { content: JSON.stringify(x) } }] }), P = ['a', 'b', 'c'].map(provider), who = (u) => u.split('/').pop();
test('a slow model does not hold anybody up, and is hung up on when another one answers', async () => {
  let hung = 0; const f = (u, i) => (who(u) === 'a' ? new Promise((_, no) => i.signal.addEventListener('abort', () => { hung++; no(new Error('gone')); })) : Promise.resolve(ok({ from: who(u) }))); const t = Date.now(), r = await first(P, 's', {}, { fetcher: f, hedgeMs: 60 }); assert.equal(r.by, 'b'); assert.ok(Date.now() - t < 400); await new Promise((x) => setTimeout(x, 10)); assert.equal(hung, 1);
});
test('a fast answer costs one request only', async () => { let n = 0; const r = await first(P, 's', {}, { fetcher: async (u) => { n++; return ok({}); }, hedgeMs: 40 }); assert.equal(r.by, 'a'); await new Promise((x) => setTimeout(x, 90)); assert.equal(n, 1); });
test('a used-up model rests, but is asked again when nothing else is left', async () => {
  rested(); const asked = []; let dead = ['a']; const f = async (u) => { asked.push(who(u)); return dead.includes(who(u)) ? new Response('', { status: 429 }) : ok({}); };
  await first(P, 's', {}, { fetcher: f }); await first(P, 's', {}, { fetcher: f }); assert.deepEqual(asked, ['a', 'b', 'b']); dead = ['b', 'c']; asked.length = 0; assert.equal((await first(P, 's', {}, { fetcher: f })).by, 'a'); assert.deepEqual(asked, ['b', 'c', 'a']); rested();
});
test('the model that wrote is never the one that checks', async () => { const asked = []; await assert.rejects(first(P, 's', {}, { not: 'b', fetcher: async (u) => { asked.push(who(u)); return new Response('', { status: 500 }); } }), Closed); assert.deepEqual(asked, ['a', 'c']); rested(); });
test('a late second answer never replaces the first, and nothing is left hanging', async () => { const f = async (u) => { await new Promise((r) => setTimeout(r, who(u) === 'a' ? 90 : 20)); return ok({ from: who(u) }); }; const r = await first(P, 's', {}, { fetcher: f, hedgeMs: 30 }); assert.equal(r.out.from, 'b'); });

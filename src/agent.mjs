// The loop: draft, pull the lies out, check every sentence that is left, give up on the ones that cannot be proved.
import { WRITER, CHECKER } from './prompts.mjs'; import { Closed, first } from './llm.mjs'; import { clean, facts, greeting, addresses, habit, flips, insults, intrudes, label as name, newWords, receipt, remarks, same, rude, stutters, supported, tidy, touches, toYou } from './honest.mjs'; import { chartFor, fits } from './sweater.mjs';
const NO = 'She would rather not knit that one, pet. Tell her about another present.'; // by hand: nothing a model says goes out unchecked
const refuses = (out) => !!out.no && !arr(out.honest, 1).length;
const arr = (x, n) => (Array.isArray(x) ? x.slice(0, n) : []);

/** Checks {text, fact} items: code first, then a second model that did not write them. */
export async function verify(items, all, { checkers, not, giver = '', ...opts }) {
  const kept = [], pulled = [], open = [];
  for (const it of arr(items, 14)) {
    const text = tidy(toYou(clean(it?.text, 200))), n = receipt(it, all); if (!text) continue;
    const fresh = n ? newWords(text, all[n - 1], all[0]) : [];
    const why = !n ? 'no fact was given for it' : habit(text, all[n - 1], all[0]) || (n > 2 && !addresses(text, all[n - 1], giver) ? 'that was about the present, not about the giver' : '') || (fresh.length ? `nobody told her "${fresh.slice(0, 4).join(', ')}"` : '') || (n > 2 && intrudes(text, all[n - 1]) ? 'that was not you' : '') || (flips(text, n === 1 ? all[0] : all[n - 1]) ? 'it turned a yes into a no, or a no into a yes' : '') || (touches(text, all[n - 1]) ? '' : 'it wandered off from what you told me') || (stutters(text) && !stutters(all[n - 1]) ? 'she said it twice' : '');
    if (!why && same(text, all[n - 1])) kept.push({ ...it, text, fact: n }); else (why ? pulled : open).push({ ...it, text, fact: n, why });
  }
  if (!open.length) return { kept, pulled, by: null };
  let got; try { got = await first(checkers, CHECKER, { pairs: open.map((o, i) => ({ n: i + 1, sentence: o.text, fact: o.fact === 1 ? all[0] : `${all[0]} ${toYou(all[o.fact - 1])}` })) }, { ...opts, not, maxTokens: 2200, within: 6000 }); }
  catch (e) { if (e instanceof Closed) return { kept, pulled, by: null, alone: true }; throw e; } // nobody free to check: only the visitor's own sentences may go out
  const { out, by } = got;
  const verdict = new Map(arr(out.checks, 20).map((c) => [Number(c?.n), c]));
  open.forEach((o, i) => { const c = verdict.get(i + 1), extra = clean(c?.extra, 90); if (c && c.ok === true && !extra) kept.push(o); else pulled.push({ ...o, model: true, why: extra && !newWords(extra, o.text).length ? `the second reader did not believe "${extra}"` : 'the second reader was not convinced' }); });
  return { kept, pulled, by };
}

const whole = (fact) => /^(?:i|it|he|she|they|you|we|there|the|my|this|that|nobody|everybody|somebody|nothing)\s+\S+/i.test(fact); // reads like a sentence already
const thePresent = (p) => p.replace(/^(?:a|an|some|the)\s+/i, 'the '); // "half a kilo of batteries" stays as it is

/** emit(type, data) is called as the work goes on. Throws Closed when no model is available. */
export async function knit(input, { writers, checkers, emit = () => {}, log, fetcher, signal }) {
  const all = facts(input), opts = { log, fetcher, signal };
  const data = { facts: all.map((f, i) => `${i + 1}. ${f}`) }; let { out, by } = await first(writers, WRITER, data, opts);
  if (refuses(out)) { // now and then a model says no to a harmless present, so a second one is asked, unless there is an insult in it
    log?.(`${by}: would not write this one`);
    if (!insults(all.join(' '))) try { const other = await first(writers, WRITER, data, { ...opts, not: by }); if (refuses(other.out)) log?.(`${other.by}: would not write it either`); else ({ out, by } = other); } catch (e) { if (!(e instanceof Closed)) throw e; }
  }
  if (refuses(out)) { emit('no', { text: NO }); return { no: true }; }
  const label = name(out.label, input.present, fits), art = chartFor(out.emoji);
  const said = arr(out.polite, 4).map((p) => clean(p?.text ?? p, 200)).filter((t) => t && !/^thank(?:s| you)\b[^,;!]*$/i.test(t)) // a bare thank-you is no lie
    .filter((t) => !supported(t, all) && !rude(t, all.join(' '))); // and what the visitor did say is none either
  const why = remarks(said, all.slice(2)), polite = said.map((text, i) => ({ text, why: why[i] }));
  emit('sweater', { ...art, label, seed: `${label}|${art.emoji}|${input.present}` });
  emit('polite', { lines: polite });
  const pairs = arr(out.honest, 6).filter((h) => Number(h?.fact) !== 2).flatMap((h) => [{ text: h?.fond, fact: h?.fact, style: 'fond' }, { text: h?.plain, fact: h?.fact, style: 'plain' }]);
  const { kept, pulled, by: judge } = await verify(pairs, all, { ...opts, checkers, not: by, giver: input.giver });
  // One sentence per fact. A proved fond one without frills, else the visitor's own sentence, else (for a fragment) the plain one.
  const order = [...new Set([1, ...pairs.map((p) => receipt(p, all)), ...all.map((_, i) => i + 1)])].filter((n) => n && n !== 2).slice(0, 5);
  const lines = order.map((n) => { const mine = n > 2 && whole(all[n - 1]), k = kept.find((x) => x.fact === n && x.style === 'fond' && (!mine || !/[,;:.]./.test(x.text))) || (mine ? null : kept.find((x) => x.fact === n)); return { text: k ? k.text : n === 1 ? tidy(`Thank you for ${thePresent(input.present)}.`) : toYou(all[n - 1]), fact: n, proof: all[n - 1], own: !k }; });
  const caught = pulled.filter((p) => p.style === 'fond' || !kept.some((k) => k.fact === p.fact));
  const note = { dear: greeting(input.giver), lines };
  emit('note', { ...note, caught: caught.map(({ text, why }) => ({ text, why })), facts: all });
  return { note, polite, caught, label, art, by, judge };
}

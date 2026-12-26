// The rules that code decides, so that no model can talk its way past them.
export const clean = (s, max) => String(s ?? '').normalize('NFKC').replace(/[\p{Cc}\p{Cf}\p{Co}\p{Zl}\p{Zp}]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max).trim();
const words = (s) => clean(s, 2000).toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];

/** Everything Auntie knows, as numbered facts. */
export function facts({ present, giver, truths = [] }) {
  const g = giver || 'someone kind', list = [`The present is ${present}.`, `It came from ${g}.`];
  for (const t of truths) list.push(/[.!?]$/.test(t) ? t : t + '.');
  return list;
}
// Claims people make by habit. They need the same idea in the facts, whatever a model says.
const HABITS = [
  [/\b(love[ds]?|loving|ador(?:e|ed|ing)|obsessed)\b/i, /\b(love|ador|obsess)/i], [/\b(perfect(?:ly)?|exactly what|always wanted|dream(?:ed|t)? of)\b/i, /\b(perfect|exactly what|always wanted|dream)/i],
  [/\b(every ?day|daily|all the time|constantly|each morning|every (?:morning|night|evening))\b/i, /\b(every ?day|daily|all the time|constantly|morning|night|evening)\b/i],
  [/\b(can(?:'|’)?t wait|cannot wait|look(?:ing)? forward|will (?:use|wear|keep|treasure|hang|display|remember|think|enjoy|always|never)|(?:'|’)ll (?:use|wear|keep|treasure|hang|display|remember|think|enjoy|always|never)|going to)\b/i, /\b(will|going to|plan|wait|(?:'|’)ll)\b/i],
  [/\b(beautiful|gorgeous|lovely|stylish|elegant|delicious|cosy|cozy|favou?rite|thoughtful|wonderful|amazing|delight(?:ed|ful)?|thrilled|treasure)\b/i, null],
];
/** Returns the reason why a sentence breaks a hard rule, or ''. */
export function habit(sentence, allFacts) {
  const known = allFacts.join(' ');
  for (const [re, need] of HABITS) { const m = sentence.match(re); if (m && !(need ? need.test(known) : known.toLowerCase().includes(m[0].toLowerCase()))) return `"${m[0]}" is not in the facts`; }
  const nums = (s) => (s.match(/\d+/g) || []); for (const n of nums(sentence)) if (!nums(known).includes(n)) return `the number ${n} is not in the facts`;
  return '';
}
/** A sentence needs a receipt: the number of a fact that exists. */
export const receipt = (item, allFacts) => { const n = Number(item?.fact); return Number.isInteger(n) && n >= 1 && n <= allFacts.length ? n : 0; };
/** Does the text share at least one real word with the fact it points at? */
const SMALL = new Set('the a an is it its was were be been i you he she they we my your his her their this that and or but so to of in on for from with at by as me him them us not no very just too also present came'.split(' '));
export function touches(sentence, fact) { const f = new Set(words(fact).filter((w) => !SMALL.has(w)).map((w) => w.slice(0, 4))); return words(sentence).some((w) => !SMALL.has(w) && f.has(w.slice(0, 4))); }

/** Turns a fact the visitor gave us into a sentence to the giver, without a model: "She made it herself" becomes "You made it yourself." */
export function toYou(fact) {
  const m = fact.match(/^(she|he|they)\s+(\S+)([\s\S]*)$/i); if (!m) return fact;
  const verb = { is: 'are', was: 'were', has: 'have', does: 'do', "isn't": "aren't", "wasn't": "weren't", "hasn't": "haven't", "doesn't": "don't" }[m[2].toLowerCase()] || m[2];
  return `You ${verb}${m[3]}`.replace(/\b(herself|himself|themselves|themself)\b/gi, 'yourself');
}
/** "my boss" is greeted as "boss", "my aunt Carol" as "aunt Carol". */
export const greeting = (giver) => { const g = clean(giver, 30).replace(/^(?:my|our|the|a|an)\s+/i, ''); return g ? g[0].toUpperCase() + g.slice(1) : 'you'; };

// Auntie's remarks are written by hand, because the models kept inventing things in her name, and she never lies.
// Each one is true for whatever sentence it is stuck to: it only says that the visitor told her no such thing.
const REMARKS = [
  [/\b(always|for ?ever|years|dream)/i, ['Always? You never told me that, pet.', 'That is a long time to want one. You did not mention it.']],
  [/\b(every|daily|each|constantly|already|using|wearing|wear|use)\b/i, ['You never told me you use it, dear.', 'I asked what you did with it. I did not hear this.']],
  [/\b(will|can(?:'|’)?t wait|forward|cherish|treasure|forever)\b/i, ['A promise. Those unravel first.', 'I do not knit promises, pet.']],
  [/\b(exactly|perfect|needed|just what)/i, ['Perfect? Nobody said perfect.', 'I went through my notes. No "perfect" in there.']],
  [/\b(loved?|love it|ador\w+|delight\w*|thrill\w*|happy|joy|brighten\w*)\b/i, ['Love is a big word, and you did not use it.', 'Your mouth never said that to me, dear.', 'That is a feeling. You gave me none of those.']],
  [/\b(beautiful|gorgeous|lovely|stylish|unique|special|charming|wonderful|fun|amazing)/i, ['Your eyes may think so. You did not tell me.', 'Says who? Not you.']],
];
const REST = ['Nobody told me that, pet.', 'Pure polyester, that one.', 'I cannot find a single true stitch in it.', 'You said no such thing.'];
/** One remark per sentence, never the same one twice in a note. */
export function remarks(sentences) { const used = new Set(); return sentences.map((s) => { const pool = [...REMARKS.filter(([re]) => re.test(s)).flatMap(([, l]) => l), ...REST]; const r = pool.find((x) => !used.has(x)) || REST[0]; used.add(r); return r; }); }
/** A sentence that is the fact itself needs no second opinion. */
const flat = (s) => (s.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).join(' ');
export const same = (sentence, fact) => flat(sentence) === flat(toYou(fact)) || flat(sentence) === flat(fact);

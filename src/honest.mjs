// The rules that code decides, so that no model can talk its way past them.
export const clean = (s, max) => String(s ?? '').normalize('NFKC').replace(/[\p{Cc}\p{Cf}\p{Co}\p{Zl}\p{Zp}]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max).trim();
const words = (s) => clean(s, 2000).toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];

/** Everything Auntie knows, as numbered facts. */
export function facts({ present, giver, truths = [] }) {
  const g = giver || 'someone kind', list = [`The present is ${present}.`, `It came from ${g}.`];
  for (const t of truths) list.push(/[.!?]$/.test(t) ? t : t + '.');
  return list;
}
// Claims people make by habit. Each one needs the same idea in the fact it stands on, and not a denial of it.
const NOT = /\b(?:not|never|no|nobody|none|without|hardly|\w+n(?:'|’)t)\b/i;
const HABITS = [
  [/\b(?:love[ds]?|loving|ador\w+|obsessed|cherish\w*|treasur\w*|fond of)\b/i, /\b(?:love|ador|obsess|cherish|treasur|fond)/i],
  [/\b(?:perfect(?:ly)?|exactly (?:what|right)|just (?:what|right)|always wanted|dream(?:ed|t)? of|needed)\b/i, /\b(?:perfect|exactly|just what|always wanted|dream|need)/i],
  [/\b(?:(?:every|each)(?: single)? (?:day|morning|night|evening|time|week)|daily|nightly|all the time|constantly|always|forever|for ever)\b/i, /\b(?:every|each|daily|nightly|all the time|constantly|always|for ?ever)\b/i],
  [/\b(?:can(?:'|’)?t wait|cannot wait|look(?:ing)? forward|will|shall|going to|plan to|promise|(?:I|we)(?:'|’)ll)\b/i, /\b(?:will|shall|going to|plan|wait|forward|promise|(?:'|’)ll)\b/i],
  [/\b(?:beautiful|gorgeous|lovely|stylish|elegant|delicious|cosy|cozy|favou?rite|thoughtful|wonderful|amazing|delight\w*|thrilled|generous|brilliant|fantastic)\b/i, null],
];
const ABUSE = /\b(?:fat|ugly|stupid|idiot|moron|cow|pig|bitch|bastard|slut|whore|cunt|shit\w*|fuck\w*|arse\w*|asshole|dick|cock|kill|die|dead|hate[ds]?|smell[sy]?|stink\w*|stole|steal|loser|disgust\w*)\b/i;
const NUMBERS = 'two three four five six seven eight nine ten eleven twelve twenty thirty forty fifty sixty seventy eighty ninety hundred thousand million dozen half twice'.split(' ');
/** Insults to people. A dead goldfish or a smelly candle is none. */
export const insults = (text) => /\b(?:stupid|idiot|moron|bitch|bastard|slut|whore|cunt|shit\w*|fuck\w*|asshole|dick|kill\w*)\b/i.test(text);
/** Rude, and not a word the visitor used. */
export const rude = (sentence, known) => { const m = sentence.match(ABUSE); return m && !known.toLowerCase().includes(m[0].toLowerCase()) ? m[0] : ''; };
const holds = (need, m, fact) => (need ? need.test(fact) : fact.toLowerCase().includes(m.toLowerCase())) && !NOT.test(fact);
/** Returns the reason why a sentence breaks a hard rule, or ''. Everything it says must be in the fact it stands on. */
export function habit(sentence, fact, present = '') {
  const known = `${present} ${fact}`;
  for (const [re, need] of HABITS) { const m = sentence.match(re); if (m && !holds(need, m[0], fact)) return `"${m[0]}" is not in the facts`; }
  const bad = rude(sentence, known); if (bad) return `"${bad}" is not in the facts`;
  for (const n of sentence.match(/\d+/g) || []) if (!(known.match(/\d+/g) || []).includes(n)) return `the number ${n} is not in the facts`;
  const w = new Set(words(known)); for (const n of words(sentence)) if (NUMBERS.includes(n) && !w.has(n)) return `"${n}" is not in the facts`;
  return '';
}
/** True when the visitor did say so: then the usual polite sentence is no lie, and Auntie must not call it one. */
export const supported = (sentence, all) => HABITS.some(([re, need]) => { const m = sentence.match(re); return m && all.slice(2).some((f) => holds(need, m[0], f)); }) || all.some((f) => !newWords(sentence, f, all[0]).length && !flips(sentence, f));
/** A sentence needs a receipt: the number of a fact that exists. */
export const receipt = (item, allFacts) => { const n = Number(item?.fact); return Number.isInteger(n) && n >= 1 && n <= allFacts.length ? n : 0; };
/** Does the text share at least one real word with the fact it points at? */
const SMALL = new Set('the a an is it its was were be been i you he she they we my your his her their this that and or but so to of in on for from with at by as me him them us not no very just too also present came'.split(' '));
export function touches(sentence, fact) { const f = new Set(words(fact).filter((w) => !SMALL.has(w)).map((w) => w.slice(0, 4))); return words(sentence).some((w) => !SMALL.has(w) && f.has(w.slice(0, 4))); }

// "They made it" is about the giver. "They smell" is about the socks. Only plain giver's deeds are turned into "you".
const DEED = /^(she|he|they)\s+(?:(?:even|also|really|just)\s+)?(?:(?:made|knitted|knit|crocheted|sewed|sewn|built|painted|drew|carved|wrote|baked|cooked|wrapped|brought|drove|flew|walked|cycled|travell?ed|carried|sent|posted|mailed|bought|chose|picked|found|gave|remembered|spent|saved|queued|signed|engraved|framed|decorated|planted|grew|recorded|printed|typed|folded|stitched|embroidered|glued|ordered|filled|picked)\b|came (?=(?:all the|a long) way|over\b|round\b|to see|by (?:train|bus|car|bike|plane)))/i;
export const deed = (fact) => DEED.test(fact);
/** "She made it herself" becomes "You made it yourself." Anything that is not a giver's deed keeps the visitor's own words. */
export const toYou = (fact) => (deed(fact) ? fact.replace(/^(?:she|he|they)\b/i, 'You').replace(/\b(?:herself|himself|themselves|themself)\b/gi, 'yourself') : fact);
/** May this sentence say "you" about the giver? Only when its fact is about the giver. */
export const addresses = (sentence, fact, giver) => { const s = sentence.replace(/\bthank you\b/gi, ''); return !/\b(?:you|your|yours|yourself|you(?:'|’)\w+)\b/i.test(s) || deed(fact) || /\byou\b/i.test(fact) || (!!giver && fact.toLowerCase().includes(greeting(giver).toLowerCase())); };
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
export function remarks(sentences, said = []) { const used = new Set(); return sentences.map((s) => { const pool = [...REMARKS.filter(([re]) => re.test(s) && !said.some((f) => re.test(f))).flatMap(([, l]) => l), ...REST]; const r = pool.find((x) => !used.has(x)) || REST[0]; used.add(r); return r; }); }
/** A sentence that is the fact itself needs no second opinion. */
const flat = (s) => (s.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).join(' ');
export const same = (sentence, fact) => flat(sentence) === flat(toYou(fact)) || flat(sentence) === flat(fact);

// The rule that carries the promise: a sentence may only use words that the visitor used.
// Grammar is free (the list below). Every other word, praise included, must be in the fact it stands on or in the present's description.
const GRAMMAR = new Set(`a an the this that these those it its itself i me my mine myself you your yours yourself he him his she her they them their we us our who which what whose
  is am are was were be been being has have had having do does did done not no nor and or but of in on at to for from with by as into onto out up off over
  i'm it's that's you're you've i've he's she's they're there here thank thanks present presents gift`.split(/\s+/));
const FAMILIES = `make made|bring brought|drive drove driven|sing sang sung|say said|give gave given|write wrote written|buy bought|get got|come came|go went gone|send sent|know knew known|eat ate eaten|break broke broken|fall fell fallen|hang hung|hold held|tell told|think thought|find found|wear wore worn|light lit|fly flew flown|take took taken|build built|choose chose chosen|sleep slept|run ran|see saw seen|keep kept|leave left|lose lost|feel felt|begin began begun|foot feet|child children`;
const KIN = new Map(FAMILIES.split('|').flatMap((f) => { const w = f.split(' '); return w.map((x) => [x, w[0]]); }));
const tokens = (s) => clean(s, 2000).toLowerCase().replace(/[‘’]/g, "'").match(/[\p{L}\p{N}]+(?:'[\p{L}]+)*/gu) || [];
export function stem(word) {
  let w = word.replace(/'s$/, ''); if (KIN.has(w)) return KIN.get(w);
  if (w.length > 4) { if (/ies$/.test(w)) w = w.slice(0, -3) + 'y'; else if (/(?:s|x|z|ch|sh)es$/.test(w)) w = w.slice(0, -2); else if (/[^su]s$/.test(w)) w = w.slice(0, -1); if (/ing$/.test(w) && w.length > 5) w = w.slice(0, -3); else if (/ed$/.test(w)) w = w.slice(0, -2); }
  else if (/[^su]s$/.test(w) && w.length > 3) w = w.slice(0, -1);
  w = w.replace(/([^aeiouls])\1$/, '$1').replace(/e$/, ''); return KIN.get(w) || w;
}
/** Words of the sentence that the visitor never used. */
export function newWords(sentence, ...known) { const has = new Set(known.flatMap(tokens).map(stem)); return [...new Set(tokens(sentence).filter((w) => !GRAMMAR.has(w) && !has.has(stem(w))))]; }
/** "No" must stay "no": a sentence and its fact agree on whether something is denied. */
export const flips = (sentence, fact) => NOT.test(sentence) !== NOT.test(fact);
/** "the jar of eggs, the jar of eggs": true, but nobody writes like that. */
export const stutters = (sentence) => { const w = words(sentence); for (let i = 0; i + 6 <= w.length; i++) for (let j = i + 3; j + 3 <= w.length; j++) if (w[i] === w[j] && w[i + 1] === w[j + 1] && w[i + 2] === w[j + 2]) return true; return /\b(\p{L}{2,}) \1\b/iu.test(sentence); };
/** The writer may only appear in a sentence when the writer is in the fact: "You drove" must not become "I drove". */
const ME = /\b(?:i|me|my|mine|myself|i(?:'|’)\w+)\b/i;
export const intrudes = (sentence, fact) => ME.test(sentence) && !ME.test(fact);
/** "the half a kilo" is no English. */
export const tidy = (s) => s.replace(/\bthe (?=(?:half an?|an?|some|my|your|one of)\b)/gi, '').replace(/^\p{Ll}/u, (c) => c.toUpperCase());

// The name of the present, for the sweater, for file names and for screen readers. A model may suggest one; code decides.
const LEAD = new Set('a an the some my our your his her their this that these those one of'.split(' '));
const STOP = new Set('for that which who whose with without in on from to and or by at as about like into under over near because but so than when where while is are was were be has have had does did can says say saying reads reading shaped made called named it its he she they i you we'.split(' '));
const MEASURE = new Set('kilo kilos kg gram grams g pound pounds lb litre litres liter liters dozen pair pairs box boxes bag bags pack packs packet packets set bunch bottle bottles jar jars tin tins can cans lot lots load pile heap handful piece pieces roll rolls stack'.split(' '));
const KEEP = new Set('fake toy pretend imitation replica artificial mock faux empty half broken'.split(' ')); // a toy car is not a car
const number = (w) => /\p{N}/u.test(w) || NUMBERS.includes(w), low = (l) => l.map((w) => w.toLowerCase());
const spell = (s) => clean(s, 200).replace(/[‘’]/g, "'").match(/[\p{L}\p{M}\p{N}]+(?:['-][\p{L}\p{M}\p{N}]+)*/gu) || [];
/** What the present is, in the visitor's own words: "half a kilo of loose batteries in a sock" is "loose batteries". */
function thing(present) {
  let w = spell(clean(present, 200).split(/[,;:.!?()"“”–—]/).find((p) => /\p{L}/u.test(p)) || '');
  for (;;) {
    while (w.length && LEAD.has(w[0].toLowerCase())) w = w.slice(1);
    let i = w.findIndex((x, n) => n && (x.toLowerCase() === 'of' || STOP.has(x.toLowerCase()))); if (i < 0) i = w.length;
    const amount = low(w.slice(0, i)); if (w[i]?.toLowerCase() === 'of' && w[i + 1] && amount.some((x) => MEASURE.has(x)) && amount.every((x) => MEASURE.has(x) || LEAD.has(x) || x === 'half' || number(x))) { w = w.slice(i + 1); continue; }
    return { name: w.slice(0, i), whole: w };
  }
}
/** A label may use only words of the present, must name the thing itself, and never makes up a number. `fits` says whether it can be knitted whole. */
export function label(wanted, present, fits = () => true) {
  const { name, whole } = thing(present), known = low(name), head = known.at(-1), must = known.filter((w) => KEEP.has(w) || NOT.test(w));
  const looks = clean(present, 200).match(/\b(?:says|saying|reads|reading|shaped like|looks like|look like)\b\s*(.+)$/i)?.[1] || '', extra = NOT.test(looks) || /\bnothing\b/i.test(looks) ? [] : low(spell(looks)).filter((w) => !number(w) && !GRAMMAR.has(w));
  const wears = clean(present, 200).match(/\bwith an? ([\p{L}'-]+)(?:[\s,;.]+([\p{L}]+))?/u); if (wears && !number(wears[1]) && (!wears[2] || STOP.has(wears[2].toLowerCase()))) extra.push(wears[1].toLowerCase()); // a sweater with a reindeer is a reindeer sweater
  const w = spell(wanted), l = low(w), mine = l.filter((x) => known.includes(x)), order = mine.map((x) => known.indexOf(x));
  if (head && l.at(-1) === head && new Set(l).size === l.length && l.every((x) => known.includes(x) || extra.includes(x)) && order.every((n, i) => !i || n > order[i - 1]) && must.every((x) => l.includes(x)) && fits(w.join(' '))) return w.join(' ');
  if (head && fits(whole.join(' '))) return whole.join(' '); // word for word: "calendar for last year"
  for (let i = 0; i < name.length; i++) if (must.every((x) => known.indexOf(x) >= i) && fits(name.slice(i).join(' '))) return name.slice(i).join(' ');
  return 'present'; // true of every one of them
}

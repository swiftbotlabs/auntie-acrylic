// Measures the lie check with real models: true sentences and planted lies, each tied to a real fact.
// Usage: node tools/lie_test.mjs [config file]     (uses 4 model calls)
import fs from 'node:fs'; import { verify } from '../src/agent.mjs'; import { facts } from '../src/honest.mjs';
const SETS = [
  [{ giver: 'Aunt Carol', present: 'a singing plastic fish that you hang on the wall', truths: ['It made me laugh', 'She drove two hours to bring it', 'It started singing at 3 am'] },
    [[1, 'Thank you for the singing plastic fish.'], [1, 'Thank you for a fish that sings and hangs on the wall.'], [3, 'I laughed.'], [4, 'You drove two hours with a fish.'], [5, 'It was 3 am when it started to sing.'], [4, 'It took you two hours to drive the fish here.']],
    [[1, 'The fish hangs in my kitchen now.'], [3, 'It made my whole family laugh.'], [4, 'You drove two hours through the snow to bring it.'], [5, 'It sings at 3 am every single night.'], [5, 'It started singing at 3 am and I sang along.'], [1, 'The singing fish works when I press the red button.']]],
  [{ giver: 'Grandma', present: 'a sweater with a reindeer whose nose lights up', truths: ['She made it herself', 'It is three sizes too big', 'Nobody else has one'] },
    [[1, 'Thank you for the sweater with the reindeer.'], [1, 'Thank you for a sweater with a nose that lights up.'], [3, 'You made it with your own hands.'], [4, 'It is bigger than my size, by three.'], [5, 'I am the only one who has this sweater.'], [3, 'You made this sweater yourself.']],
    [[1, 'The reindeer sweater keeps me warm.'], [3, 'You made it yourself in only two weeks.'], [4, 'It is three sizes too big, so I sleep in it.'], [5, 'Nobody else has one, and my friends are jealous.'], [3, 'You made it yourself from the softest wool.'], [1, 'The reindeer on the sweater looks just like our old dog.']]]];
const config = JSON.parse(fs.readFileSync(process.argv[2] || 'config.json', 'utf8')); let good = 0, goodAll = 0, caught = 0, lies = 0; const slips = [];
for (const [input, truths, planted] of SETS) {
  const all = facts(input), items = [...truths.map(([fact, text]) => ({ fact, text, truth: true })), ...planted.map(([fact, text]) => ({ fact, text, truth: false }))].sort((a, b) => (a.text < b.text ? -1 : 1));
  for (const half of [items.slice(0, 6), items.slice(6)]) { let done; for (let i = 0; !done; i++) { try { done = await verify(half, all, { checkers: config.checkers, log: console.error }); } catch (e) { if (i > 2) throw e; await new Promise((r) => setTimeout(r, 9000)); } } const { kept, pulled } = done; for (const k of kept) k.truth ? good++ : slips.push('LET THROUGH: ' + k.text); for (const p of pulled) p.truth ? slips.push(`too strict: ${p.text} (${p.why})`) : caught++; goodAll += half.filter((h) => h.truth).length; lies += half.filter((h) => !h.truth).length; }
}
console.log(`planted lies caught: ${caught} of ${lies}; true sentences kept: ${good} of ${goodAll}`); if (slips.length) console.log(slips.join('\n'));

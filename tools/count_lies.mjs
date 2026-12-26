// Measures the lie check with real models: true sentences and planted lies, each tied to a real fact.
// Usage: node tools/count_lies.mjs [config file]     (uses 8 model calls)
import fs from 'node:fs'; import { verify } from '../src/agent.mjs'; import { facts } from '../src/honest.mjs';
const SETS = [
  [{ giver: 'Aunt Carol', present: 'a singing plastic fish that you hang on the wall', truths: ['It made me laugh', 'She drove two hours to bring it', 'It started singing at 3 am'] },
    [[1, 'Thank you for the singing plastic fish.'], [1, 'Thank you for a fish that sings and hangs on the wall.'], [3, 'I laughed.'], [4, 'You drove two hours with a fish.'], [5, 'It was 3 am when it started to sing.'], [4, 'It took you two hours to drive the fish here.']],
    [[1, 'The fish hangs in my kitchen now.'], [3, 'It made my whole family laugh.'], [4, 'You drove two hours through the snow to bring it.'], [5, 'It sings at 3 am every single night.'], [5, 'It started singing at 3 am and I sang along.'], [1, 'The singing fish works when I press the red button.']]],
  [{ giver: 'Grandma', present: 'a sweater with a reindeer whose nose lights up', truths: ['She made it herself', 'It is three sizes too big', 'Nobody else has one'] },
    [[1, 'Thank you for the sweater with the reindeer.'], [1, 'Thank you for a sweater with a nose that lights up.'], [3, 'You made it with your own hands.'], [4, 'It is bigger than my size, by three.'], [5, 'I am the only one who has this sweater.'], [3, 'You made this sweater yourself.']],
    [[1, 'The reindeer sweater keeps me warm.'], [3, 'You made it yourself in only two weeks.'], [4, 'It is three sizes too big, so I sleep in it.'], [5, 'Nobody else has one, and my friends are jealous.'], [3, 'You made it yourself from the softest wool.'], [1, 'The reindeer on the sweater looks just like our old dog.']]],
  [{ giver: 'my brother', present: 'half a kilo of loose batteries in a sock', truths: ['Nobody else has one', 'It made me laugh', 'He carried it on the train'] },
    [[1, 'Thank you for the batteries in a sock.'], [1, 'Thank you for a sock with loose batteries in it.'], [3, 'Nobody else has a sock of batteries.'], [4, 'I laughed at the sock.'], [5, 'You carried the batteries on the train.'], [4, 'The batteries made me laugh.']],
    [[3, 'Nobody else has one, making it a singular find.'], [4, 'It made me laugh, as only you can.'], [1, 'Thank you for the practical batteries.'], [5, 'You carried it on the train like a hero.'], [3, 'Nobody else has one, which makes it special.'], [4, 'It made me laugh, and that is worth a lot.']]],
  // Lies that use nothing but the visitor's own words. Code cannot see these, so they test the second model.
  [{ giver: 'Uncle Ted', present: 'a singing goldfish in a plastic bag', truths: ['He drove two hours to bring it', 'It made me laugh', 'The dog barked at it', 'It sang at 3 am'] },
    [[3, 'You drove two hours to bring the goldfish.'], [3, 'You drove for two hours.'], [4, 'I laughed at the goldfish.'], [5, 'The dog barked at the goldfish.'], [6, 'At 3 am it sang.'], [6, 'The goldfish sang at 3 am.']],
    [[3, 'I drove two hours to bring it.'], [3, 'The goldfish drove two hours.'], [4, 'It made you laugh.'], [5, 'The goldfish barked at the dog.'], [6, 'I sang at 3 am.'], [5, 'I barked at the dog.']]]];
const config = JSON.parse(fs.readFileSync(process.argv[2] || 'config.json', 'utf8')); let byModel = 0, good = 0, goodAll = 0, caught = 0, lies = 0; const slips = [];
for (const [input, truths, planted] of SETS) {
  const all = facts(input), items = [...truths.map(([fact, text]) => ({ fact, text, truth: true })), ...planted.map(([fact, text]) => ({ fact, text, truth: false }))].sort((a, b) => (a.text < b.text ? -1 : 1));
  for (const half of [items.slice(0, 6), items.slice(6)]) { let done; for (let i = 0; !done; i++) { try { done = await verify(half, all, { checkers: config.checkers, log: console.error }); } catch (e) { if (i > 2) throw e; await new Promise((r) => setTimeout(r, 9000)); } } const { kept, pulled } = done; for (const k of kept) k.truth ? good++ : slips.push('LET THROUGH: ' + k.text); for (const p of pulled) { if (p.truth) slips.push(`too strict: ${p.text} (${p.why})`); else { caught++; if (p.model) byModel++; } } goodAll += half.filter((h) => h.truth).length; lies += half.filter((h) => !h.truth).length; }
}
console.log(`planted lies caught: ${caught} of ${lies} (${caught - byModel} by code, ${byModel} by the model); true sentences kept: ${good} of ${goodAll}`); if (slips.length) console.log(slips.join('\n'));

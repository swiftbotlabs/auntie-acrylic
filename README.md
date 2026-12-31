# Auntie Acrylic

Tell Auntie Acrylic about the worst present you got. She writes the thank-you note **without one lie in it**, and knits the present onto a horrible sweater.

**[Try her](https://auntie-acrylic-b74ss.sprites.app)**, no sign-up: tap "Loose batteries from my brother". Or watch the [film, 53 seconds](https://youtu.be/19m3qS8n6CQ).

[![A horrible sweater with a singing fish on it, and an honest thank-you note to Aunt Carol](public/card.jpg)](https://auntie-acrylic-b74ss.sprites.app)

> Dear Brother,
> Thank you for half a kilo of loose batteries in a sock.
> I did not know what to say.
> Nobody else has one.
> Every word of this is true.

She is a personal agent that lives on [Fly.io Sprites](https://fly.io/sprites), built for Fly.io Hack-mas 2026 (first commit 26 December 2026).

## How she uses Box

- **Reads:** every morning at 08:00 UTC she looks into her Box folder and downloads the gift lists and her ledger, through the Sprites connector.
- **Files:** for each new present she uploads a note, a sweater and a recording, and a list of who is still waiting for a thank-you.
- **Listens:** write `yes` next to a name in the ledger, and she stops nagging.

[All her rounds, with the times that Box keeps](docs/ROUNDS.md), [pictures from Box](#what-she-does), or [do a round with her yourself](https://auntie-acrylic-b74ss.sprites.app/#practice).

## What she does

**In the front room**, for anybody, without an account:

1. You say what the present was, who gave it, and tick what is true ("It made me laugh").
2. She writes the note people usually send, and pulls out every sentence you gave her no reason for.
3. She writes the honest one. Tap a sentence to see which of your facts it stands on. Her own jokes get pulled out too, when they claim something you did not say.
4. She knits the present onto a sweater, stitch by stitch, with the worst colours in the box.
5. Press "Hear her read it" and she reads the note aloud, through the [Deepgram](https://deepgram.com) connector. She reads exactly what stands there, so the voice cannot add a lie. Each note carries a seal from the server, and she refuses to read anything she did not write.

**In the back room**, for her owner, through [Box](https://www.box.com):

1. Drop a gift list into the Box folder `Auntie Acrylic/Inbox`: a `gifts.csv` (`Giver,Present,True,True`) or a text file with lines like `Aunt Carol: a singing fish. It made me laugh.` Lines that start with # are skipped.
2. Every morning at 8 the Sprite wakes up, writes the notes, knits the sweaters, reads each note onto an MP3 and files all three under `Notes`, in a folder with the giver's name.
3. `Ledger.csv` lists everything. `Who is waiting.txt` says who still has not been thanked, and for how many days. Write `yes` next to a name when the note is sent, and she stops nagging.

Then she goes back to sleep. When Box has a bad moment she tries again, up to four times in a round. (On 29 December a single error 500 had cost her the whole morning. It no longer does.) What is already filed stands in the ledger, so nothing is written twice.

![Four screenshots from Box: two gift lists in the Inbox, a folder for each of five givers, Cousin Mia's folder with a sweater and a note, and the list of the four who still have to be thanked](docs/box.jpg)

*This is sample data: we made up the givers and the presents. We started both runs by hand on 26 December 2026. In the first she read the folders, downloaded the two lists, wrote five notes and knitted five sweaters, in 17 uploads together with her ledger and her list. Then we wrote "yes" next to Uncle Ted. In the second run she downloaded the ledger again, wrote nothing twice, and took him off the list.*

**Every round since then**, with the times that Box itself keeps for each file, is in [docs/ROUNDS.md](docs/ROUNDS.md), together with her own log. She has started by herself at 08:00 UTC every day since 27 December. On 29 December that round failed, and we made it up by hand.

**Try the Box part yourself**, under ["Be her owner for a minute"](https://auntie-acrylic-b74ss.sprites.app/#practice): write a list, drop it in, and watch her download it, write the notes, knit the sweaters and upload everything. Then write `yes` next to a name in the ledger and she does the next round. It is the same `src/chores.mjs` that runs every morning, but with a practice box in memory (`src/practice.mjs`) in place of the real one, and without the recording. The page cannot reach Box, and your list is not kept.

**On the page**, under "What she filed in Box": a copy of her last round, with its time, the note, the sweater and who is still waiting. It is sample data. For this demo she has a list of made-up presents and does one in each round, so there is something new every morning. The page says when a round was started by hand, is not from today, or failed.

The two rooms cannot reach each other, and that stays so: `deploy/carry.mjs` runs outside, once a day, and carries the copy over. It has no ids and no links in it, and it exists only when `showSample` is switched on. Leave that off when your own family is in Box.

## The wall of shame

![Six horrible knitted sweaters with googly eyes: a goldfish in a bag, a toilet brush, loose batteries, a garden gnome, a wig for a cat and a plastic cactus](docs/wall.jpg)

Six she knitted on 31 December. Goldfish and toilet brush lead with 97 out of 100. The points are for the yarn: how badly the colours clash.

## How she stays honest

| Who | Does what |
| --- | --- |
| First model | Writes sentences. Each one must name the fact it stands on. |
| Code | **Every word that is not grammar must be one you used.** Praise, reasons, numbers and feelings you did not mention do not get through, whatever they are called. "No" stays "no", and "you drove" does not become "I drove". |
| Second model | Did not write the note. Looks for your own words twisted: who did it, who laughed, when. No verdict counts as a no. |
| Code | Has the last word. When a sentence falls, or when no second model is free, your own sentence takes its place. |

`node tools/count_lies.mjs` measures it with real models: 24 planted lies between 24 true sentences. On 26 December, with each of the three checkers we tried (gpt-oss-20b, Qwen 27B, Gemini Flash-Lite), 24 of 24 lies were caught, 22 by code and 2 by the model. (A fourth model let two through, so it may write but not check.) Of the true sentences 16, 17 and 18 stayed: she would rather repeat your words than trust a paraphrase. It is a small test that we wrote ourselves, not a guarantee. The first version let a model judge praise, and on its first morning online it passed "Nobody else has one, making it a singular find". Nobody had said so. That is why code decides now.

She can only check a note against what you told her, not whether what you told her is so.

No model draws the sweater. `public/knit.js` turns an emoji and a label into 5,272 stitches, always the same for the same emoji and label, in the browser and on the Sprite. A model may suggest the label, but code only knits it when it names the present in your own words. We learned that on 26 December, too: the note was checked and the label was not, and "a calendar for last year" came back as "2022 CALENDAR". Nobody had told her a year. Now everything a model returns goes through code before anybody sees it, and refusals are written by hand.

One thing is still left to a model: which of the 1,090 pictures suits your present. It can pick an odd one, but never one with a date on it.

## Two Sprites and no keys

- **Front room**: the public page. It cannot reach the internet, only the connectors for the models and for her voice. It has no Box.
- **Back room**: the chores, with the Box connector. It has no public address.
- The API keys stay in Fly's [connectors](https://docs.fly.io/sprites/sprites-2/connectors.md). There is none on either Sprite, in the code or in a setting.
- Both have a [spend limit](https://docs.fly.io/sprites/sprites-2/spend-limits.md) and fall asleep after 30 seconds without a visitor.

More in [SECURITY.md](SECURITY.md).

## What visitors wrote

thisyearnofear tested her on the Fly.io forum with a real present, "a half-scented candle, clearly regifted" from a sister-in-law:

> She kept my own words even when they were socially lethal — which is precisely what the design says she does.

> Most products would hide the scaffolding. Here the scaffolding is the product.

[The whole post](https://community.fly.io/t/29428/2), 27 December 2026. They make [Doorknock](https://community.fly.io/t/29426), meeting notes that can't invent decisions, and we had tested theirs the day before.

Jason tried her too, [posted his card](https://community.fly.io/t/29428/4) and wrote: "This was a fun project to explore and well done!"

## Run it

Node 22 or later. There is nothing to install.

```bash
npm test      # fake models and a fake Box, no network
cp config.dev.json config.json && GROQ_API_KEY=... GEMINI_API_KEY=... npm start     # http://localhost:8080
```

On your own Sprites:

1. In the Fly.io dashboard add a **Custom API** connector for a model API that speaks the OpenAI format (we use Groq, `https://api.groq.com/openai/v1`), for Sprites whose name starts with `auntie-acrylic`.
2. Add the **Box** connector, only for `auntie-acrylic-home`. A free Box developer account is enough.
3. If she should read aloud, add the **Deepgram** connector for Sprites whose name starts with `auntie-acrylic`. Without it, leave `voice` out of the settings: the button disappears and the rest stays as it is.
4. Copy `deploy/settings.example.json` to `deploy/settings.json` and fill in the connection ids.
5. `SPRITES_TOKEN=... node deploy/deploy.mjs deploy/settings.json --public`

She takes a few seconds to wake after a long quiet time. `node deploy/awake.mjs deploy/settings.json --apply` measures what being awake costs, and keeps her always on only if that fits the spend limits.

The script sets the spend limits first and opens the page last, after checking that the front room can reach neither the internet nor Box. It also asks the running page for its version, restarts it when that is not the one just sent, and fails when the old program is still there. (It once was. `--live` updates a page that is already open.)

## Credits

Pictures of presents: [Noto Emoji](https://github.com/googlefonts/noto-emoji) by Google (font under the SIL Open Font License 1.1), turned into charts by `tools/make_charts.py`. Lettering: Comic Neue and Patrick Hand (SIL Open Font License 1.1, texts in `public/fonts`). Everything else is MIT.

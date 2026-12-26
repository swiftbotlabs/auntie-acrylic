# Auntie Acrylic

Tell Auntie Acrylic about the worst present you got. She writes the thank-you note **without one lie in it**, and knits the present onto a horrible sweater.

> Dear Brother,
> Thank you for the half a kilo of loose batteries in a sock.
> I did not know what to say.
> Nobody else has one.
> Every word of this is true.

She is a personal agent that lives on [Fly.io Sprites](https://fly.io/sprites), built for Fly.io Hack-mas 2026 (first commit 26 December 2026).

## What she does

**In the front room**, for anybody, without an account:

1. You say what the present was, who gave it, and tick what is true ("It made me laugh").
2. She writes the note people usually send, and pulls out every sentence you gave her no reason for.
3. She writes the honest one. Tap a sentence to see which of your facts it stands on. Her own jokes get pulled out too, when they claim something you did not say.
4. She knits the present onto a sweater, stitch by stitch, with the worst colours in the box.

**In the back room**, for her owner, through [Box](https://www.box.com):

1. Drop a gift list into the Box folder `Auntie Acrylic/Inbox`: a `gifts.csv` (`Giver,Present,True,True`) or a text file with lines like `Aunt Carol: a singing fish. It made me laugh.` Lines that start with # are skipped.
2. Every morning at 8 the Sprite wakes up, writes the notes, knits the sweaters and files both under `Notes`, in a folder with the giver's name.
3. `Ledger.csv` lists everything. `Who is waiting.txt` says who still has not been thanked, and for how many days. Write `yes` next to a name when the note is sent, and she stops nagging.

Then she goes back to sleep.

## How she stays honest

| Who | Does what |
| --- | --- |
| First model | Writes sentences. Each one must name the fact it stands on. |
| Code | Throws out a sentence without a real fact, with a number that is not in it, or with one of the usual polite claims (love, perfect, always wanted, every day, can't wait) unless its fact says so. A list of words, so it catches habits, not every lie. |
| Second model | Did not write the note. Compares each sentence with its fact and names the words that are not covered. No verdict counts as a no. |
| Code | Has the last word. If nothing survives, the note is built from your own words. |

`node tools/lie_test.mjs` measures it with real models: 12 planted lies between 12 true sentences. On 26 December the three checkers we tried (gpt-oss-20b, Qwen 27B, Gemini Flash-Lite) each caught 12 of 12, and kept 11, 10 and 10 of the 12 true ones, so she is rather too strict than too kind. That is a small test, not a guarantee. She can only check a note against what you told her, not whether what you told her is so.

No model draws the sweater. A model picks the emoji and the label, and `public/knit.js` turns them into 5,272 stitches, always the same for the same present, in the browser and on the Sprite.

## Two Sprites and no keys

- **Front room**: the public page. It cannot reach the internet, only the model connectors. It has no Box.
- **Back room**: the chores, with the Box connector. It has no public address.
- The API keys stay in Fly's [connectors](https://docs.fly.io/sprites/sprites-2/connectors.md). There is none on either Sprite, in the code or in a setting.
- Both have a [spend limit](https://docs.fly.io/sprites/sprites-2/spend-limits.md) and fall asleep after 30 seconds without a visitor.

More in [SECURITY.md](SECURITY.md).

## Run it

Node 22 or later. There is nothing to install.

```bash
npm test      # fake models and a fake Box, no network
cp config.dev.json config.json && GROQ_API_KEY=... GEMINI_API_KEY=... npm start     # http://localhost:8080
```

On your own Sprites:

1. In the Fly.io dashboard add a **Custom API** connector for a model API that speaks the OpenAI format (we use Groq, `https://api.groq.com/openai/v1`), for Sprites whose name starts with `auntie-acrylic`.
2. Add the **Box** connector, only for `auntie-acrylic-home`. A free Box developer account is enough.
3. Copy `deploy/settings.example.json` to `deploy/settings.json` and fill in the two connection ids.
4. `SPRITES_TOKEN=... node deploy/deploy.mjs deploy/settings.json --public`

The script sets the spend limits first and opens the page last, after checking that the front room can reach neither the internet nor Box.

## Credits

Pictures of presents: [Noto Emoji](https://github.com/googlefonts/noto-emoji) by Google (font under the SIL Open Font License 1.1), turned into charts by `tools/make_charts.py`. Lettering: Comic Neue and Patrick Hand (SIL Open Font License 1.1, texts in `public/fonts`). Everything else is MIT.

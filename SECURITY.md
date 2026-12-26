# Security

Strangers type into a page that talks to a language model. This is what limits the damage.

- **The model has nothing to give away.** It gets no tools, no files, no secrets and no conversation, only a numbered list of facts as JSON in the user message. Its answer is parsed, cut to length and shown as text, never as HTML and never as a command.
- **No keys on the Sprite.** Model and Box credentials sit in Fly.io connectors.
- **Two rooms.** The Box connector allows only the back-room Sprite, which has no public address. The front room has an outbound policy that denies every domain.
- **The page can serve only what is in `public/`**, the list of yarns and the saved examples, read into memory at the start. There is no file lookup by request.
- **Limits:** 2 kB per request, 15 notes per household and hour (kept in memory, so a restart forgets them), 20 a minute and 600 a day for everyone, 3 at once, 25 seconds per note, a daily quota per model and Sprite, and a monthly spend limit on each Sprite. A connection that stops reading is closed after 30 seconds. When no model answers, the page shows a saved example and says so.
- **Nothing is kept about visitors.** Presents, names and notes are neither stored nor logged. Visitors are told apart by a hash with a salt that changes at every start and stays in memory. Only totals are written to disk. The model provider sees the text while it answers.
- **Box:** the code can list, read and write files. It contains no delete and no sharing call. Gift lists are treated as data, file names are cleaned, and cells that a spreadsheet would run as a formula are defused.

Found something? Please open an issue without the details, and we will get in touch.

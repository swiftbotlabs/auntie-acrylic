# Security

Strangers type into a page that talks to a language model. This is what limits the damage.

- **The model has nothing to give away.** It gets no tools, no files, no secrets and no conversation, only a numbered list of facts as JSON in the user message. Its answer is parsed, cut to length and shown as text, never as HTML and never as a command.
- **No keys on the Sprite.** Model and Box credentials sit in Fly.io connectors.
- **Two rooms.** The Box connector allows only the back-room Sprite, which has no public address. The front room has an outbound policy that denies every domain.
- **The page can serve only what is in `public/`**, the list of yarns and the saved examples, read into memory at the start, and the copy of her last round. There is no file lookup by request.
- **The panel "What she filed in Box" is a saved file, not a connection.** The back room writes a small record of its round, a script outside carries it over once a day, and both ends cut it to known fields: no Box ids, links or account. It is off unless `showSample` is set, and meant for made-up presents only.
- **Her voice only says what she wrote.** Each note is sealed with a key that is made at every start and never leaves memory. `/api/say` reads a text aloud only with its seal, at most 12 times an hour for one household and 150 times a day. The text goes to Deepgram with `mip_opt_out=true`, which asks them to keep it only as long as the request takes. The key sits in the connector.
- **The practice box is not Box.** "Be her owner for a minute" runs the chores against a few objects in memory, up to three presents a time, counted against the same limits as single notes. Nothing of it is written to disk or logged, and there is no code path from it to a connector other than the models.
- **Limits:** 2 kB per request, 15 notes per household and hour (kept in memory, so a restart forgets them), 20 a minute and 600 a day for everyone, 3 at once, 25 seconds per note, a daily quota per model and Sprite, and a monthly spend limit on each Sprite. A connection that stops reading is closed after 30 seconds. When no model answers, the page shows a saved example and says so.
- **Nothing is kept about visitors.** Presents, names and notes are neither stored nor logged. Visitors are told apart by a hash with a salt that changes at every start and stays in memory. Only totals are written to disk. The model provider sees the text while it answers.
- **Box:** the code can list, read and write files. It contains no delete and no sharing call. Gift lists are treated as data, file names are cleaned, and cells that a spreadsheet would run as a formula are defused.

Found something? Please open an issue without the details, and we will get in touch.

# What she filed in Box, and when

Written by `deploy/rounds.mjs` on 2026-12-31 08:23 UTC. The names and times come from Box itself (`created_at` of each file), not from us. It is sample data: we made up the givers and the presents.

| Day | First file, UTC | Started | Files under Notes |
| --- | --- | --- | --- |
| 2026-12-26 | 17:24:51 | by hand | Cousin Mia: calendar - note.txt, calendar - sweater.png<br>Aunt Carol: plastic fish - note.txt, plastic fish - sweater.png<br>My brother: loose batteries - note.txt, loose batteries - sweater.png<br>Grandma: sweater - note.txt, sweater - sweater.png<br>Uncle Ted: goldfish - note.txt, goldfish - sweater.png |
| 2026-12-27 | 09:03:14 | by hand | Neighbour Bert: garden gnome - note.txt, garden gnome - sweater.png |
| 2026-12-28 | 08:00:09 | automation, 08:00 | Cousin Leo: left glove - note.txt, left glove - sweater.png |
| 2026-12-29 | 08:18:45 | by hand | Great-aunt Olive: cookbook - note.txt, cookbook - sweater.png |
| 2026-12-29 | 08:34:07 | by hand | Uncle Frank: trout tie - note.txt, trout tie - sweater.png |
| 2026-12-30 | 03:06:59 | by hand | Neighbour Rosa: pickled eggs - note.txt, pickled eggs - sweater.png |
| 2026-12-30 | 08:00:08 | automation, 08:00 | Cousin Nina: wig for a cat - note.txt, wig for a cat - sweater.png |
| 2026-12-30 | 11:13:43 | by hand | Grandpa Joe: flashlight - note.txt, flashlight - sweater.png, flashlight - read aloud.mp3 |
| 2026-12-31 | 08:00:09 | automation, 08:00 | Aunt Gerda: scarf - note.txt, scarf - sweater.png, scarf - read aloud.mp3 |
| 2026-12-31 | 08:19:09 | by hand | Uncle Paul: singing brush - note.txt, singing brush - sweater.png, singing brush - read aloud.mp3 |

A round without a new present files no note, so it is not in this table.

## Her own log of the 08:00 rounds

The automation was made on 2026-12-26 05:05 UTC. Since then there have been 6 mornings, and the log has 6 lines. We only wrote the day in front of each. `foldersRead`, `filesDownloaded` and `filesUploaded` are calls through the Box connector.

```
2026-12-26  {"done":0,"left":0,"waiting":4,"refused":0,"failed":0,"stopped":false}
2026-12-27  {"done":0,"left":0,"waiting":4,"refused":0,"failed":0,"stopped":false,"box":{"foldersRead":5,"filesDownloaded":3,"filesUploaded":1}}
2026-12-28  {"done":1,"left":14,"waiting":6,"refused":0,"failed":0,"stopped":false,"box":{"foldersRead":7,"filesDownloaded":4,"filesUploaded":4}}
2026-12-29  chores failed: Error 500
2026-12-30  {"done":1,"left":10,"waiting":10,"refused":0,"failed":0,"stopped":false,"tries":1,"box":{"foldersRead":7,"filesDownloaded":4,"filesUploaded":4}}
2026-12-31  {"done":1,"left":8,"waiting":12,"refused":0,"failed":0,"stopped":false,"tries":1,"box":{"foldersRead":7,"filesDownloaded":4,"filesUploaded":5}}
```

The automation `0 8 * * *` (UTC) last started at 2026-12-31T08:00:00Z and ended with code 0.

## The folder in Box, 31 December

![The folder Notes in Box with fourteen folders, one for each giver](box-notes.png)

# STATUS (14:25) · last tag demo-ok-11 · pipeline below is the plan; new ideas go to IDEAS.md, not into the pipeline

Done: engine + tests (18), English tool UI, editor, story player + palette, share card, reward QR, jury QR, 3D phone,
Wrap package / CSV / settings export (engine), README, docs/FORMAT.md, MCP server (4 tools),
embed kit (demo-ok-2), owner visual pass (demo-ok-3), slide constructor: blocks, flat drag/resize, 3D, example values (demo-ok-4), half/half layout + equal 3D/flat screen (demo-ok-5), persistent 3D + bigger phone (demo-ok-6).

## Pipeline (one step at a time; each ends with a browser check + commit + tag)
| # | Step | Who | Target | Done when |
|---|---|---|---|---|
| P1 DONE | Workspace: Wraps list, tabs, export/import wired to the real engine | Codex 013 + Claude integrates | 12:40 | New Wrap -> export JSON/CSV -> import works in browser |
| P2 | FIRST DEPLOY: tag demo-ok-1, Ivan deploys to Netlify, test on phone | Claude tags, Ivan deploys | 13:00 | public link opens Lotte on a phone |
| P3 | Slide look: Ivan picks A/B/C from the canvas, applied to player + share card | Codex | 13:45 | all 8 slides match the pick, no clipping, phone check |
| P4 | Robustness pass: bad CSV, missing columns, 1 customer, big file, empty states | Claude | 14:30 | every error says what to do; no blank screens |
| P5 | Demo prep: video recording (#/showcase + real flow), pitch text, final deploy demo-ok-N | Ivan + Claude | 15:30 | video recorded, link live |
| -- | 15:30 feature freeze · 15:50 stop building | | | |

Doing: nothing queued. Constructor v3 (General data tab, backgrounds, audio, shapes, charts, snapping, animations, transitions, slide formulas) = demo-ok-11, pushed to GitHub.
Known issues: none open. Not yet tested on a real phone.

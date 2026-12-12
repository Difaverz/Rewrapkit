# Zero To Demo, 12 December 2026: battle plan

Product: **Wrapped voor elke zaak**. A business uploads a CSV of its customer activity, and every customer gets a
Spotify-Wrapped-style year in review, a story image to share, and a reward with a QR code.
Team: Ivan (owner, presenter, tester), Claude Code (lead engineer), Codex (executor via MCP).

---

## 0. TL;DR

- Tonight: run checklist section 3 (about 60 minutes). No app code tonight.
- 09:30: listen to the rules and ask the two questions in section 4.
- 10:00: paste the start prompt (section 6) into Claude Code. Then build as fast as possible, in the order of
  section 5, and keep polishing until the end.
- Safety net: every tested version gets a git tag and is deployed. The live link is always the last tested version.
- 15:50: stop building, no matter what. Pitch in Dutch: section 10. Practise it out loud tonight, 3 times.

## 1. What wins (what we know and what we assume)

Known (zerotodemo.com): build 10:00 to 16:00, ten finalists, 2-minute demo, jury picks winners, no theme, Lovable
credits given, other AI tools allowed, "thinking and sketching beforehand: yes; hacking starts at 10:00".
Unknown: judging criteria and how the ten finalists are chosen (probably a quick table round at about 16:00).
Assumption: a working, beautiful, instantly understandable demo beats an ambitious one that breaks.
So: a working deployed link as early as possible, polish after that, and a 30-second table pitch ready at 16:00.

## 2. Rules: what is prepared vs built today

Prepared tonight (allowed: planning and sketching): this plan, AGENTS.md/CLAUDE.md (instructions), permission
configs, three fictional demo CSVs, one royalty-free music file, the pitch.
Built today from 10:00: all application code. `git init` and the first commit happen at 10:00, so the git history
proves it. If anyone asks: "Plan, testdata en pitch heb ik vooraf voorbereid; alle code is vandaag geschreven."

## 3. Tonight checklist (Windows)

Use PowerShell. Tick each box.

1. [ ] `node -v` shows v20.19 or higher (v22 or v24 LTS is safest). If older, install the LTS from nodejs.org.
2. [ ] `git --version` works. If not, install Git for Windows (Claude Code then gets its Bash tool).
3. [ ] `claude --version` works. Run `claude auth status --text`; if the sign-in is expired, run `claude auth login`.
4. [ ] `codex --version` works and you're logged in. Test in an empty temp folder:
       `codex exec --skip-git-repo-check "Reply with the word hi"` should answer "hi".
5. [ ] Connect Codex to Claude Code (once, for all projects):
       `claude mcp add --scope user codex -- codex mcp-server`
       then `claude mcp list` should show `codex ... Connected`.
       If it shows Failed: `claude mcp remove codex` and try `claude mcp add --scope user codex -- cmd /c codex mcp-server`.
6. [ ] End-to-end test in a scratch folder (NOT the project folder):
       `mkdir C:\temp\mcptest; cd C:\temp\mcptest; git init; claude --permission-mode auto`
       Prompt: *Use the codex MCP tool with sandbox workspace-write and approval-policy never to create hello.txt
       containing "hi" in this folder, then show me the file.*
       If hello.txt appears, the whole pipeline works. Exit with `/exit` and delete the folder in Explorer.
7. [ ] Create `C:\Users\Ivan\zero-to-demo` and unzip the package into it. Expected content:
       `PLAN.md  AGENTS.md  CLAUDE.md  .claude\settings.json  .codex\config.toml  data\*.csv` (3 CSVs).
       Do NOT run `git init` tonight.
8. [ ] Music (optional but strong): pixabay.com/music, an upbeat 1 to 2 minute track, download, rename to
       `music.mp3`, put it at `zero-to-demo\public\music.mp3`. Pixabay's licence allows free use without attribution.
9. [ ] Accounts: create a free Netlify account (for deploying) and a Lovable account (the organisers asked
       participants to create an account for their build tool beforehand). Find out how the Codex credits arrive
       (ChatGPT login or API key) so it costs no time tomorrow.
10. [ ] Read section 10 out loud 3 times with a timer. Target: 1:50.
11. [ ] Pack: laptop, laptop charger, phone plus charger, phone hotspot as Wi-Fi backup. Sleep before 00:30.

## 4. Morning

- Arrive 09:00, sit near a power socket, connect Wi-Fi, open two terminals in the project folder.
- At the rules talk (09:30), ask: *"Hoe worden de finalisten gekozen, en op welke criteria?"* and
  *"Mogen we een plan en testdata meebrengen, zolang alle code vandaag geschreven wordt?"*
  If prepared test data isn't allowed, delete `data/` and let Codex generate the demo CSVs at 10:00 from AGENTS.md section 9.

## 5. Build order (no timeline: as fast as possible, polish until 15:50)

Work straight through in this order. Start the next step the moment the previous one passes its check.
Parallel work: split by workstream (AGENTS.md section 12) so several Codex agents (via codex-bridge) work at once.
Claude writes `src/engine/types.ts` first so everyone codes against the same contract.

| Step | What | Done when |
|---|---|---|
| M0 setup | `git init` + first commit of prepared files; Codex writes the Vite React-TS skeleton by hand (folder isn't empty, so no create-vite); Claude runs `npm install`; Ivan runs `codex` once (accept trust), then `npm run dev` | `npm run build` passes; page shows in the browser |
| M1 engine + shell (parallel) | A = engine (parse, detect, normalize, stats, copy) + tests; B = upload screen, styles, hash routes, example buttons | `npx vitest run` passes all AGENTS.md section 9 tests |
| M2 owner flow | mapping screen (pre-filled) + settings + customer list | the three example buttons each give a correct customer list |
| M3 player | slides 1 to 6, progress bars, tap/keys, auto-advance, animations, Start tap, music | Lotte, Jonas, Emma show the right persona; works on the phone |
| **FIRST DEPLOY** | tag `demo-ok-1`, deploy (section 8) | public link works on the phone |
| U1 jury QR | "Scan maar mee" QR on the upload screen that opens Lotte's Wrapped (`#/wrap/demo`) on the judges' phones | scanning opens Lotte's Wrapped |
| U2 share + reward | share image 1080x1920 (share/download) + reward slide with QR + reward route | PNG looks right; reward QR opens the reward page |
| U3 lite editor | "WordPress vibes": business toggles slides, edits texts with `{variables}`, logo, colour, reward; live preview | changes show instantly in the preview |
| U4 MCP server | local MCP server in `mcp/` reusing the engine: `analyze_customers`, `list_top_customers`, `get_customer_wrap` | Claude Code calls the tools; Lotte = 118 |
| U5 polish | gradients, type, transitions, projector check | looks great at 3 metres |

**Safety-net rule (replaces a code freeze):** after every step that passes its check: commit, tag
(`demo-ok-1`, `demo-ok-2`, ...), deploy. Experiments happen locally on top; if something breaks, go back with
`git checkout demo-ok-N`. The live link is always the last tested version, and the table round and finals run
from that link. **15:50: stop building**, open the tabs, breathe, rehearse once.

## 6. Start prompts

**Terminal 1 (10:00), start Claude Code in the project folder:** `claude --permission-mode auto`
Accept the trust dialog (it lists the allow rules from `.claude/settings.json`). Then paste:

> It's 10:00, the hackathon has started. Read CLAUDE.md, AGENTS.md and PLAN.md. Start M0 now: run `git init`
> and commit the existing files as "M0: plan and test data (prepared before 10:00)". Then have Codex create the
> Vite + React + TypeScript skeleton by hand in this folder (no create-vite: the folder isn't empty), run
> `npm install` yourself, and verify `npm run build`. Then start M1 as two parallel Codex tasks (A: engine +
> tests, B: upload screen + styles + routes) via codex-bridge, split by AGENTS.md section 12 workstreams. There is no timeline: work as fast as possible through PLAN.md
> section 5, apply the safety-net rule after every step, keep STATUS.md updated and report after each step.

**Terminal 2:** first `codex` (accept trust, then `/exit` or Ctrl+C), then after M0: `npm run dev`
and open the shown localhost URL in the browser. Keep it running all day.

**If Claude hits its usage limit:** run `codex` in terminal 1 and say: *"Read AGENTS.md, PLAN.md and STATUS.md.
Continue with the next unfinished step."* Codex reads AGENTS.md automatically.

**Last-resort fallback (Lovable):** paste AGENTS.md sections 1, 6, 7, 8 and 10 into Lovable with:
*"Build this app exactly. Client-side only, Dutch UI."*

## 7. What you check after each step (2 minutes each)

- M1: click each example button; there are no errors; Claude reports that the tests pass.
- M2: the webshop example shows `Dries Jacobs` near the top with 35 orders; the mapping for simracing chose
  `price` as amount, not `minutes`.
- M3: Lotte Peeters = 118 keer, favoriet Spinning, juni, vroege vogel, Nummer 1. Jonas Claes = nachtuil.
  Emma Wouters = weekendstrijder. Test on your phone via the deployed link (first deploy).
- U2: "Deel als story" on the phone opens the share sheet; on the laptop it downloads a PNG. Scan the QR with your phone.
- U3: projector test if possible (or set the browser to full screen and step back 3 metres).

## 8. Deploy (Netlify, about 2 minutes)

1. Claude runs `npm run build`, which creates the `dist` folder.
2. Logged in at app.netlify.com, open app.netlify.com/drop and drag the `dist` folder onto the page.
   Being logged in matters: anonymous drops are deleted within an hour unless claimed.
3. Copy the `....netlify.app` URL and open it on your phone. Hash routes need no redirect config.
4. Redeploy: build again and drag the new `dist` onto the site's Deploys tab.
Backup if the Wi-Fi dies: `npm run preview` and demo on localhost.

## 9. Demo script (what the jury sees, 70 seconds of the 2 minutes)

1. Upload screen (already open, full screen). Say the problem line.
2. Click "Sportschool" (or drag `demo-gym-checkins.csv` in, which looks more real): the mapping screen shows the
   auto-detected columns. Type business name "FitClub Demer", keep the default reward, click "Klopt dit? Ga verder".
3. Customer list: click Lotte Peeters, then "Bekijk Wrapped". Tap Start (music starts).
4. Tap through: 118 keer → Spinning → vroege vogel → juni → Nummer 1 → cadeau + QR → deelkaart.
5. Tap "Deel als story" (on the phone the share sheet opens; that's the strongest moment).
6. Show the jury QR: "Scan maar mee" so the judges open a Wrapped on their own phones.
7. Editor: change one text live ("Elke zaak maakt haar eigen Wrapped").
8. If there's time: MCP in Claude Code ("Maak een Wrapped voor mijn sportschool"). Say "AI-ready", don't overclaim.
Tabs ready: app upload screen, editor, Claude Code with the MCP tool, backup video (record it at 15:50 from the deployed link). Phone: deployed link open on Lotte's Wrapped.

## 10. Pitch (Dutch)

### 2 minutes (finals)

**[0:00 Hook]** "Wie heeft deze week zijn Spotify Wrapped bekeken? … Spotify bereikte vorig jaar met Wrapped
200 miljoen mensen in één dag. En die mensen maakten gratis reclame door hun Wrapped te delen."

**[0:15 Probleem]** "Spotify heeft daar honderden mensen voor. De sportschool, de padelclub of de webshop om de
hoek heeft dat niet. Maar ze hebben wél iets anders: een klantenbestand."

**[0:30 Demo]** (put the jury QR on screen: "Scan maar mee.") "Kijk. Dit is de export van een sportschool, gewoon een CSV. Ik sleep hem erin… De kolommen worden
automatisch herkend. Elke klant krijgt nu zijn eigen jaaroverzicht. Lotte bijvoorbeeld: 118 keer, haar favoriet is
spinning, ze is een echte vroege vogel, en ze is nummer één van de club. Op het einde krijgt ze een cadeau,
met QR-code. En met één tik deelt ze het als Instagram-story. Belangrijk: de data verlaat de browser niet."

**[1:20 Business]** "Dit werkt voor elke zaak die haar klanten kent: sportscholen, clubs, kappers met een
boekingssysteem, webshops, klantenkaarten. Wij denken aan 29 euro per maand, of een pakket voor december."

**[1:35 Visie]** "Vandaag is het een Wrapped. Maar eigenlijk bouwen we iets groters: een motor die van elk
klantenbestand persoonlijke marketing maakt, voor elke kleine zaak. En AI-assistenten kunnen hem rechtstreeks
gebruiken via MCP."

**[1:50 Slot]** "Grote merken bouwen hun Wrapped van nul. Wij maken er één CSV-upload van. Dank u wel."

### 30 seconds (table round)

"Spotify Wrapped, maar voor elke lokale zaak. Je uploadt je klantenbestand, elke klant krijgt automatisch zijn
eigen jaaroverzicht, met een cadeau en een story om te delen. Je klanten maken zo gratis reclame voor je.
Kijk: dit is Lotte van de sportschool." (show her Wrapped on the phone)

### Likely questions

- **"Bestaat dit al?"** "Grote apps bouwen het zelf. Storyly verkoopt het aan grote merken, vanaf ongeveer 600 dollar
  per maand. PushPress doet het enkel voor sportscholen op hun eigen software. Voor de kleine zaak met een
  CSV-export bestaat er niets eenvoudigs."
- **"Hebben kleine zaken die data wel?"** "Niet allemaal: een café met anonieme betalingen niet. Maar elke zaak met
  leden, boekingen, een webshop of een klantenkaart wel, en die systemen kunnen exporteren naar CSV."
- **"Privacy?"** "De data blijft in de browser van de zaak, er wordt niets geüpload. De zaak blijft verantwoordelijk
  voor haar eigen klantgegevens."
- **"Waarom zouden klanten delen?"** "Volgens YouGov (VK, 2026) zijn persoonlijke highlights (58%) en kortingen (55%)
  de grootste redenen om mee te doen. Daarom zit er een cadeau in."
- **"Is het niet enkel in december?"** "December is de piek. Daarna: mijlpalen zoals 'één jaar lid' of 'je honderdste
  bezoek', het hele jaar door."
- **"Waar zit de AI?"** "Ik heb dit vandaag gebouwd met AI-agents, Claude en Codex. De volgende stap is AI die per zaak
  de leukste weetjes kiest en de teksten schrijft."

## 11. Risks, fallbacks and cut order

| Risk | Fallback |
|---|---|
| Codex MCP fails at 10:00 | Claude builds alone (same plan). Don't debug the bridge longer than 10 minutes |
| Claude usage limit | Codex CLI directly (section 6). Ask Claude for diffs, not full-file reads, to save usage |
| Windows sandbox error in Codex | uncomment `[windows] sandbox = "unelevated"` in `.codex/config.toml` |
| Wi-Fi down | phone hotspot; demo with `npm run preview`; backup video |
| Share sheet doesn't work on the phone | download fallback; show the PNG |
| Running out of time | cut in this order: U4 MCP, U3 editor, music, reward QR (keep reward text), native share (keep download), mapping dropdowns (keep auto-detect) |
| Something breaks late | `git checkout demo-ok-N` (last tag), redeploy only if the live link is broken |

Decision rule: never start a new upgrade while the current deployed version has a known bug. Fix first, then add.

## 12. Sources

Event: zerotodemo.com (FAQ, Praktisch) · Claude Code permissions, modes, settings, MCP: code.claude.com/docs ·
Codex config, MCP server, Windows sandbox: learn.chatgpt.com/docs · Netlify Drop: docs.netlify.com ·
Spotify Wrapped 2025 (200M engaged users in 24h, company-reported): musicbusinessworldwide.com ·
YouGov UK, brand recaps survey (May 2026) · Storyly pricing: storyly.io/pricing ·
PushPress Year in Review: help.pushpress.com · Pixabay licence: pixabay.com/service/license

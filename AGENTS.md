# AGENTS.md: shared brief for every AI on this project

Read this fully before doing anything. It applies to Claude Code, Codex and any other agent.

**Ownership:** any AI working in this folder (Claude Code, Codex or other) is a main developer of this codebase and has full permission to create, edit, move and delete files inside the project folder, run builds, tests and git commands locally, without asking first. The hard rules in AGENTS.md section 3 (no secrets, no data leaving the browser, no deploy/push, stay inside the folder) still apply.

Ideas and decisions from chats with Ivan that are not yet in PLAN.md live in IDEAS.md: read it, and add to it.

## 1. Mission

Zero To Demo AI hackathon, Corda Campus Hasselt, Saturday 12 December 2026.
Build time: 10:00 to 16:00, as fast as possible, building stops at 15:50. Ten finalists give a 2-minute live demo to a jury
of local business people (Dutch-speaking). Selection criteria are not published; assume a working,
polished, instantly understandable demo wins.

**Product: "Wrapped voor elke zaak".** A local business (gym, club, webshop, sim-racing centre)
uploads a CSV export of its customer activity. Every customer gets a personal, Spotify-Wrapped-style
year in review (animated story slides) plus a shareable 1080x1920 story image and a reward with a QR code.

One-line pitch: *Grote merken bouwen hun Wrapped van nul. Wij maken er één CSV-upload van.*

## 2. Priorities (in this order)

1. The demo works end to end, live, without errors. Nothing else matters if this fails.
2. It looks great on a projector and on a phone (bold, colourful, smooth animations).
3. It is instantly understandable: first screen explains itself in 5 seconds.
4. Robustness: works with any reasonable CSV (column auto-detection plus manual fallback).
5. Extras (jury QR, share image, reward QR, lite editor, MCP server) only after 1 to 4 are solid.

Cut features before you cut quality. A small thing that works beats a big thing that half works.

## 3. Hard rules

- All application code is written on 12 December from 10:00. Do not import code from elsewhere.
- Work only inside the project folder. Never read or write outside it.
- No secrets in code or git. Never read `.env*` files. No API keys in the frontend.
- Customer data never leaves the browser: no network calls with uploaded data. (This is a pitch point.)
- No new dependency without a clear reason. Allowed: `papaparse`, `html-to-image`, `qrcode`, `vitest`
  and their `@types/*`; inside `mcp/` only: `@modelcontextprotocol/sdk` and `zod`. Anything else: ask the lead first.
- All user-facing text is ENGLISH (Ivan's decision, 12 Dec 11:45) and comes from `src/engine/copy.ts` (section 8).
- Design: the owner screens are a plain, useful tool, not a marketing page (section 8b). No decorative gradients, glows,
  blobs, grain, emoji or hype copy. Motion only for feedback and state change.
  Do not invent other copy; if you need new text, add it to `copy.ts` and flag it in your answer.
- Never start a long-running dev server. Ivan runs `npm run dev` himself. Verify with
  `npm run build` and `npx vitest run`.
- Never deploy. Ivan deploys.
- Only edit the files your workstream owns (section 12). Need a change elsewhere? Write it in your report.
- Small, reviewable changes. No unrelated refactors.

## 4. Stack

- Vite + React + TypeScript (template `react-ts`), plain CSS (one `src/styles.css` plus component CSS if needed).
- No router library: hash routes in `App.tsx`: `#/` upload, `#/klanten` customer list,
  `#/wrap/<customerKey>` player (`#/wrap/demo` = Lotte from the gym example), `#/editor` lite editor, `#/reward/<code>` reward page.
- State: React state in memory, plus the Wrap workspace (saved Wraps incl. their CSV) in `localStorage` key
  `rewrap.wraps.v1`, always in try/catch. It never leaves the browser; export is a local file download.
- Tests: `vitest`, one file `src/engine/engine.test.ts`, reading the CSVs in `data/` with `fs`.

## 5. File layout

```
data/                     demo CSVs (given, do not edit)
public/music.mp3          optional background track (given by Ivan; may be missing)
src/engine/types.ts       Row, Mapping, CustomerStats, Settings types
src/engine/parse.ts       CSV -> string table (papaparse, auto delimiter, UTF-8, header row)
src/engine/detect.ts      column role detection -> Mapping + confidence
src/engine/normalize.ts   dates, times, amounts -> canonical rows
src/engine/stats.ts       per-customer stats, ranking, persona
src/engine/copy.ts        ALL user-facing strings (English) and formatters (months, weekdays, numbers)
src/engine/engine.test.ts tests (section 9)
src/ui/owner/*.tsx        Upload, Mapping, Settings, CustomerList, Editor
src/ui/player/*.tsx       WrapPlayer, slides, ShareCard, Reward, JuryQr
mcp/                      local MCP server (Node, stdio) reusing src/engine
src/App.tsx, src/main.tsx, src/styles.css
```
Engine files are pure TypeScript (no React). UI files never parse dates or compute stats themselves.

## 6. Data model and detection

Canonical row: `{ customerKey: string; customerName?: string; timestamp: Date; hasTime: boolean; item?: string; amount?: number }`

Roles: `customerKey` (required), `customerName` (optional), `date` (required), `time` (optional, separate column),
`item` (optional), `amount` (optional).

Detection: header synonyms first (case-insensitive, trim, ignore `_ - ( )` and accents), then content sniffing.
- customerKey: `member_id, lidnummer, klantnummer, customer_id, client_id, e-mail, email, mail`; if none, use the
  customerName column as key.
- customerName: `member_name, naam, klantnaam, klant, lid, customer, client, name, customer_name`.
- date: `datum, date, besteldatum, order_date, checkin_time, check-in, timestamp, tijdstip, created_at, booking_date, geboekt_op`.
- time: `tijd, time, start_time, uur, starttijd` (column whose values look like `HH:mm`).
- item: `product, artikel, les, class, activiteit, activity, track, circuit, dienst, service`.
- amount: `bedrag, prijs, totaal, total, amount, price, eur, omzet` (header containing these words, e.g. `Totaal (EUR)`).
- Content sniffing when no header matches: >=80% of non-empty values parse as dates -> date; `HH:mm` -> time;
  numbers with decimals -> amount (integers like `minutes`/`aantal` are NOT amount unless header says so);
  low-cardinality text (<= 30 distinct) -> item; high-cardinality text -> customer.
- Confidence `high` if customerKey and date came from header synonyms, else `medium`. The UI always shows the
  mapping screen pre-filled; the owner confirms with one click.

Parsing rules:
- Delimiter auto (`,` `;` tab). Strip BOM.
- Dates: `YYYY-MM-DD`, `YYYY-MM-DD HH:mm[:ss]`, `YYYY-MM-DDTHH:mm`, `DD/MM/YYYY[ HH:mm]`, `DD-MM-YYYY[ HH:mm]`,
  `DD.MM.YYYY`. Slash dates are ALWAYS day-first (Belgium). Use local time, never UTC shifts.
- If a separate time column exists, combine it with the date. `hasTime` = a real time was present.
- Amounts: accept `12,50`, `12.50`, `1.234,56`, `€ 12,50`. Rows with unparseable date are skipped and counted.
- Year: calendar year of the latest timestamp in the file. Only rows in that year count.

## 7. Stats (src/engine/stats.ts), exact definitions

Per customer, rows of the chosen year:
- `count` = number of rows. `perWeek` = count / 52, one decimal.
- `totalAmount` = sum of amount (only if an amount column exists).
- `topItem` + `topItemCount` = most frequent item (tie: alphabetical).
- `topMonth` + `topMonthCount` = month with most rows (tie: earliest). Also `months[12]` counts for the chart.
- `topWeekday` = weekday with most rows (Monday = 0 in our output; tie: earliest).
- `longestWeekStreak` = longest run of consecutive ISO weeks (within the year) with >= 1 row.
- `earlyShare` = share of rows with hour < 9; `lateShare` = hour >= 19; `weekendShare` = Saturday or Sunday.
  Time-based shares only if `hasTime` is true for >= 80% of that customer's rows.
- `rank` = 1 + number of customers with strictly higher count. `topPercent` = ceil(100 * rank / totalCustomers).
- `persona`, first match wins: `vroegeVogel` (earlyShare >= 0.4), `nachtuil` (lateShare >= 0.4),
  `weekendStrijder` (weekendShare >= 0.5), `nietTeStoppen` (longestWeekStreak >= 8), else `trouweFan`.
- `lowActivity` = count < 5. Then: no rank slide, no persona slide, friendly copy only. Never show negative framing.
- `rewardCode` = `WRAP26-` + 4 uppercase alphanumerics from a stable hash of customerKey.

## 8. Copy (`{x}` = variable)

The UI is now English. The Dutch table below is kept as the meaning reference; the English texts in
`src/engine/copy.ts` are the source of truth. Money stays in euro, formatted `en-IE` (e.g. `€1,648.55`).

### 8a. Original Dutch reference

Unit by business type (owner picks): visits -> "Je kwam {n} keer langs." / orders -> "Je bestelde {n} keer bij ons." /
bookings -> "Je boekte {n} keer bij ons."

| Slide | Title | Subtitle |
|---|---|---|
| 1 Intro | "{voornaam}, dit was jouw {jaar} bij {zaak}." | "Tik om te starten" |
| 2 Totaal | unit sentence above | "Dat is gemiddeld {perWeek} keer per week." (orders with amount: "Samen goed voor {bedrag}.") |
| 3 Favoriet | "Jouw favoriet: {item}" | "{count} keer gekozen. Een vaste waarde." |
| 4 Ritme | see personas | see personas |
| 5 Topmaand | "{maand} was jouw maand." | "{count} keer in één maand." + 12-bar chart |
| 6 Rang (if !lowActivity and topPercent <= 30) | rank 1: "Nummer 1 van al onze klanten." else "Top {top}% van al onze klanten." | "Je hoort bij de vaste kern van {zaak}." |
| 7 Cadeau | "Bedankt voor een topjaar!" | "{beloning}" + QR + "Code: {code}" |
| 8 Deelkaart | "{voornaam} x {zaak} {jaar}" | button "Deel als story", fallback "Download afbeelding" |

Personas: vroegeVogel "Jij bent een vroege vogel." / "{pct}% van je bezoeken was vóór 9 uur." ·
nachtuil "Jij bent een nachtuil." / "{pct}% van je bezoeken was na 19 uur." ·
weekendStrijder "Jij bent een weekendstrijder." / "{pct}% van je bezoeken viel in het weekend." ·
nietTeStoppen "Niet te stoppen." / "{streak} weken op rij minstens één keer." ·
trouweFan "Een echte trouwe fan." / "Je favoriete dag was {weekdag}."
lowActivity slide 2 subtitle: "Elke keer telt. Tot volgend jaar!"

Months: januari februari maart april mei juni juli augustus september oktober november december.
Weekdays: maandag dinsdag woensdag donderdag vrijdag zaterdag zondag. Numbers: comma decimal ("2,3"),
money `€ 1.648,55` (use `Intl.NumberFormat('nl-BE', {style:'currency', currency:'EUR'})`).

Owner UI: "Wrapped voor elke zaak" · "Upload je klantenbestand (CSV)" · "Sleep je bestand hierheen of klik om te kiezen" ·
"Of probeer een voorbeeld:" (buttons: "Sportschool", "Webshop", "Simracing") · "We herkenden deze kolommen" ·
"Klant" "Naam" "Datum" "Tijd" "Product of activiteit" "Bedrag" "(geen)" · "Klopt dit? Ga verder" ·
"Naam van je zaak" · "Type" ("Bezoeken" "Bestellingen" "Boekingen") · "Cadeau voor je klanten"
(default "10% korting op je volgende bezoek in januari") · "Merkkleur" · "Klanten" · "Bekijk Wrapped" ·
"Je data blijft in je browser. Er wordt niets geüpload." · "{n} rijen overgeslagen (onleesbare datum)".

## 8b. Design principles (Ivan, 12 Dec)

- Owner screens (upload, mapping, customer list, editor) are a work tool: light neutral background, dark text, one
  accent colour, clear hierarchy, real tables, tabular numbers, visible focus states, empty/error states. No hero
  slogans, no gradients, no decorative animation. Follow the website-polish checklist.
- The customer story (player, share card) may be bold: solid colours from the brand colour, big type, motion only to
  explain state (slide entrance, count-up, chart growing, progress). No emoji, no grain, no blobs.

## 9. Acceptance tests (engine.test.ts must assert these)

- gym `data/demo-gym-checkins.csv`: mapping customerKey=`member_id`, customerName=`member_name`, date=`checkin_time`,
  item=`class`; 1699 rows, 63 customers. Lotte Peeters: count 118, topItem Spinning (91), topMonth June (14),
  topWeekday Thursday, longestWeekStreak 30, persona vroegeVogel, rank 1. Jonas Claes: persona nachtuil, rank 6.
  Emma Wouters: persona weekendStrijder.
- webshop `data/demo-webshop-bestellingen.csv` (semicolon, Dutch headers, dd/mm/yyyy, comma decimals):
  customerKey=`E-mail`, customerName=`Klantnaam`, date=`Besteldatum`, item=`Product`, amount=`Totaal (EUR)`;
  322 rows, 45 customers. Dries Jacobs: count 35, totalAmount 1648.55 (±0.01).
- simracing `data/demo-simracing-boekingen.csv`: customerKey=`customer`, date=`booking_date`, time=`start_time`,
  item=`track`, amount=`price` (NOT `minutes`); 167 rows, 35 customers; Laura Claes count 15.
- `"14/03/2026 07:12"` parses to 14 March 2026 07:12 local time.

## 10. UI behaviour

- Upload screen: drag-and-drop + file picker + three example buttons that load the demo CSVs (import them with
  Vite `?raw` from `data/`). Show the privacy line.
- Mapping screen: dropdown per role, pre-filled, plus settings (business name, type, reward, brand colour).
- Customer list: searchable, sorted by count desc, each with "Bekijk Wrapped".
- Player: 9:16 frame centred (full screen on phones), story progress bars on top, tap right/left half or arrow keys
  to navigate, auto-advance every 6 s, pause while pressed. Bold gradients based on brand colour, big type,
  CSS entrance animations; respect `prefers-reduced-motion`. A "Start" tap is required (browser audio policy);
  if `public/music.mp3` loads, play it with a mute button; if it fails, hide the button silently.
- Share image: render a hidden 1080x1920 ShareCard, `html-to-image` `toPng`, then `navigator.share({files})` when
  `navigator.canShare` allows it, else download `wrapped-<voornaam>.png`. Use system fonts (no web fonts) so the
  image renders reliably.
- Reward QR: `qrcode` to data URL encoding `<origin>/#/reward/<code>`; the reward route shows the code big and valid.
- Jury QR: on the upload screen a small "Scan maar mee" QR encoding `<origin>/#/wrap/demo` ; the `demo` key loads the
  gym example and opens Lotte Peeters' Wrapped directly (works on any phone without uploading).
- Lite editor (owner, "Pas je Wrapped aan"): per slide a toggle on/off and editable title/subtitle with `{variables}`
  (defaults from copy.ts; unknown variables are left visible, never crash); logo upload (kept in memory, shown on
  intro and share card); brand colour; reward text. Live preview of the player next to the editor. No drag-and-drop.

## 11. MCP server (mcp/)

Node stdio server with `@modelcontextprotocol/sdk` + `zod`, own `mcp/package.json`, imports the engine from
`../src/engine` (no duplicated logic). Read-only tools, no network, no file writes:
- `analyze_customers({csvPath})` -> detected mapping, row count, customer count, year, skipped rows.
- `list_top_customers({csvPath, n})` -> top n customers with count and persona.
- `get_customer_wrap({csvPath, customer, businessName?})` -> stats + the Dutch slide texts from copy.ts.
Test: register with `claude mcp add wrapped -- node <abs path>/mcp/dist/index.js` (or tsx) and call each tool on
`data/demo-gym-checkins.csv`; Lotte Peeters must return 118.

## 12. Parallel workstreams (several agents at once)

Each workstream owns its files. Agents work in parallel only on different workstreams. The lead (Claude) owns
`src/engine/types.ts`, `src/App.tsx`, `package.json`, `STATUS.md` and merges.

| Workstream | Owns | Depends on |
|---|---|---|
| W1 Engine | `src/engine/*` except types.ts | types.ts |
| W2 Owner UI | `src/ui/owner/*` | engine API (use mocks until W1 lands) |
| W3 Player | `src/ui/player/*`, `src/styles.css` | engine API (mocks first) |
| W4 Share + reward + jury QR | `src/ui/player/ShareCard.tsx`, `Reward.tsx`, `JuryQr.tsx` | W3 |
| W5 MCP | `mcp/*` | W1 done |

Engine API contract (agree on this before parallel work; implemented by W1, used by everyone):
```ts
parseCsv(text: string): { headers: string[]; rows: string[][] }
detectMapping(t): { mapping: Mapping; confidence: 'high' | 'medium' }
normalize(t, mapping): { rows: Row[]; skipped: number; year: number; hasAmount: boolean }
computeStats(rows: Row[], year: number): { customers: CustomerStats[]; totalCustomers: number }
slideTexts(stats: CustomerStats, settings: Settings): SlideText[]   // in copy.ts
```
Mocks: until W1 lands, UI workstreams use a hard-coded `CustomerStats` for Lotte Peeters with the values in section 9.

## 13. Definition of done for any task

- `npm run build` passes with zero TypeScript errors.
- `npx vitest run` passes (once tests exist).
- No console errors in normal use (state it if you could not check).
- Report: what changed (files), checks run with results, anything the lead must verify, open questions.

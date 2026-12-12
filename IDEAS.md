# Plans and ideas (living list)

Ideas and decisions from chats with Ivan that are not (yet) in PLAN.md. Every AI: read this, add new items, mark status.
Status: `idea` (not decided) · `yes` (approved, not built) · `doing` · `done` · `no` (dropped, keep the reason).

## Product

| # | Item | Status | Notes |
|---|---|---|---|
| 1 | Two-way flow: start screen "Wraps" (list + "New Wrap") -> CSV -> choose "Generate automatically" or "Customise" | doing | Ivan's proposal 11:10. Build after M3 (needs the player for live preview). ~45 min. Replaces U3 editor. |
| 2 | "Automatisch": the app builds the whole Wrap instantly, slides appear live on a phone preview | idea | Uses our own detection and stats, NOT an AI model: a real AI model would send customer data to a server (breaks privacy pitch, no API keys in frontend). Call it "Automatisch" or "Slim", not "AI". |
| 3 | "Customise": editor with drag-to-reorder slides (native HTML drag), toggles, texts, colour, logo, reward, live preview | done | AGENTS.md section 10 currently says "no drag-and-drop"; update it if approved. |
| 4 | Rewrapkit as a kit for developers and AI: README, docs/FORMAT.md, Wrap package JSON export, customer CSV export, MCP export tool | doing | Pitch: "Kleine zaak? Upload je CSV. Grote zaak of eigen app? Eén lijn code." ~30-40 min after first deploy. Ivan creates and pushes the GitHub repo (AIs never push). |
| 5 | Real AI path = MCP server (U4): Claude builds a Wrap from the CSV | yes | Already in PLAN.md. Show it in the video. |

### Vision: Rewrapkit as a visual constructor (Ivan, 12:20)

"Lego with an AI option": a developer tool where a person builds Wraps visually, and an AI can do everything
through our MCP while the UI stays open, so the person watches it happen.

| # | Item | Status | Notes |
|---|---|---|---|
| 10 | Each Wrap is a real folder on disk: `wraps/<name>/` with `wrap.json` (settings, slides), the CSV, `logo.png`, `music.mp3` | idea | Ivan: it is a local tool, so load from folders. Agreed: run locally (`npm run dev`), Vite serves the folder, no size limit. The hosted demo (Netlify) keeps localStorage as fallback. |
| 11 | Easy to put into other codebases | doing | = item 4 (package JSON + engine + docs/FORMAT.md). |
| 12 | AI builds/edits a Wrap via MCP with full control, UI open and updating live | idea | Ivan: AI works with files, the screen just updates. Simple with item 10: MCP tools write `wraps/<name>/*`, Vite's file watcher notices, the open page reloads that Wrap. No extra server. Owner edits in the UI write back to the same files (small Vite dev plugin). Data never leaves the machine. |
| 13 | Personal variables in texts like `{firstName}`, WordPress-style ("smooth like WordPress") | done (partly) | Variables exist ({firstName}, {year}, {business}, {n}...). Cheap upgrade: clickable variable chips that insert into the text field. |
| 14 | Image import for logos | done | Logo upload in the editor. |
| 15 | Music per Wrap (upload a song, plays in the player) | idea | Today only one global `public/music.mp3`. Small if kept in memory; persisting needs item 10. |
| 16 | Save button + "All changes saved automatically" note, like Google Docs | done | In the top bar on the Design tab (13:05). | Small (~15 min). Autosave already happens; button only shows the message. |
| 17 | Canvas mode switch: 3D phone preview vs flat mode for easy drag-and-drop; side panels with menus, charts, inputs | done | 3D/Flat switch in the top bar; flat = drag and resize blocks on the phone (13:05). | Big. Slide reorder by drag already exists (item 3); free placement of blocks inside a slide is new. |
| 18 | WordPress-style drag-and-drop builder (Ivan's FIRST idea): block library on the side (title, big number, chart, image, QR, music), drag blocks into a slide, click a block to edit it in a side panel, variables like `{firstName}` inside any text | done | Settings.customSlides: slides of positioned blocks (text, big number, month chart, image, reward QR, persona icon, share card). Google-Forms style "Add slide"; Blender-style collapsible panels; presets = the standard story. | The core of the "Lego" vision; items 13, 17 are parts of it. Each slide becomes a list of blocks in `wrap.json`, so AI (item 12) and the UI edit the same structure. |

| 19 | Editor preview uses example values, not a real customer (apps have unknown customers) | done | "Example values" panel: one field per {variable}, placeholder = default example. |
| 20 | New Wrap starts with one empty slide; presets add standard slides | done | 13:05. |
| 21 | Slide card closes when its title is clicked again; editor preview shows the story progress lines (no tap navigation) | done | Ivan 13:37. |
| 22 | Values: owner adds, renames, deletes {name} constants (e.g. business); replace Wrap name/type/reward/logo fields and fixed example values | done | Ivan 13:37. Customer data variables still fill in by themselves. |
| 23 | Colours and Images lists (name + value), picked by slide backgrounds, text colours and image blocks | done | Ivan 13:37. |
| 24 | One wide "Add block" button opening a small menu: Text, Image, Visuals | done | Ivan 13:37. |
| 25 | Layout presets per slide: place the blocks already added and pick colours; after that everything stays editable | dropped (Ivan 14:00) | Ivan 13:37. Codex 017 (engine/layout.ts). |
| 26 | Photoshop-style align: to the slide (1 block) or to each other (shift-click several), spread across/down | replaced | Ivan 14:00: light snapping while dragging instead of an align bar. |
| 27 | Slide condition: "Only show when" + maths formula over values, replaces "Show to" | done | Ivan 13:50. demo-ok-10. |
| 28 | General data tab: values, colours, images, backgrounds (image/GIF), audio + story music | done | Ivan 14:00. |
| 29 | Shapes (rectangle, ellipse, triangle, line) with fill, border, corners | done | Ivan 14:00. |
| 30 | Chart block: bars, line, area, donut over months, weekdays, time of day | done | Ivan 14:00. Codex 018. |
| 31 | Entrance animation per block (or none) and transition per slide | done | Ivan 14:05. |
| 32 | Count-up with speed and delay; charts rise from the x-axis, donut opens; value labels on charts | done | Ivan 14:30. |
| 33 | AI-native authoring: MCP design guide, variables, lint, preview, write package + #/load link to see it in the app | done | Ivan 14:30. Codex 019. |
| 34 | All images can be GIFs | done | Ivan 14:30. |
| 35 | Home: 3D phone looping 3 story slides; New / Open file; last 5 Wraps | done | Ivan 14:40. |

## Design

| # | Item | Status | Notes |
|---|---|---|---|
| 6 | Ask Ivan for look-and-feel choices before M3 (slide style, share card, branding) | yes | Promised in chat. |

## Video (1 minute, asked by the organisers)

| # | Item | Status | Notes |
|---|---|---|---|
| 7 | Make the video after M3 (needs real screens) | yes | Ivan: "discuss later". Open: deadline? shown before or instead of the live demo? |
| 8 | Storyboard: 0-8 s problem text · 8-25 s CSV drag-and-drop on the real app · 25-45 s 3D phone playing Lotte's Wrapped · 45-55 s share image + reward QR · 55-60 s slogan + logo | idea | Ivan records the screen (Win+Alt+R or OBS); Claude Design for titles and the cut. |
| 9 | `#/showcase` route: real player inside the 3D iPhone (Ivan's GLB), turns toward the cursor | done | Not in PLAN.md; needs Ivan's yes. |

## Open questions for Ivan

- Video deadline, and is it shown before or instead of the live demo?
- In the video, "drag and drop" = dragging in the CSV, or building the Wrap by dragging blocks?

## Decisions (12 Dec)

- UI language English; owner screens are a plain tool (AGENTS.md 8b).
- Slide look: 3 directions on the Claude Design canvas (Poster, Ink, Blocks), Ivan to pick: https://claude.ai/artifact/ELXDXcqgng2iwXorJ5VHFH

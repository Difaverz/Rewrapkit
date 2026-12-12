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

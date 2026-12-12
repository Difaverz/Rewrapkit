<p align="center">
  <img src="docs/header.svg" alt="Rewrapkit: a Wrapped-style year in review for every customer of any business" width="100%">
</p>

<p align="center">
  <b>Upload a CSV &middot; design the story &middot; show it on any website or app</b><br>
  <a href="#use-it-in-your-website-or-app">Add it to your site</a> &middot;
  <a href="#design-the-story-constructor">Design the story</a> &middot;
  <a href="#let-claude-design-the-wrap">Let Claude design it</a> &middot;
  <a href="docs/FORMAT.md">Package format</a>
</p>

Rewrapkit turns a CSV of customer activity into a personalised year-in-review story for each customer. Businesses design the slides in a drag-and-drop constructor, add a reward, and export a portable package or shareable story image.

## Use it in three ways

### Web tool

~~~sh
npm install
npm run dev
~~~

Open the address printed by Vite. Choose a sample or upload a CSV, confirm its columns, and select a customer to preview their story.

### TypeScript or JavaScript project

Import the engine from this repository with a TypeScript-aware build tool. It runs without a browser or React.

~~~ts
import { loadDataset, slideTexts, buildPackage, DEFAULT_SETTINGS } from './rewrapkit/src/engine';

const dataset = loadDataset(csvText);
const settings = { ...DEFAULT_SETTINGS, businessName: 'FitLab Hasselt' };
const pkg = buildPackage(dataset, settings);
const first = dataset.stats.customers[0];
const slides = first ? slideTexts(first, settings, {
  year: dataset.normalized.year,
  hasAmount: dataset.normalized.hasAmount,
  totalCustomers: dataset.stats.totalCustomers,
}) : [];
~~~

See [the package format](docs/FORMAT.md) for the JSON and CSV fields.

### AI agents via MCP

~~~sh
npm --prefix mcp ci
npm --prefix mcp run build
claude mcp add rewrapkit -- node /absolute/path/to/rewrapkit/mcp/dist/mcp/src/index.js
~~~

| Tool | Result |
| --- | --- |
| `analyze_customers` | Detected columns, selected year and customer counts |
| `list_top_customers` | Highest-activity customers and their personas |
| `get_customer_wrap` | One customer's stats and rendered slides |
| `export_wrap_package` | Portable package JSON for all customers |

See [MCP usage](mcp/README.md) for tool arguments.

## Design the story (constructor)

Open a Wrap and go to **Design**. The phone on the left shows the story with an example customer; switch between **3D** and **Flat** in the top bar. In Flat you drag blocks on the screen and resize them from the corner. Blocks snap lightly to the slide edges, the centre and other blocks (hold Alt to place freely) and stay below the story progress lines.

The panel on the right has two tabs:

- **Slides.** Add slides like questions in a form, reorder them by dragging, duplicate or delete them. Each slide has a background (dark, light, brand or one of your colours), an optional background image or GIF, a transition (none, fade, slide, zoom) and an optional condition: with **Only show when** on, the slide shows only when its formula is true, for example `{n} >= 5 && {top} <= 30` or `{item} == "Spinning"`. **Add block** opens a menu: text, big number, image, QR code, chart (bars, line, area or donut over visits per month, per weekday or time of day), shape (rectangle, ellipse, triangle, line) and share button. Every block has position, size, rotation, opacity and an entrance animation (or none); text has size, weight, alignment, colour, italic, uppercase and an outline (colour and width) to stay readable on busy backgrounds; any block (text, number, chart, image, QR) can sit on a background box with its own colour, transparency, rounded or sharp corners, soft or hard edges and padding; shapes have fill, border and corners. **Presets** add the standard slides.
- **Animations.** Each block has an entrance (fade, rise, pop, slide, zoom, wipe or none), a duration and a delay in ms. Big numbers count up from zero to their value over the duration (decimals, `€` and `%` included); bar, line and area charts grow up from the x-axis and the donut opens as a sweep. Charts can show the value on every bar or point (donut: the biggest share in the centre) and hide their labels. **None** shows the block instantly, with no count-up.
- **Moving backgrounds.** Ten generated backgrounds that drift slowly (Waves, Silk, Aurora, Mesh, Dunes, Lava, Ripple, Nebula, Ribbons, Sunset), drawn live with WebGL. Each takes 1 to 4 colours of your choice and a speed (0 = still); with reduced motion they stay still.
- **QR code.** Encodes the customer's reward link, or any link or text you type, with variables (`https://yoursite.be/gift/{code}`), in your colours. All images and backgrounds can be GIFs.
- **General data.** Values (`{name}` constants used in any text, such as `{business}`), colours, images, backgrounds and audio, each with a name you can change. Pick one audio file as the story music.

Customer data fills in by itself: `{firstName}`, `{n}` (visits), `{item}`, `{month}`, `{top}` (top %), `{rank}`, `{code}` and more (see the Insert variable list). Everything is saved in the browser and exported with the Wrap package; see [docs/FORMAT.md](docs/FORMAT.md).

## Let Claude design the Wrap

The local MCP server (`mcp/`) gives Claude everything it needs to design a Wrap on its own and check its work:
`get_design_guide` (the full format and design rules, [docs/AI-GUIDE.md](docs/AI-GUIDE.md)), `get_variables` (every variable with real values and lengths), `lint_wrap` (format errors plus layout warnings: overflowing text, overlaps, low contrast, unknown variables, slides nobody sees), `preview_wrap` (one customer's story as it will play) and `write_wrap_package` (saves to `public/ai/` and returns a link like `http://localhost:5174/#/load/ai/<name>.json`). Opening that link loads the Wrap straight into the Design tab, so Claude can look at every slide in a browser and fix what it sees. Loading the same file again updates that Wrap instead of adding a copy.

```
claude mcp add wrapped -- node <project>/mcp/dist/mcp/src/index.js
```

## Use it in your website or app

**In one sentence:** design the Wrap here, download it as one JSON file, and show it on any website or in any app with one HTML tag.

### Step 1: export the Wrap

Open the Wrap, go to **Export**, click **Download** under "Wrap package". You get `rewrap-<name>.json`: the design plus every customer's numbers, reward code and reward link. It stays on your computer until you put it somewhere.

### Step 2: add two files to your site

Run `npm run build` once. Copy `dist/embed/rewrap-embed.js` (the player, one file, no other dependencies) to your site, for example as `/embed/rewrap-embed.js`.

### Step 3: show a customer's story

~~~html
<script type="module" src="/embed/rewrap-embed.js"></script>
<rewrap-story src="/wrapped/package.json" customer="M1044" autoplay></rewrap-story>
~~~

`customer` is the customer's key (member number, email) or name. That is all: the tag draws the full story with your design, animations, charts and reward QR. Attributes, events and framework examples: [docs/EMBED.md](docs/EMBED.md). A working page: `public/embed-demo.html`.

### In an app (React, Vue, a phone app's WebView)

Your app already knows who is logged in, so it fetches only that customer's data from your server and hands it to the tag:

~~~jsx
function MyWrapped({ data }) {           // data = a Wrap package with one customer
  const ref = React.useRef(null);
  React.useEffect(() => { ref.current.package = data; }, [data]);
  return <rewrap-story ref={ref} autoplay />;
}
~~~

### Real customers: send each person only their own story

The exported file contains **all** customers. Never put that whole file at a public address. Give each customer a package with only their own record:

~~~js
// On your server (Node), from the exported file or straight from your CSV:
import { buildPackage, loadDataset, DEFAULT_SETTINGS } from './dist-engine/rewrap-engine.js'; // npm run build:engine
const pkg = buildPackage(loadDataset(csvText), settings);           // or JSON.parse(exportedFile)
const forOne = (key) => ({ ...pkg, customers: pkg.customers.filter((c) => c.key === key) });
// Logged-in app:  GET /api/wrapped -> res.json(forOne(user.memberId))
// Email campaign: write forOne(key) to /wrapped/<random-token>.json per customer and mail each link.
~~~

Ranks and percentages are already calculated, so a one-customer package shows the same story.

### For AI assistants: checklist to add Wrapped to an existing site or app

1. Ask for (or find) the exported Wrap package JSON, or build one with the engine from the business's CSV ([docs/FORMAT.md](docs/FORMAT.md)).
2. Copy `dist/embed/rewrap-embed.js` into the site's static files; load it once with `<script type="module">`.
3. Place `<rewrap-story>` where the story should appear; give it `src` (static site) or set `.package` (app with login).
4. Serve each customer only their own record (`customers` filtered to one key). Never publish the all-customer file.
5. Optional: the reward QR opens each customer's `rewardUrl` (set from the site address at export, change it per customer if the business has its own redeem page); listen to `rewrap:ready` / `rewrap:error`.
6. Check: open the page, the story plays, the right customer's name and numbers appear, no console errors.

## CSV requirements

- Use UTF-8 with a header row and one row per visit, order or booking. Comma, semicolon and tab delimiters are detected automatically.
- Include a customer identifier or name and an activity date. Name, time, product or activity, and amount columns are optional when there is a separate customer identifier. The tool detects columns and lets you confirm or change them.
- Use `YYYY-MM-DD` (optionally with a time), `DD/MM/YYYY`, `DD-MM-YYYY`, or `DD.MM.YYYY`. Slash dates are day-first. The latest calendar year in the file is used.

The web tool processes and stores CSVs in this browser. Nothing is uploaded. Downloads are local files. The MCP server reads project CSVs locally and returns results to the connected client over stdio.

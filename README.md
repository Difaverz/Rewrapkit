# Rewrapkit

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

- **Slides.** Add slides like questions in a form, reorder them by dragging, duplicate or delete them. Each slide has a background (dark, light, brand or one of your colours), an optional background image or GIF, a transition (none, fade, slide, zoom) and an optional condition: with **Only show when** on, the slide shows only when its formula is true, for example `{n} >= 5 && {top} <= 30` or `{item} == "Spinning"`. **Add block** opens a menu: text, big number, image, QR code, chart (bars, line, area or donut over visits per month, per weekday or time of day), shape (rectangle, ellipse, triangle, line) and share button. Every block has position, size, rotation, opacity and an entrance animation (or none); text has size, weight, alignment, colour, italic and uppercase; shapes have fill, border and corners. **Presets** add the standard slides.
- **General data.** Values (`{name}` constants used in any text, such as `{business}`), colours, images, backgrounds and audio, each with a name you can change. Pick one audio file as the story music.

Customer data fills in by itself: `{firstName}`, `{n}` (visits), `{item}`, `{month}`, `{top}` (top %), `{rank}`, `{code}` and more (see the Insert variable list). Everything is saved in the browser and exported with the Wrap package; see [docs/FORMAT.md](docs/FORMAT.md).

## Use it in your website or app

Render a Wrap package with the `<rewrap-story>` web component or build packages with the standalone engine module. [Embedding guide](docs/EMBED.md)

## CSV requirements

- Use UTF-8 with a header row and one row per visit, order or booking. Comma, semicolon and tab delimiters are detected automatically.
- Include a customer identifier or name and an activity date. Name, time, product or activity, and amount columns are optional when there is a separate customer identifier. The tool detects columns and lets you confirm or change them.
- Use `YYYY-MM-DD` (optionally with a time), `DD/MM/YYYY`, `DD-MM-YYYY`, or `DD.MM.YYYY`. Slash dates are day-first. The latest calendar year in the file is used.

The web tool processes and stores CSVs in this browser. Nothing is uploaded. Downloads are local files. The MCP server reads project CSVs locally and returns results to the connected client over stdio.

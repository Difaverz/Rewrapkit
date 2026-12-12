# Design a Wrap with the local MCP server

To put a finished Wrap on a website or in an app (export, `<rewrap-story>` tag, one customer per package), follow the checklist in README.md, section "Use it in your website or app".

## Workflow

1. Call `get_variables` with a project CSV path. Use the returned values and lengths to choose customer details that will fit. Use the same CSV and mapping throughout.
2. Draft a `Settings` object with `businessName`, `businessType` (`visits`, `orders` or `bookings`), `reward`, `brandColor` (`#RRGGBB`), and `customSlides` in playback order. Add named assets and constants as needed. Give every slide a distinct ID and every block on a slide a distinct ID.
3. Call `lint_wrap` with the CSV and settings. Fix validation and lint errors, then review the warnings and tips. Repeat until there are no errors.
4. Call `preview_wrap` three times. Inspect the rank-one customer, a customer near the middle, and a customer with low activity. Read the filled text and the reasons for hidden slides. Check that the story still has an opening, a coherent middle, and a reward or share ending for each customer.
5. Call `write_wrap_package` with the CSV, settings, and a name. The package includes the original CSV for application import. Use the returned local URL to open it and inspect every slide on a phone-sized viewport. In Claude Code, use the browser pane. Test the chart labels, reward code, QR and share action in the rendered story. Keep packages with customer data local.

Pass settings as a JSON object or a path to a project JSON file. The on-disk package format and import limits are documented separately. [Wrap package format](FORMAT.md)

## Design and coordinates

The canvas is 9:16. `x` and `w` are percentages of slide width. `y` and `h` are percentages of slide height. The origin is top left. Keep foreground blocks at `y >= 8.5` and end them by `y + h <= 100`. Use about 8% side margins and leave space below important content. Use a slide background image for full bleed.

`size` is measured in `cqw`, where 1 `cqw` is 1% of the slide width. Since width is 9/16 of height, a font of size 8 occupies `8 × 9/16 = 4.5%` of the slide height per em. Estimate the number of lines as `ceil(characters × 0.55 × size / w)` and the required height as `lines × size × 1.15 × 9/16`. The factor 0.55 approximates average glyph width and 1.15 allows for line spacing. Check the longest filled text and leave room for wide letters and wrapping.

Give each slide one idea. Aim for two or three blocks and keep headlines around 12 words or fewer. For the main statistic, start with a number size of 18–28 and set adjacent copy smaller. Use charts to show a pattern, such as a busy month or a time-of-day split. Alternate solid backgrounds and keep text contrast high, especially on photos. Stagger block entrances by 150–250 ms when the order helps the story. Finish with the reward and share slides.

## Example slide

This slide uses the brand palette, a single count-up, and a headline below it. The ranking claim is eligible only for regular customers in the top 30%.

```json
{
  "id": "top-visits",
  "name": "Top visits",
  "theme": "brand",
  "transition": "fade",
  "when": "{n} >= 5 && {top} <= 30",
  "blocks": [
    {
      "id": "visit-count",
      "kind": "number",
      "x": 8,
      "y": 24,
      "w": 84,
      "h": 26,
      "text": "{n}",
      "size": 26,
      "weight": 900,
      "align": "center",
      "anim": "rise",
      "animMs": 1200,
      "animDelay": 120
    },
    {
      "id": "visit-headline",
      "kind": "text",
      "x": 8,
      "y": 56,
      "w": 84,
      "h": 25,
      "text": "You're in the top {top}% of our visitors",
      "size": 7.5,
      "weight": 700,
      "align": "center",
      "anim": "fade",
      "animDelay": 320
    }
  ]
}
```

## Slide and block fields

A custom slide requires `id`, `name`, `theme` and `blocks`. Use `ink` for a dark background, `brand` for the brand colour, or `tint` for a light blend. `bgColorId` picks a named background colour and sets the default text colour by contrast. `bgImageId` draws a named background image over the colour. `flow` adds a slowly moving generated background, e.g. `{"kind": "aurora", "colors": ["#19d3b0"]}` (styles and colour counts in FORMAT.md); keep text contrast high over it and use at most one or two flow styles per Wrap. `layout` records the last preset applied (`center`, `top`, `bottom`, `stat`, `imageTop`, `imageFull` or `chart`). Set the block boxes to place elements. `when` controls visibility. `show` is the older visibility field and is superseded by `when` when both exist.

Each block requires `id`, `kind`, `x`, `y`, `w`, and `h`. The table lists the editor's initial boxes as `x, y, w, h`. When drafting JSON, set every dimension explicitly. Later overlapping blocks may cover earlier ones.

| Kind | Initial box | Content and defaults |
| --- | --- | --- |
| `text` | `8, 56, 84, 14` | `text` supports `{variables}`. The editor starts with `New text`, `size: 8`, `weight: 700`, `align: "left"`. Omitted `text` displays nothing. |
| `number` | `8, 22, 84, 26` | The editor starts with `text: "{n}"`, `size: 32`, `weight: 900`, `align: "left"`. Use digits alone or with grouping commas for count-up. Put units in a separate text block. |
| `chart` | `8, 20, 84, 30` | `chartType` defaults to `bar`. Other options are `line`, `area`, `donut`. `chartData` defaults to `months`. Other options are `weekdays` (Monday first) and `dayparts` (before 9, 9 to 19, after 19). `chartValues` defaults to `false` and `chartLabels` to `true`. A block colour can override the chart colour. |
| `image` | `30, 20, 40, 22` | Use `imageId` for a named image, or `src` for an inline data URL. If both are omitted, the player uses the business logo if one is set. |
| `qr` | `25, 18, 50, 30` | Set `text` for custom content, including a URL with template variables. Blank text uses the customer's reward link. `colorId` / `color` select the dark modules (default `#111111`). `fillColorId` / `fill` select the light background (default `#ffffff`). |
| `icon` | `8, 18, 40, 24` | Shows the icon for the customer's persona in the slide accent colour. |
| `share` | `18, 12, 64, 62` | Shows a share-card preview and share action. `text` overrides the button label (default `Share as story`). |
| `shape` | `30, 30, 40, 22` | The editor starts with `shape: "rect"`, `fill: "#ffffff"`, empty `stroke`, `strokeWidth: 1` and `radius: 8`. The player also supports `ellipse`, `triangle` and `line`. Use `fillColorId` and `strokeColorId` for named colours, or `fill` and `stroke` for hex paints. Empty paints are transparent. `strokeWidth` is a percentage of slide width. `radius` is a percentage of the rectangle's shorter side. Omitted border width and radius are zero for rectangles. |
| any (outline, box) | — | Text and big numbers take `outline` (hex) or `outlineColorId` plus `outlineWidth` (0–3, % of slide width, default 0.6): use it when text sits on a busy image or moving background. Every non-shape block can have a background box: `boxFill` (hex) or `boxFillColorId`, `boxOpacity` (0–1, default 1), `boxRadius` (corners, 0–30 % of width, default 3), `boxSoft` (soft blurred edges, 0–10, default 0 = sharp) and `boxPad` (how far it reaches past the block, 0–10, default 2). A dark box at opacity 0.4–0.6 is the safest way to keep text readable on photos. |

For text and numbers, omitted `size`, `weight` and `align` render as `8`, `700` and `left`. Set `colorId` to reference a named colour or `color` to set a hex colour. The named colour takes precedence. An empty colour uses the slide colour. `italic` and `uppercase` default to `false`. For all block kinds, `rotation` defaults to 0 degrees and `opacity` to 1. The schema accepts text templates up to 500 characters, font sizes 0.5–80, and integer weights 100–900.

Set `anim` to `none`, `fade`, `rise` (default), `pop`, `slide`, `zoom` or `wipe`. `animMs` is 100–5000 ms, with a default of 600 ms and a 1200 ms default for numbers and charts. `animDelay` is 0–5000 ms, defaulting to `120 + 90 × zero-based block index`. Bar charts rise, line and area charts draw in, and donuts open with an entrance animation. Number blocks count up when their filled value contains only digits and grouping commas. Use `anim: "none"` for static content, including static numbers and charts. A slide's `transition` accepts `none`, `fade` (default), `slide`, or `zoom`.

## Variables

Place variables directly in text as `{name}`. Do not invent variable names unless you declare them in `values`. Missing customer data can produce empty text. The following values come from Lotte Peeters in `data/demo-gym-checkins.csv`, with business name `FitLab Hasselt` and reward `10% off your next visit`.

| Variable | Lotte example |
| --- | --- |
| `{firstName}` | Lotte |
| `{year}` | 2026 |
| `{business}` | FitLab Hasselt |
| `{n}`, `{count}` | 118 |
| `{perWeek}` | 2.3 |
| `{amount}` | Empty for this CSV |
| `{item}` | Spinning |
| `{topItemCount}` | 91 |
| `{month}` | June |
| `{topMonthCount}` | 14 |
| `{weekday}` | Thursday |
| `{streak}` | 30 |
| `{pct}` | 100 |
| `{personaTitle}` | You're an early bird |
| `{personaText}` | 100% of your visits were before 9 am |
| `{rank}` | 1 |
| `{top}` | 2 |
| `{rankTitle}` | Number 1 of all our customers |
| `{totalCustomers}` | 63 |
| `{reward}` | 10% off your next visit |
| `{code}` | WRAP26-PGRL |

`pct` depends on the customer's persona. Use `{personaText}` for a complete line about that persona. `rank` and `top` differ. The former is a position and the latter is the percentage from the top of the customer list.

## Visibility formulas

An omitted or empty `when` allows the slide to show for every customer. For a conditional slide, combine `{variables}`, numbers, quoted strings, parentheses, comparisons (`<`, `<=`, `>`, `>=`, `==`, `!=`), arithmetic (`+`, `-`, `*`, `/`, `%`) and logical operators (`&&`, `||`, `!`). Use `==` for equality. Quoting inside a JSON string requires escaping double quotes or using single quotes in the formula. Numeric-looking variable values are compared as numbers. Invalid formulas show the slide as a fallback, so fix every formula error reported by the linter.

| `when` formula | Effect |
| --- | --- |
| `{n} >= 5` | Show a regular-customer slide after five activity rows. |
| `{n} >= 5 && {top} <= 30` | Show a ranking slide only for frequent customers in the top 30%. |
| `{item} != ''` | Show a favourite-item slide only when the item exists. |
| `({month} == 'June' || {month} == 'July') && {n} >= 5` | Show a summer highlight when the customer's top month is June or July and their activity qualifies. |

## Named assets and values

| Settings field | Entry shape | Usage |
| --- | --- | --- |
| `colors` | `{id, name, value}` | Hex colours. Reference the ID from `bgColorId`, `colorId`, `fillColorId` or `strokeColorId`. |
| `images` | `{id, name, src}` | Inline PNG, JPEG, SVG or GIF data URLs. Reference the ID from `imageId`. |
| `backgrounds` | `{id, name, src}` | Inline PNG, JPEG, SVG or GIF data URLs. Reference the ID from `bgImageId`. The image covers the slide. |
| `values` | `{id, name, value}` | Named strings referenced as `{name}` in formulas and block text. They override built-in values with the same name. Use names starting with an ASCII letter, with up to 32 ASCII letters, digits or underscores in total. |
| `audio` | `{id, name, src}` | Base64 audio data URLs for `mpeg`, `mp3`, `wav`, `ogg`, `mp4` or `aac`. Pick one ID in `musicId` for story playback. |

Keep images and GIFs below 1 MB before base64 encoding. The import format allows less than 1,400,000 UTF-8 bytes per encoded image URL and less than 2,000,000 characters per encoded audio URL. Logos are a separate optional field and exports omit encoded logos of 200 kB or more. Keep the sum of all embedded assets small for fast local loading. `examples` applies only to the editor preview. Use `values` for reusable strings that actual customers should see.

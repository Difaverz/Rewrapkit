# Wrap package format

A Wrap package is a UTF-8 JSON document with rendered customer stories and the settings used to produce them. Use `buildPackage(dataset, settings, options)` to create one and `parsePackage(json)` to validate it. Rendering a package uses its customer and slide arrays in their given order.

## Package fields

| Field | Type | Meaning |
| --- | --- | --- |
| `format` | `"rewrap/1"` | Format version |
| `generatedAt` | ISO UTC string | Export timestamp in JavaScript `toISOString()` form |
| `year` | Integer | Calendar year from the input data, or 0 when no date was parsed |
| `settings` | Settings object | Business and presentation settings |
| `mapping` | Object with six string-or-null values | CSV headers assigned to `customerKey`, `customerName`, `date`, `time`, `item` and `amount` |
| `totalCustomers` | Integer | Number of entries in `customers` |
| `skippedRows` | Integer | Rows skipped because the date or customer key could not be used |
| `customers` | Customer array | Customer stories sorted by activity |
| `source` | Optional `{name: string, csv: string}` | Filename and original CSV, included only on request |

### Settings

| Field | Type | Meaning |
| --- | --- | --- |
| `businessName` | String | Business name shown in stories |
| `businessType` | `"visits"`, `"orders"` or `"bookings"` | Unit used for activity |
| `reward` | String | Reward message |
| `brandColor` | `#RRGGBB` string | Theme colour |
| `logo` | Optional image data URL | PNG, JPEG or SVG. Package exports omit encoded logos of 200 kB or more |
| `slideOrder` | Optional array of slide IDs | Preferred order. Missing IDs follow in default order |
| `slides` | Optional object keyed by slide ID | Overrides with optional `enabled` (boolean), `title` (string) and `subtitle` (string) |
| `customSlides` | Optional array of `CustomSlide` objects | Block-built story, in playback order |
| `examples` | Optional object mapping variable names to strings | Editor preview values, with up to 60 entries and 200 characters per value |

### Customer entries

| Field | Type | Meaning |
| --- | --- | --- |
| `key`, `name` | String | Customer identifier and display name |
| `stats` | Customer stats object | Metrics in the following table |
| `slides` | Array of `{id, title, subtitle}` strings | Slides after applying settings, eligibility and template values |
| `rewardCode` | String | Stable customer reward code |
| `rewardUrl` | String or null | App base URL plus `#/reward/<code>`, or null when no base URL was supplied |

| Stats fields | Type | Meaning |
| --- | --- | --- |
| `customerKey`, `name`, `firstName`, `rewardCode` | String | Identity, display names and reward code |
| `count`, `perWeek` | Number | Activity count and average per week |
| `totalAmount` | Number or null | Sum of parsed amounts, or null without an amount column |
| `topItem`, `topItemCount` | String or null, integer | Most frequent item and its count |
| `topMonth`, `topMonthCount`, `months` | Integer, integer, 12 integers | Busiest month (January = 0), its count and counts by month |
| `weekdays` | Optional array of seven non-negative integers | Activity counts by weekday, Monday first. Older packages may omit this field. |
| `topWeekday`, `longestWeekStreak` | Integer | Busiest day (Monday = 0) and consecutive weeks of activity |
| `earlyShare`, `lateShare`, `weekendShare` | Number in 0–1 | Early, late and weekend proportions. Early and late can be null if timestamps lack times |
| `rank`, `topPercent` | Integer | Activity rank and percentile rounded up |
| `persona` | String | `vroegeVogel`, `nachtuil`, `weekendStrijder`, `nietTeStoppen` or `trouweFan` |
| `lowActivity` | Boolean | Fewer than five activity rows |

### Example

Two customers with one rendered slide shown for each.

~~~json
{
  "format": "rewrap/1",
  "generatedAt": "2026-12-12T10:00:00.000Z",
  "year": 2026,
  "settings": {"businessName":"FitLab Hasselt","businessType":"visits","reward":"10% off your next visit","brandColor":"#ff5a1f"},
  "mapping": {"customerKey":"id","customerName":"name","date":"date","time":null,"item":"activity","amount":null},
  "totalCustomers": 2,
  "skippedRows": 0,
  "customers": [
    {
      "key":"m1","name":"Mia Peeters","rewardCode":"WRAP26-8F2M","rewardUrl":null,
      "stats":{"customerKey":"m1","name":"Mia Peeters","firstName":"Mia","count":2,"perWeek":0,"totalAmount":null,"topItem":"Yoga","topItemCount":2,"topMonth":0,"topMonthCount":2,"months":[2,0,0,0,0,0,0,0,0,0,0,0],"topWeekday":0,"longestWeekStreak":2,"earlyShare":null,"lateShare":null,"weekendShare":0,"rank":1,"topPercent":50,"persona":"trouweFan","lowActivity":true,"rewardCode":"WRAP26-8F2M"},
      "slides":[{"id":"intro","title":"Mia, this was your 2026 at FitLab Hasselt","subtitle":"Tap to start"}]
    },
    {
      "key":"m2","name":"Leo Claes","rewardCode":"WRAP26-K9DQ","rewardUrl":null,
      "stats":{"customerKey":"m2","name":"Leo Claes","firstName":"Leo","count":1,"perWeek":0,"totalAmount":null,"topItem":"Spinning","topItemCount":1,"topMonth":1,"topMonthCount":1,"months":[0,1,0,0,0,0,0,0,0,0,0,0],"topWeekday":1,"longestWeekStreak":1,"earlyShare":null,"lateShare":null,"weekendShare":0,"rank":2,"topPercent":100,"persona":"trouweFan","lowActivity":true,"rewardCode":"WRAP26-K9DQ"},
      "slides":[{"id":"intro","title":"Leo, this was your 2026 at FitLab Hasselt","subtitle":"Tap to start"}]
    }
  ]
}
~~~

## Slide templates

The IDs in default order are `intro`, `totaal`, `favoriet`, `ritme`, `topmaand`, `rang`, `cadeau` and `deelkaart`. A disabled or ineligible slide is omitted. In a title or subtitle override, `{firstName}`, `{year}`, `{business}`, `{reward}` and other known variables are replaced by the engine. Unrecognised placeholders stay visible. The exported slide text is already rendered. Use `slideVariables(id)` for the variable suggestions for a specific slide.

## Custom slides

When `settings.customSlides` is present, the player uses it in place of `customers[].slides`. An exported package still includes the standard rendered slide texts for consumers that use them. A Wrap can contain up to 40 custom slides, each with up to 40 blocks.

| Optional settings field | Entry fields | Limits |
| --- | --- | --- |
| `colors` | `id`, `name`, `value` strings | Up to 40 entries. Names have up to 40 characters. Values are `#RRGGBB`. |
| `images` | `id`, `name`, `src` strings | Up to 20 entries. Each `src` is a non-empty image data URL with the same format and size limit as block images. |
| `backgrounds` | `id`, `name`, `src` strings | Up to 20 entries. Each `src` follows the same format and size limit as block images. |
| `audio` | `id`, `name`, `src` strings | Up to five entries. Each `src` is a base64 `data:audio/` URL of under 2,000,000 characters, with subtype `mpeg`, `mp3`, `wav`, `ogg`, `mp4` or `aac`. |
| `musicId` | String | ID of the named story audio, up to 64 characters. Without it, the player can use the default track. |
| `values` | `id`, `name`, `value` strings | Up to 60 entries. Names start with an ASCII letter and contain up to 32 ASCII letters, digits or underscores. Values have up to 200 characters. Use `{name}` to refer to the value in block text. |

| `CustomSlide` field | Type | Meaning |
| --- | --- | --- |
| `id`, `name` | String | Slide identifier and editor label |
| `theme` | `ink`, `brand` or `tint` | Slide palette based on the brand colour |
| `bgColorId` | Optional string, up to 64 characters | ID of the named colour used as the background, overriding the theme background |
| `bgImageId` | Optional string, up to 64 characters | ID of a named background image or GIF drawn over the background colour |
| `flow` | Optional `{kind, colors?, speed?}` | Generated moving background. `kind`: waves, silk, aurora, mesh, dunes, lava, ripple, nebula, ribbons, sunset. `colors`: up to 4 `#RRGGBB` (waves, aurora, ripple use 1; dunes, lava, nebula 2; silk, ribbons, sunset 3; mesh 4). `speed`: 0 (still) to 3, default 1. Drawn over the colour, under `bgImageId` |
| `layout` | Optional `center`, `top`, `bottom`, `stat`, `imageTop`, `imageFull` or `chart` | Last layout preset applied. The block positions define the rendered arrangement. |
| `transition` | Optional `none`, `fade`, `slide` or `zoom` | Slide entrance, default `fade` |
| `when` | Optional formula string of up to 300 characters | Show the slide when the formula is truthy. An empty string shows it to everyone. Takes precedence over `show`. |
| `show` | Optional legacy visibility rule | `always` or omitted shows the slide to everyone. `regulars` requires at least five activity rows. `top` requires at least five rows and `topPercent <= 30`. `hasItem` requires a favourite item. |
| `blocks` | Array of `Block` objects | Elements on the slide |

| `Block` field | Type | Meaning |
| --- | --- | --- |
| `id` | String | Block identifier |
| `kind` | `text`, `number`, `chart`, `image`, `qr`, `icon`, `share` or `shape` | Content to render |
| `x`, `y`, `w`, `h` | Finite numbers from −50 to 150 | Position and dimensions on the 9:16 slide. `x` and `w` are percentages of slide width. `y` and `h` are percentages of slide height. The origin is the top left. |
| `text` | Optional string, up to 500 characters | Template with `{variables}` for text, number, QR content or a share label |
| `size` | Optional finite number from 0.5 to 80 | Font size as a percentage of slide width |
| `weight` | Optional integer from 100 to 900 | Font weight |
| `align` | Optional `left`, `center` or `right` | Text alignment |
| `color` | Optional `#RRGGBB` string or empty string | Text colour. Empty uses the theme colour. |
| `colorId` | Optional string, up to 64 characters | ID of the named text colour, overriding `color` |
| `italic`, `uppercase` | Optional booleans | Text styling |
| `src` | Optional image data URL or empty string | PNG, JPEG, SVG or GIF. The URL must be under 1,400,000 UTF-8 bytes. Empty or omitted uses the business logo. |
| `imageId` | Optional string, up to 64 characters | ID of the named image, overriding `src` |
| `rotation`, `opacity` | Optional numbers | Block rotation from −360° to 360° and opacity from 0 to 1 |
| `anim` | Optional `none`, `fade`, `rise`, `pop`, `slide`, `zoom` or `wipe` | Block entrance, default `rise`. `none` also disables number count-up and chart growth. |
| `animMs` | Optional number from 100 to 5000 | Entrance duration in milliseconds, default 600 (1200 for numbers and charts) |
| `animDelay` | Optional number from 0 to 5000 | Entrance delay in milliseconds, default 120 plus 90 times the zero-based block index |
| `shape` | Optional `rect`, `ellipse`, `triangle` or `line` | Geometry for a shape block |
| `fill`, `stroke` | Optional `#RRGGBB` strings or empty strings | Shape fill and border. Empty omits that paint. |
| `fillColorId`, `strokeColorId` | Optional strings, up to 64 characters | Named colour IDs that override `fill` and `stroke` |
| `strokeWidth`, `radius` | Optional numbers | Border width from 0 to 20 percent of slide width. Rectangle corner radius from 0 to 50 percent of its shorter side. |
| `chartType` | Optional `bar`, `line`, `area` or `donut` | Chart style, default `bar` |
| `chartData` | Optional `months`, `weekdays` or `dayparts` | Monthly counts (default), Monday-first weekday counts or activity shares before 9, from 9 to 19, and from 19 onward. Missing data gives an empty series. |
| `chartValues`, `chartLabels` | Optional booleans | Show chart values on bars, points or segments (default `false`) and axis or legend labels (default `true`) |

Block text accepts `{firstName}`, `{year}`, `{business}`, `{n}`, `{count}`, `{perWeek}`, `{amount}`, `{item}`, `{topItemCount}`, `{month}`, `{topMonthCount}`, `{weekday}`, `{streak}`, `{pct}`, `{personaTitle}`, `{personaText}`, `{rank}`, `{top}`, `{rankTitle}`, `{totalCustomers}`, `{reward}` and `{code}`. The player resolves these from customer and business data. `settings.examples` applies only to the editor preview. [AI design guide](AI-GUIDE.md)

## Customer CSV

`customersCsv(pkg)` exports UTF-8 with a BOM and RFC 4180 quoting and line endings. Columns are `name,key,count,persona,favourite,top_month,rank,reward_code,reward_url,headline`. Persona and month values are English labels. The headline is the title of the first exported slide, if present.

Rewrapkit processes CSVs locally and writes export downloads to the user's machine. The package can contain customer identities and activity data. The source CSV is included only when requested.

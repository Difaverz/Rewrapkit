# Embed a Rewrapkit story

Run `npm run build` and open `embed-demo.html` on your deployed site to see two sample stories. To embed a story on another site, serve `public/embed/rewrap-embed.js` and a [Wrap package](FORMAT.md) as static files. Load the module once per page.

~~~html
<script type="module" src="./embed/rewrap-embed.js"></script>
<rewrap-story src="./examples/fitlab-package.json" customer="Lotte Peeters"></rewrap-story>
~~~

| Attribute | Behaviour |
| --- | --- |
| `src` | URL of a Wrap package JSON. Use a URL the page can fetch. |
| `customer` | Customer key or display name, matched without regard to case or accents. Omit it to use the first customer. |
| `autoplay` | Boolean attribute. Its presence starts playback automatically. The default is to show “Tap to start”. |
| `width` | CSS width, default `360px`. The story maintains a 9:16 aspect ratio. |

Playback in the embed is silent. If the customer's package record contains an HTTP or HTTPS `rewardUrl`, the reward slide shows a QR code linked to it. Otherwise it displays the reward code.

The embed renders `settings.customSlides` when present, using the matched customer's stats for slide visibility and template variables.

## Pass a package object

Once the element is registered, assign a parsed package object to its `package` property. It takes precedence over `src`. Set it to `null` or `undefined` to return to the URL.

**Plain JavaScript**

~~~js
await customElements.whenDefined('rewrap-story');
document.querySelector('rewrap-story').package = packageData;
~~~

**React**

~~~jsx
function CustomerStory({ packageData }) {
  const ref = React.useRef(null);
  React.useEffect(() => { ref.current.package = packageData; }, [packageData]);
  return <rewrap-story ref={ref} customer="Lotte Peeters" />;
}
~~~

**Vue**

Configure `rewrap-story` as a custom element in Vue's template compiler.

~~~vue
<template>
  <rewrap-story :package.prop="packageData" customer="Lotte Peeters" />
</template>
~~~

## Events and styling

- `rewrap:ready` carries `event.detail.customer`, the matched customer record from the package.
- `rewrap:error` carries `event.detail.message`, the same message displayed in the story element.

Listen on `<rewrap-story>` with `addEventListener`. The component styles live in its open shadow root. Set page layout, position and sizing on the host element.

## Use the standalone engine

Run `npm run build:engine`. The engine module includes the CSV parser and works without React. TypeScript declarations are in `dist-engine/types/`, starting with `index.d.ts`.

~~~js
import { buildPackage, DEFAULT_SETTINGS, loadDataset } from './dist-engine/rewrap-engine.js';

const dataset = loadDataset(csvText);
const settings = { ...DEFAULT_SETTINGS, businessName: 'FitLab Hasselt' };
const packageData = buildPackage(dataset, settings);
~~~

For reward links, pass `{ origin }` as the third argument to `buildPackage`, using your Rewrapkit base URL. Omit it when the story should display only the reward code.

## Use the MCP server

The local MCP server builds the same package from a CSV. After [building the server](../mcp/README.md), register it and call `export_wrap_package` with a CSV path.

~~~sh
claude mcp add rewrapkit -- node /absolute/path/to/rewrapkit/mcp/dist/mcp/src/index.js
~~~

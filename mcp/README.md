# Rewrapkit MCP server

From the repository root, build and register the local stdio server with Claude Code:

```powershell
npm --prefix mcp run build
claude mcp add wrapped -- node C:/Other/soft/Rewrapkit/mcp/dist/mcp/src/index.js
```

The server runs over local stdio. CSV and settings file paths may be absolute or relative to the project root and must stay within the project.

- `analyze_customers({ csvPath })` returns the detected mapping, confidence, counts, year, skipped rows, and whether an amount column is present.
- `list_top_customers({ csvPath, n? })` returns each customer's rank, name, count, and persona, up to 10 by default.
- `get_customer_wrap({ csvPath, customer, businessName? })` returns one customer's stats and English slides. The search accepts a name or key.

- `export_wrap_package({ csvPath, businessName?, origin? })` returns the portable package as JSON. It includes reward URLs when an origin is supplied.
- `get_design_guide()` returns the [AI design guide](../docs/AI-GUIDE.md).
- `get_variables({ csvPath, customer? })` returns all variables for one customer, with the shortest and longest values and representative samples across the CSV. The default customer is rank 1.
- `lint_wrap({ csvPath, settings })` returns `valid`, path-specific validation `errors` and design `issues` for the whole dataset. `valid` refers to the settings format.
- `preview_wrap({ csvPath, settings, customer? })` shows the customer's visible slides in order and explains which formulas hide slides. The default customer is rank 1.
- `write_wrap_package({ csvPath, settings, name })` writes a validated package to `public/ai/<slug>.json` and returns its local preview URL. If the filename exists, a suffix keeps both versions.

For linting, previewing and writing, `settings` can be a JSON object or a path to a project JSON file containing settings or a Wrap package. Follow the [AI design guide](../docs/AI-GUIDE.md) for the full authoring workflow.

Generated packages embed the original CSV and are ignored by Git. Keep them on your machine outside published builds. Vite copies files under `public/` into a production build, so move generated packages out of `public/ai/` before building for deployment.

Run the gym fixture smoke test from the repository root with `node mcp/smoke.mjs`.

# Rewrapkit MCP server

From the repository root, build and register the local stdio server with Claude Code:

```powershell
npm --prefix mcp run build
claude mcp add wrapped -- node C:/Other/soft/Rewrapkit/mcp/dist/mcp/src/index.js
```

All four tools read CSV files inside the Rewrapkit project. Paths may be absolute or relative to the project root.

- `analyze_customers({ csvPath })` returns the detected mapping, confidence, counts, year, skipped rows, and whether an amount column is present.
- `list_top_customers({ csvPath, n? })` returns each customer's rank, name, count, and persona, up to 10 by default.
- `get_customer_wrap({ csvPath, customer, businessName? })` returns one customer's stats and English slides. The search accepts a name or key.

- `export_wrap_package({ csvPath, businessName?, origin? })` returns the portable package as JSON. It includes reward URLs when an origin is supplied.

Run the gym fixture smoke test from the repository root with `node mcp/smoke.mjs`.

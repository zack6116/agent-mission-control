---
name: agent-mission-control
description: Inspect local Agent Mission Control probes, summarize pending review drafts, and execute Accept/Archive actions only after explicit human confirmation.
---

# Agent Mission Control Skill

Use this skill when the user asks to check their local Agent Mission Control studio status, inspect probe health, list or summarize pending review drafts, or approve/archive a draft.

## Local Security & Connection Rules

- Only connect to local loopback endpoints (`http://127.0.0.1:<port>` or `http://localhost:<port>`). Never send studio data to external hosts.
- Default endpoint: `http://127.0.0.1:18879` (Demo) or `http://127.0.0.1:8790` (Local Default). Always normalize `localhost` to `127.0.0.1` so the `Host` and `Origin` headers match `server.py`.
- If the local server is offline, report the exact loopback URL and suggest starting it with:
  ```bash
  python3 server.py --demo --port 18879
  ```

## Recommended Workflow

1. **Quick Status Check**: Call `amc_get_summary` (or `GET /api/summary`) to get studio name, mode (`demo` / `local`), core count, lane count, pending review count, review titles, and image count without triggering heavy probes.
2. **Full Inspection**: Call `amc_get_state` (or `GET /state`) when the user asks for per-node probe statuses (`Online` / `Offline` / `On time` / `Overdue` / `Simulated`), lane step breakdowns, or full Markdown bodies of pending drafts.
3. **Human-in-the-Loop Review Decisions**:
   - Present the draft title, key excerpt, and recommended decision (`accept` or `archive`).
   - **Never call `amc_decide_review` (`POST /accept` or `POST /archive`) without explicit confirmation from the user** naming the target draft and desired action.
   - After approval or archiving, confirm the updated pending count returned by the server.

## Companion MCP Server

Start the zero-dependency stdio MCP server shipped alongside this skill:

```bash
python3 integrations/orca-skill-mcp/amc_mcp.py --url http://127.0.0.1:18879
```

You can also configure the endpoint via the `AMC_URL` environment variable.

### Exposed Tools

| Tool | Purpose | Mutating? |
| --- | --- | --- |
| `amc_get_summary` | Fast directory/summary snapshot (`GET /api/summary` with `/state` fallback) | No |
| `amc_get_state` | Full studio topology, probes, review bodies, and gallery (`GET /state`) | No |
| `amc_decide_review` | Execute `accept` or `archive` on a review draft by `id` | Yes (requires explicit user confirmation) |

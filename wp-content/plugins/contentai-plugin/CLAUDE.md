# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

ContentAI is a WordPress plugin that integrates AI-powered content writing and SEO analysis into the Gutenberg block editor. The git repo tracks **two directories** at WordPress root level:

1. **`wp-content/plugins/contentai-plugin/`** — PHP plugin + React frontend that injects into Gutenberg
2. **`api/`** — Deno + Hono server that proxies AI requests through OpenRouter + PocketBase

The git repo root is at `/Applications/XAMPP/xamppfiles/htdocs/wordpress/`. See `.gitignore` for what is tracked.

## Build Commands

### Plugin Frontend (Vite + React)
```bash
# Run from wp-content/plugins/contentai-plugin/
npm run build          # Production build → dist/
npm run dev            # Watch mode (full rebuild on change)
```

Two Vite entry points:
- `src/editor/index.jsx` → `dist/editor.js` — Gutenberg sidebar plugin
- `src/calendar/index.jsx` → `dist/calendar.js` — `/calendar` admin page

### API Backend (Deno)
```bash
cd api
deno task dev          # Dev with --watch
deno task start        # Production start
deno test              # Run all tests in api/tests/
deno test tests/foo.test.ts   # Run a single test file
```

### Docker (full stack)
```bash
docker-compose up       # Runs API on 127.0.0.1:3000
```

## Environment Variables (API)

Set in `api/.env` for local dev. All optional except `OPENROUTER_API_KEY`.

| Variable | Default | Notes |
|----------|---------|-------|
| `OPENROUTER_API_KEY` | — | Required |
| `TAVILY_API_KEY` | — | Required for web search |
| `OPENROUTER_MODEL` | `openai/gpt-4o-mini` | Primary AI model |
| `OPENROUTER_MODEL_FALLBACK` | `openai/gpt-4o` | Auto-used on 429/503/529 |
| `OPENROUTER_BASE_URL` | `https://openrouter.ai/api/v1` | |
| `PORT` | `3000` | |
| `FREE_LIMIT` | `5` | Free posts/month |
| `PB_URL` | — | Enables PocketBase storage |
| `PB_ADMIN_TOKEN` | — | PB auth (token or user+pass) |
| `PB_USER` / `PB_PASS` | — | PB auth alternative |

Without `PB_URL`, storage falls back to JSON files (`api/src/data/licenses.json`, `api/src/data/usage.json`).

## Architecture

### Plugin Frontend (`src/`)

Two independent React apps. WordPress packages (`@wordpress/*`) are **externalized** — accessed via `wp.*` globals at runtime, not bundled. CSS Modules used throughout.

**Gutenberg Editor** (`src/editor/`):
- `index.jsx` — Calls `wp.plugins.registerPlugin('contentai', { render: () => <App /> })`
- `App.jsx` — Root: manages `panelOpen`, `keyword`, `results[]`
- `left-panel/LeftPanel.jsx` — Injected into Gutenberg DOM via `createPortal` (targets `.edit-post-layout__content` or equivalent). Handles streaming generate, settings dropdown, usage badge, contextual error display
- `floating-toolbar/FloatingToolbar.jsx` — Listens to `selectionchange`, appears over selected text for rewrite actions (rewrite/shorter/longer/simpler)
- `top-bar/TopBar.jsx` — Toggle button in editor top bar

**Calendar** (`src/calendar/`):
- `CalendarApp.jsx` — Fetches drafts + scheduled posts, manages state
- `CalendarGrid.jsx` — Monthly grid with drag-and-drop
- `Sidebar.jsx` — Draft list (drag source)
- `ScheduleModal.jsx` — Time picker, calls `/wp-json/contentai/v1/schedule`

**API client** (`src/lib/api.js`):
- `api.generateStream()` — async generator, reads stream line-by-line, yields progress, parses `[DONE] {...}` / `[ERROR] ...`
- `api.rewrite()` — standard POST, returns JSON
- Auto-injects `x-license-key` + `x-site-url` from `window.contentaiData`

### PHP Plugin (`contentai.php`)

- Auto-detects local vs production API URL (localhost → localhost:3000, else PocketBase cloud)
- Custom REST routes at `/wp-json/contentai/v1/`: `GET /posts`, `POST /posts`, `GET /categories`, `POST /schedule`
- AJAX fallback (`wp_ajax_contentai_api`, `wp_ajax_contentai_schedule`) for when REST API is blocked
- Injects `window.contentaiData` via `wp_localize_script` (apiUrl, licenseKey, siteUrl, isPro, usedCount, freeLimit, etc.)
- Adds `type="module"` to Vite script tags via `script_loader_tag` filter
- Inline CSS adjusts Gutenberg layout when left panel is open (`.contentai-left-open` body class)

### API Backend (`api/src/`)

**Entry & routing:**
- `main.ts` → `app.ts` (Hono) → `router.ts`
- `router.ts` registers `/license` routes **before** the license middleware (avoids chicken-egg), then mounts middleware, then `/generate`, `/rewrite`, `/meta`, `/logs`

**License middleware** (`src/middleware/license.ts`):
1. `x-license-key` + `x-site-url` → verify key, set `AuthContext` (pro or free) → continue
2. Only `x-site-url` → free tier, check usage → continue or 429
3. Neither → 401

Verification results cached in-memory for **5 minutes** (Map in `src/services/license/service.ts`).

Demo license activation is disabled by default. Only enable `CONTENTAI_ENABLE_DEMO_LICENSES=true` in isolated local development.

**Agent pipeline** — `POST /api/generate` streams through:

```
resolveFrameworkPlan()           ← src/agents/planner/strategy.ts
  ↓
runResearchAgent()               ← src/agents/research/run.ts (once, shared across N posts)
  ↓
for i = 1..N:
  runWriterAgent()               ← src/agents/writer/run.ts
  needsEditorialReview()         ← src/agents/editor/reviewGate.ts (structural checks)
  if fail → runRevisionLoop()    ← src/agents/editor/revisionLoop.ts
    ├─ runEditorAgent()          ← AI review (JSON output: scores + issues)
    └─ runWriterAgent() again    ← rewrite with feedback (max 1 rewrite, 2 reviews)
  ↓
[DONE] { posts: [...] }
incrementUsage()                 ← after stream closes, free tier only
```

**Planner** (`src/agents/planner/strategy.ts`):
- Detects keyword intent via regex: `how_to | comparison | listicle | transactional | story | informational`
- Scoring system picks best framework: `adaptive_hybrid`, `eeat_skyscraper`, `howto`, `pas`, `aida`
- Builds `strategyHint` (5 mandatory layers: intent fit, credibility, readability, actionability, SEO natural) injected into Writer prompt

**Editor Gate** (`src/agents/editor/reviewGate.ts`):
- Structural checks: H1 count, word count, H2 count, list presence (howto), FAQ section (long-form/eeat)
- If all pass → skip AI editor (saves tokens)
- Thresholds defined in `src/config/content.ts`

**Content constants** (`src/config/content.ts`): All tunable limits live here — `MAX_REWRITE_ATTEMPTS=1`, `MAX_EDITOR_REVIEWS=2`, `WRITER_MAX_TOKENS_BY_LENGTH`, `EDITOR_GATE_MIN_WORDS_BY_LENGTH`, etc.

**AI service** (`src/services/ai/openrouter.ts`):
- Uses OpenAI SDK pointed at OpenRouter
- `aiComplete()` auto-falls back to `OPENROUTER_MODEL_FALLBACK` on 429/503/529
- `parseJSON()` strips markdown fences before parsing — handles AI responses wrapped in ` ```json ``` `

**License storage** (`src/services/license/storage.ts`):
- `USE_PB = !!PB_URL && !!(PB_ADMIN_TOKEN || (PB_USER && PB_PASS))`
- All storage operations branch on `USE_PB` — same interface either way
- Usage tracked by `domain_id` (deterministic hash from hostname) + `month` key (`YYYY_MM`)

## Testing

No automated test runner is configured for the plugin frontend. The API has Deno tests in `api/tests/`.

Manual test checklist: see `TESTING.md`. Key flows to verify after changes:
- Generate from Gutenberg left panel (streaming + insert blocks)
- Free quota enforcement (429 at limit, count increments correctly)
- Calendar drag-and-drop scheduling (AJAX + REST both paths)
- License activation + 24h re-verify cycle (PHP side)

## Key Details

- **UI language**: Vietnamese throughout (prompts, error messages, UI labels)
- **Auth headers**: `x-license-key` (Pro) + `x-site-url` (both tiers) — JWT was removed
- **`window.contentaiData`**: injected by PHP, consumed by React. Contains `apiUrl`, `licenseKey`, `siteUrl`, `isPro`, `usedCount`, `freeLimit`, `usageAvailable`
- **Framework selection**: user picks from `auto | adaptive_hybrid | eeat_skyscraper | howto | pas | aida` — `auto` runs the planner scoring
- **Stream protocol**: plain text, one line per chunk. `[DONE] <json>` signals completion. `[ERROR] <message>` signals failure
- **Gutenberg injection**: LeftPanel uses `createPortal` into a `<div id="contentai-left-panel">` inserted as first child of the editor layout. Body class `contentai-left-open` triggers CSS that shrinks the editor content area

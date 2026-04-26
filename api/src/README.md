# Source Map

Muc tieu cua `src/` la de nhin cay thu muc la hieu ngay request di qua dau va luong AI nam o dau.

## Flow chinh

`main.ts -> app.ts -> router.ts -> controllers -> dto -> services -> agents`

## Thu muc

- `app.ts`
  - dung Hono app, middleware global, error handler
- `router.ts`
  - map route tong va gan middleware route-level
- `controllers/`
  - nhan request, goi dto + services, tra response
- `dto/`
  - parse request body/query/header thanh input ro rang
- `middleware/`
  - middleware auth/license/quota
- `services/`
  - business logic va infra service
  - `ai/`: OpenRouter
  - `license/`: application, service, storage
  - `content/`: service cho generate/meta/rewrite
  - `logs/`: logger + in-memory log store
  - `search/`: Tavily/web search
- `agents/`
  - luong AI da duoc nhom theo vai tro
  - `planner/`: chon framework va strategy
  - `research/`: `run.ts`, `prompt.ts`, `queries.ts`
  - `writer/`: `run.ts`, `prompt.ts`
  - `editor/`: `revisionLoop.ts`, `reviewGate.ts`, `prompt.ts`
  - `orchestrator/`: `run.ts`, `builders.ts`
- `prompts/`
  - prompt dung chung, khong thuoc rieng 1 agent flow
  - hien con `meta.ts`, `rewrite.ts`, `system.ts`, `mod.ts`
- `types/`
  - type dung chung, khong phu thuoc service layer
- `config/`
  - env va content rules/constants
- `utils/`
  - helper thap tang
- `data/`
  - JSON fallback cho license/usage

## Flow generate

1. `controllers/generate.ts`
2. `dto/generate.ts`
3. `services/content/generate.ts`
4. `agents/orchestrator/run.ts`
5. `agents/planner/strategy.ts`
6. `agents/research/run.ts`
7. `agents/writer/run.ts`
8. `agents/editor/revisionLoop.ts`

## Quy uoc doc code

- Muon sua contract HTTP: vao `controllers/` + `dto/`
- Muon sua logic license/quota: vao `services/license/`
- Muon sua luong AI generate: vao `agents/orchestrator/`
- Muon sua prompt cua agent: vao prompt nam cung folder agent do
- Muon sua prompt meta/rewrite: vao `prompts/`

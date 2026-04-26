# Agents Map

Muc tieu cua `agents/` la de nhin folder la biet:
- agent nao lam gi
- prompt nam o dau
- luong generate chay qua cac phase nao

## Thu muc

- `planner/`
  - `strategy.ts`: chon framework/content strategy truoc khi viet
  - khong co prompt rieng
- `research/`
  - `run.ts`: chay research agent
  - `prompt.ts`: prompt danh cho research agent
  - `queries.ts`: build search queries
- `writer/`
  - `run.ts`: chay writer agent
  - `prompt.ts`: prompt danh cho writer agent
- `editor/`
  - `revisionLoop.ts`: review va sua draft theo vong lap
  - `reviewGate.ts`: quyet dinh co can sua tiep hay khong
  - `prompt.ts`: prompt danh cho editor/reviewer
- `orchestrator/`
  - `run.ts`: dieu phoi toan bo pipeline
  - `builders.ts`: helper build message/result cho orchestrator

## Flow generate

1. `planner/strategy.ts`
2. `research/run.ts`
3. `writer/run.ts`
4. `editor/reviewGate.ts`
5. `editor/revisionLoop.ts`

## Quy uoc

- Prompt cua agent nao thi nam trong folder agent do
- Orchestrator chi dieu phoi, khong chua prompt rieng
- Prompt dung chung khong thuoc rieng agent flow thi de o `../prompts/`

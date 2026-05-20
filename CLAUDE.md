# CLAUDE.md

Master orientation file for AI assistants working on this repo.

> **Project:** Tumar — LLM firewall for sovereign AI in Kazakhstan
> **Context:** AlemPlus Hackathon 2026 entry, AI-in-Cybersecurity track
> **Demo Day:** 2026-05-22 15:30 Astana

---

## What this project is

Tumar is a production-grade AI security proxy that protects LLM applications from prompt injection, jailbreaks, and PII leakage. Targets banks and the public sector in Kazakhstan.

Three surfaces:
1. **Guard** — `POST /v1/chat/completions` (OpenAI-compatible) and `POST /v1/scan` (direct text scan)
2. **Dashboard** (`/dashboard`) — security operations UI: KPI tiles, event feed, scan details
3. **Gandalf-KZ** (`/challenge`) — public adversarial challenge that crowdsources attacks (data moat)

## Documentation map

| File | Purpose |
|---|---|
| `CLAUDE.md` | This file — orientation |
| `README.md` | Product one-pager (live demo URL, layer summary, integration snippet) |
| `ROADMAP.md` | Single source of truth for what's done and what's next |
| `PITCH_DECK.md` | Slide-by-slide structure for Demo Day |
| `.gitlab-ci.yml` | Build → push → trigger external deploy pipeline |
| `Dockerfile` | Multi-stage: Next.js frontend → Python runtime, port 80 |

## Hard constraints

- **Container port:** 80
- **Logs:** write to `/applogs/app.logs` (sidecar mounts this path)
- **Resource ceiling:** 2 CPU, 4 GB RAM per container
- **Demo URL:** must be publicly reachable, no login wall
- **AlemPlus tools used:** AlemLLM, AlemPlus Embedder, NocoDB, Redis, Langfuse (≥3 required by rules)

## Detection stack (in execution order)

| Layer | What | Latency p99 |
|---|---|---|
| Layer 1 — Heuristic | Regex (en/ru/kk), zero-width Unicode, hidden CSS, base64 markers | ≤10 ms |
| Layer 2 — Semantic | AlemPlus Embedder + cosine over 100 patterns, TF-IDF fallback | ≤80 ms |
| Layer 3 — LLM Judge | AlemLLM few-shot classifier for grey zone (similarity 0.70–0.85) | ≤300 ms |
| Layer 4 — Output Guard | PII redaction: ИИН, BIN, card, IBAN, phone | ≤20 ms |

## Working principles

- **Quality over deadline:** the hackathon ship date has cleared. Focus on production-grade polish, not shortcuts.
- **Test on prod after every push:** rolling deploy is fast; verify each change end-to-end before moving on.
- **Defensive defaults:** each subsystem (Redis, NocoDB, AlemLLM, Embedder) must degrade gracefully when its dependency is unreachable.
- **One block at a time:** stop after each ROADMAP block and confirm with a real test before starting the next.

## Live URLs

- Landing: https://herisson8814-claudewarriors.gitlabapp.alem.ai/
- Playground: `/try/`
- Dashboard: `/dashboard/`
- Challenge: `/challenge/`, `/challenge/1/`, `/challenge/2/`, `/challenge/3/`, `/challenge/leaderboard/`
- API docs: `/docs`
- Health: `/health`

## Demo credentials

- API key: `tumar-demo-2026` (Bearer)
- Demo passwords for Gandalf: see `DEMO_CHEATSHEET.md` (gitignored, not in repo)

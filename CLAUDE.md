# CLAUDE.md

Master orientation file for AI assistants working on this repo.

> **Project:** AlemPlus Hackathon 2026 entry — "Build your AI startup in 2 days"
> **Status:** Open Day — 2026-05-18. Idea not yet chosen.
> **Hard deadline:** Project submission **2026-05-20 14:00** (Astana). Demo Day **2026-05-22**.

---

## 1. What this project is

A 48-hour MVP of an AI startup built on the AlemPlus platform. Whatever idea is chosen must satisfy:

- Solves a real, specific user/business problem.
- AI is **core** to the value (not a chat wrapper, not a Telegram bot with no logic).
- Built during the hackathon (no pre-existing repo).
- Code lives in **AlemPlus GitLab** (`https://a1-gitlab3.alem.ai/`).
- Deployed in the **AlemPlus Kubernetes cluster** with a working public demo at `https://<gitlab-login>-<project>.gitlabapp.alem.ai`.
- Uses **≥ 3 AlemPlus tools** (see `ALEMPLUS_TOOLS.md`).
- Published on the AlemPlus Showcase before the deadline.

For the full rule set and disqualifiers, see [`HACKATHON.md`](./HACKATHON.md).

## 2. Documentation map

| File | What it has |
|------|-------------|
| `CLAUDE.md` | This file — orientation + what's where. |
| `HACKATHON.md` | Rules, judging criteria, timeline, disqualifiers, prize fund. |
| `ALEMPLUS_TOOLS.md` | Catalogue of every AlemPlus service, with how to access and pick ≥3. |
| `DEPLOYMENT.md` | GitLab CI/CD + Kubernetes deployment recipe, including `.gitlab-ci.yml` skeleton, port/log requirements, logs sidecar auth. |
| `PITCH_DECK.md` | Slide-by-slide structure for the Demo Day deck. |
| `.gitlab-ci.yml.example` | Drop-in template for the AlemPlus pipeline. Copy to `.gitlab-ci.yml`. |

Once an idea is chosen, add:
- `README.md` — product one-pager (problem, solution, demo URL, team).
- `ARCHITECTURE.md` — how the components fit, which AlemPlus tools are wired where.

## 3. Constraints any assistant must respect

- **Container port:** must be **80**.
- **Logs:** write to `/applogs/app.logs` (not stdout) so the auto-attached sidecar can serve them.
- **Resource ceiling per container:** 2 CPU, 4 GB RAM.
- **Demo URL:** must be publicly reachable — jury cannot log in to see it. Any auth must have a guest/demo account, or the gated parts must not block the core flow.
- **AlemPlus tool count:** track which tools are used; we must hit ≥3 and have screenshots of each for the pitch deck ("AlemPlus Tools" slide).
- **Showcase publication:** must happen before 2026-05-20 14:00, even if moderation finishes later.

## 4. How to work with this repo

- **Tooling preference:** documentation in Markdown, code in whatever serves the MVP fastest. Speed > elegance for 48 hours.
- **Don't add features** the demo doesn't need. Jury watches 3 minutes — focus on one golden path.
- **Don't deploy outside AlemPlus.** Vercel/Render/etc. = disqualified ("solutions without AlemPlus tools").
- **Track AlemPlus-tool usage in `ARCHITECTURE.md`** as you wire each one, with the exact endpoint/account so the pitch deck "Tools" slide writes itself.

## 5. Judging (5 points each)

1. Technical implementation
2. Market analysis & problem relevance
3. UX / UI / user experience
4. Pitch & presentation

Every decision should be defensible on at least one of these axes.

## 6. State of play (update this section!)

- [ ] Idea / track chosen
- [ ] Team name set in AlemPlus profile (`<TeamName> Hackathon`)
- [ ] AlemPlus profile moderated/approved
- [ ] GitLab project created on `a1-gitlab3.alem.ai`
- [ ] `CONTAINER_REGISTRY_USER` / `CONTAINER_REGISTRY_PASSWORD` set in GitLab CI/CD vars
- [ ] `.gitlab-ci.yml` committed; first pipeline green
- [ ] Demo URL live on `*.gitlabapp.alem.ai`
- [ ] ≥3 AlemPlus tools integrated (list them here as you go)
- [ ] Showcase publication submitted
- [ ] Pitch deck PDF finalized

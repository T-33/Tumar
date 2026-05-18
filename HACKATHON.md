# HACKATHON.md — AlemPlus Hackathon 2026

**Theme:** Build your AI startup in 2 days
**Format:** Hybrid
**Dates:** 18–22 May 2026

---

## Timeline (Astana time)

### 18 May — Open Day
- 10:30 Opening
- 11:30 AlemPlus platform registration
- 13:00 Lunch
- 14:00 Hackathon + quest start
- 15:00 Check-in

### 19 May — Build
- 11:00 Check-in
- 13:00 Lunch/snacks
- 15:00 Check-in

### 20 May — Submission day
- 10:00 Final check-in
- 11:00 Lunch/snacks
- **14:00 PROJECT SUBMISSION DEADLINE**

### 21 May — Expert review
- 15:00 Astana tour (Red Bus)
- 23:59 Finalists announced

### 22 May — Demo Day
- 15:30 Opening
- 16:00 Finalist pitches
- 17:00 Reception
- 17:30 Awards

Check-ins are walk-in, ~10 min per team. Come with concrete blockers / specific business or technical questions for the mentors.

---

## Five phases

1. **Idea** — find a real problem in your track and the AI solution for it.
2. **Build** — 48 hours to a working MVP.
3. **Submit** — through the official form before the deadline.
4. **Expertise** — jury technical review of MVPs.
5. **Demo Day** — 3-minute pitch + 2-minute Q&A.

---

## What must be submitted

| Deliverable | Where |
|-------------|-------|
| Working public demo at `*.gitlabapp.alem.ai` | Deployed via AlemPlus GitLab → K8s |
| Source code | AlemPlus GitLab (`a1-gitlab3.alem.ai`) |
| Showcase listing | `plus.alem.ai` → Showcase → Publish |
| Pitch deck PDF (≤10 slides) | Submission form |

**Note on Showcase moderation:** it can finish *after* the deadline, but you must *submit* the publish request before the deadline.

---

## What gets you accepted vs. rejected

### ✅ Accepted
- Solves a real problem
- Meaningful use of AI
- Working MVP
- Open public link
- Hosted in AlemPlus GitLab
- Published on AlemPlus Showcase
- Built during the hackathon

### ❌ Rejected
- Chatbot/Telegram bot with no unique logic or value
- No AI component
- No AlemPlus tools used
- Pre-existing project
- Broken or unreachable demo

### 🚫 Forbidden (will be removed)
- Violation of Republic of Kazakhstan law
- Unlawful data processing
- Gambling
- Medical / legal advice
- Unethical content

---

## Judging — 5-point scale, 4 criteria

| Criterion | What jury looks for |
|-----------|---------------------|
| Technical implementation | Does it work, is the architecture coherent, did the team build it themselves |
| Market analysis & problem relevance | Is the problem real, is the market sized, is there a buyer |
| UX/UI | Can a stranger use it in 60 seconds, does it look intentional |
| Pitch & presentation | 3 minutes that make the jury understand and want to know more |

---

## Tracks (suggested, **not** mandatory)

- AI in Agriculture
- AI in Logistics
- AI in Finance
- AI in Tourism & Culture
- AI in Cybersecurity
- AI in GameDev

You can go off-track if the idea is strong.

---

## Demo Day format

- **3 minutes** — project pitch
- **2 minutes** — Q&A with jury

### Prize fund
- 🥇 1st — **$10,000**
- 🥈 2nd — **$5,000**
- 🥉 3rd — **$3,000**

All participants receive certificates.

---

## Hard constraints (repeat for emphasis)

- **Use ≥ 3 AlemPlus tools** — listed in `ALEMPLUS_TOOLS.md`. Include screenshots/proof on the pitch deck's "AlemPlus Tools" slide.
- **Code in AlemPlus GitLab**, deployed in AlemPlus Kubernetes.
- **Demo reachable** at `https://<gitlab-login>-<project-name>.gitlabapp.alem.ai`.
- **Published on Showcase** before the deadline.
- Container HTTP on **port 80**; logs to `/applogs/app.logs`.
- Resource limit: **2 CPU / 4 GB RAM** per container.

Docs: https://doc.alem.ai/ — go here first for any specific tool's setup.

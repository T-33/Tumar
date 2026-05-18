# DEPLOYMENT.md

How to ship to the AlemPlus GitLab + Kubernetes cluster.

---

## Architecture (what AlemPlus gives you for free)

```
   git push master
       │
       ▼
 ┌──────────────────────────┐
 │  AlemPlus GitLab CI/CD   │   a1-gitlab3.alem.ai
 │  builds Docker image     │
 │  pushes to registry      │
 └──────────────┬───────────┘
                │
                ▼
 ┌──────────────────────────┐
 │  AlemPlus K8s cluster    │
 │  deploys your container  │
 │  + sidecar for logs      │
 └──────────────┬───────────┘
                │
                ▼
  https://<login>-<project>.gitlabapp.alem.ai          ← your demo
  https://<login>-<project>.gitlabapp.alem.ai/logs     ← log viewer (basic auth)
```

You do not run `kubectl`, write Helm charts, or manage ingress. The pipeline does it.

---

## One-time setup

### 1. Create the project on AlemPlus GitLab
- Sign in at https://a1-gitlab3.alem.ai/
- New project → record your **login** and **project name** — these form the demo URL.
- Example: GitLab path `foo/bar` → demo at `https://foo-bar.gitlabapp.alem.ai`.

### 2. Set CI/CD variables
In the project: **Settings → CI/CD → Variables → Add variable**.

| Key | Value | Protect | Mask |
|-----|-------|---------|------|
| `CONTAINER_REGISTRY_USER` | your GitLab login | yes | yes |
| `CONTAINER_REGISTRY_PASSWORD` | your GitLab password | yes | yes |
| `DEPLOYMENT_LOGS_USER` | username for the `/logs` viewer | yes | yes |
| `DEPLOYMENT_LOGS_PASSWORD` | password for the `/logs` viewer | yes | yes |

For any AlemPlus tool API keys (AlemLLM, MinIO, etc.) add them here too — never commit them.

### 3. Add `.gitlab-ci.yml`
Copy `.gitlab-ci.yml.example` from this repo to `.gitlab-ci.yml` and commit. AlemPlus also keeps a reference copy in https://a1-gitlab3.alem.ai/root/example.

---

## Container contract (non-negotiable)

| Requirement | Reason |
|-------------|--------|
| **HTTP listener on port 80** | The ingress targets :80. Anything else → 502. |
| **Logs go to `/applogs/app.logs`** | The sidecar tails this file. Logs sent to stdout will not appear at `/logs`. |
| **Stay under 2 CPU / 4 GB RAM** | Default K8s limit. Request more via support if needed. |
| **Image must build in CI** | No `docker push` from a laptop — the pipeline owns the registry. |

### Minimal `Dockerfile` skeleton
```dockerfile
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
RUN mkdir -p /applogs
ENV PORT=80
EXPOSE 80
CMD ["python", "-u", "app.py"]
```

Adapt for Node, Go, etc. — only the **port-80 + `/applogs/app.logs`** rules are fixed.

### Logging pattern (Python example)
```python
import logging, os
os.makedirs("/applogs", exist_ok=True)
logging.basicConfig(
    filename="/applogs/app.logs",
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(message)s",
)
```
Anything you'd normally `print()` should go through this logger so jury can debug your demo by visiting `/logs`.

---

## Triggering a deploy

Any push to **master** runs the pipeline. View progress at **Build → Pipelines**.

```bash
git add .
git commit -m "deploy"
git push origin master
```

Pipeline stages (from the template):
1. **build** — `docker build` → push to GitLab registry
2. **deploy** — trigger AlemPlus deployment hook with your registry creds + log auth

When green, the demo URL is live within ~1 minute.

---

## Troubleshooting

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| Pipeline `build` fails on auth | `CONTAINER_REGISTRY_USER/PASSWORD` wrong or unset | Reset in Settings → CI/CD → Variables |
| Demo URL → 404 / 502 | App not listening on port 80 | Check `EXPOSE`/`ENV PORT` and bind address (`0.0.0.0`, not `127.0.0.1`) |
| `/logs` URL → 401 | Logs auth not provided | Set `DEPLOYMENT_LOGS_USER/PASSWORD` and re-run pipeline |
| `/logs` empty page | App writes to stdout, not `/applogs/app.logs` | Switch logger destination |
| OOM kill / crash loop | Hit 4 GB RAM ceiling | Reduce memory or request limit raise from support |
| Demo URL works for you, jury sees error | App requires login the jury can't get | Add a seeded demo account or unauthenticated golden path |

---

## Pre-submission checklist

- [ ] Demo URL opens in a private window (no cookies, no auth headers) and the core flow works.
- [ ] `/logs` URL responds (basic auth ok) and shows recent activity.
- [ ] Secrets only in CI/CD vars, never in the repo. Grep before submission: `git grep -i 'sk-\|password\|api.key'`.
- [ ] Pipeline green on the **submitted commit**, not just on `master`.
- [ ] ≥ 3 AlemPlus tools actually called by the deployed container (verify with `/logs`).
- [ ] Showcase publish form submitted (moderation can finish later).
- [ ] Pitch deck PDF includes screenshots from each integrated tool.

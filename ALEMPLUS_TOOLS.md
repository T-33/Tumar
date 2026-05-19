# ALEMPLUS_TOOLS.md

Catalogue of the AlemPlus platform services. **The MVP must use ≥ 3 of these** to be eligible (jury checks via the "AlemPlus Tools" slide).

Reference: https://doc.alem.ai/ • Services UI: https://plus.alem.ai/

---

## Catalogue

### 🧠 LLM tools (OpenAI-compatible APIs)
| Tool | What it is | Good for |
|------|-----------|----------|
| **AlemLLM** | Astana Hub's Kazakh-tuned MoE LLM (~247B params, MoE) | General reasoning + KZ-language tasks |
| **KazLLM** | Kazakh-focused LLM | KZ-specialized output |
| **GPT OSS** | Open-source GPT variant | General-purpose backup |
| **Gemma3 / Gemma4** | Google open-weight LLM | Lightweight tasks |
| **Qwen 3** | Qwen 3.x | Coding/multilingual |
| **Embedder** | Vector embeddings | RAG, semantic search |
| **Reranker** | Result reranking | Improve RAG precision |
| **Deepseek OCR** | OCR | Document/image text extraction |
| **Speech-to-text** | STT | Audio transcription |
| **Speech-to-text Kazakh** | KZ STT | KZ audio transcription |
| **Score API** | Evaluation/scoring | Auto-evals, content quality |

### ⚙️ Low-code / no-code
| Tool | What it is | Good for |
|------|-----------|----------|
| **n8n** | Workflow automation (integrates with AlemLLM, Deepseek OCR, Embedder, Gemma3, GPT OSS, MinIO, PostgreSQL, Qwen3, RAGFlow, Redis, Reranker) | Glueing services together fast |
| **Flowise** | Visual AI workflow builder | LLM chains without code |
| **Langflow** | Visual AI pipelines / agents | Same niche as Flowise |
| **Axellero** | Visual development platform | Frontend/backend low-code |
| **Baseraw** | Data management | Spreadsheet-style backend |
| **Locust** | Load testing framework | Stress-test the demo |

### 📚 RAG
| Tool | What it is | Good for |
|------|-----------|----------|
| **RAGFlow** | Retrieval-Augmented Generation engine — deep document processing (PDF/Word/Excel/images with OCR) | Knowledge-base products |

### 🎨 UI / UX
| Tool | What it is | Good for |
|------|-----------|----------|
| **Homarr** | Dashboard/interface builder | Internal dashboards |

### 💾 Data storage
| Tool | What it is | Good for |
|------|-----------|----------|
| **PostgreSQL** | Relational DB | Main app data |
| **Milvus** | Vector DB | Embeddings, semantic search |
| **Redis** | In-memory store | Cache, sessions, queues |
| **MinIO** | S3-compatible object storage | Files, uploads, generated assets |

### 🧪 AI agent spaces
| Tool | What it is | Good for |
|------|-----------|----------|
| **sandbox.alem.ai** | Agent dev environment | Prototyping multi-agent systems |

### 🚢 Automation & deployment
| Tool | What it is | Good for |
|------|-----------|----------|
| **GitLab CI/CD** | Auto build → push registry → deploy to AlemPlus K8s | Required for deployment — see `DEPLOYMENT.md` |

### 📊 Monitoring / analytics
| Tool | What it is | Good for |
|------|-----------|----------|
| **Langfuse** | LLM observability | Tracing prompts, costs, quality in prod |

---

## Picking a starter combo (≥ 3 mandatory)

Some safe defaults depending on the shape of the idea:

**Generic "AI assistant for X" web app**
1. **AlemLLM** (or KazLLM) — the brain
2. **PostgreSQL** — user/app data
3. **MinIO** — user file uploads
4. *(bonus)* **Langfuse** — show jury you can debug your prompts

**Knowledge-base / RAG product**
1. **RAGFlow** — ingest + retrieve
2. **Embedder** + **Milvus** — vector layer (counts as 2)
3. **AlemLLM** — answer generation
4. *(bonus)* **Reranker** — quality boost

**Automation / agent product**
1. **n8n** or **Langflow** — orchestration
2. **AlemLLM** — reasoning
3. **PostgreSQL** or **Redis** — state
4. *(bonus)* **Speech-to-text** if audio is in the loop

**Document/Image-heavy product**
1. **Deepseek OCR** — extract
2. **AlemLLM** — interpret
3. **MinIO** — store
4. *(bonus)* **PostgreSQL** for metadata

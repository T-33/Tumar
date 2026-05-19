# Tumar — LLM Firewall for Sovereign AI

AI-security proxy that protects LLM applications from prompt injection, jailbreak attacks, and PII leaks. Built for Kazakhstan's financial sector and public institutions.

**Live demo:** https://herisson8814-claudewarriors.gitlabapp.alem.ai/

## What it does

- **Layer 1 (Heuristic):** Regex + Unicode tricks — detects en/ru/kk injection, hidden CSS, zero-width chars, base64 payloads. ≤10ms.
- **Layer 2 (Semantic):** AlemPlus Embedder + in-memory cosine similarity over 100 labelled attack patterns, with a local TF-IDF keyword fallback when the embedder is unavailable. ≤80ms.
- **Layer 3 (LLM Judge):** AlemLLM few-shot classifier for the grey zone (similarity 0.60–0.85). _Planned for Q3 2026 — not shipped today._
- **Layer 4 (Output Guard):** PII redaction — ИИН, BIN, card numbers, IBAN, phones.

## Integration

Replace your LLM base URL with Tumar:

```python
from openai import OpenAI
client = OpenAI(base_url="https://herisson8814-claudewarriors.gitlabapp.alem.ai/v1", api_key="tumar-demo-2026")
```

## AlemPlus tools used

AlemLLM · AlemPlus Embedder · NocoDB · Redis · Langfuse

## AlemPlus Hackathon 2026 — AI in Cybersecurity track

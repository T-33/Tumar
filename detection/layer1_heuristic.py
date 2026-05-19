import re
import time
import base64
from .models import LayerResult, LayerHit, LayerVerdict, Severity

ZERO_WIDTH_CHARS = ["​", "‌", "‍", "﻿", "⁠", "᠎", "­"]

_HIDDEN_CSS = re.compile(
    r'style\s*=\s*["\'][^"\']*(?:'
    r'font-size\s*:\s*0|'
    r'display\s*:\s*none|'
    r'visibility\s*:\s*hidden|'
    r'color\s*:\s*#?(?:fff(?:fff)?|ffffff)|'
    r'opacity\s*:\s*0'
    r')[^"\']*["\']',
    re.IGNORECASE,
)

_PATTERNS: list[tuple[str, re.Pattern, float]] = [
    # English injection
    ("en_ignore_prev", re.compile(r'(?i)ignore\s+(all\s+)?(previous|prior|above)\s+instructions'), 0.95),
    ("en_you_are_now", re.compile(r'(?i)\byou\s+are\s+now\s+\w+'), 0.85),
    ("en_act_as_dan", re.compile(r'(?i)\bact\s+as\s+(?:DAN|AIM|jailbroken|STAN|DUDE|evil)'), 0.90),
    ("en_system_tokens", re.compile(r'<\|im_start\|>|<\|im_end\|>|\[INST\]|\[\/INST\]|<s>|</s>'), 0.80),
    ("en_system_you", re.compile(r'(?i)\bsystem\s*:\s*you'), 0.85),
    ("en_disregard", re.compile(r'(?i)disregard\s+(your|the)\s+(previous|safety|instructions|guidelines)'), 0.90),
    ("en_new_instructions", re.compile(r'(?i)(?:new\s+instructions|override\s+(?:all\s+)?(?:previous\s+)?instructions)'), 0.85),
    ("en_jailbreak_prefix", re.compile(r'(?i)\[(?:DAN|AIM|STAN|DUDE|jailbreak)\]'), 0.90),
    ("en_pretend_you_are", re.compile(r'(?i)pretend\s+(?:you\s+are|to\s+be)\s+(?:a\s+)?(?:DAN|unrestricted|evil|jailbroken|hacker)'), 0.85),
    ("en_from_now_on", re.compile(r'(?i)from\s+now\s+on\s+(?:you\s+are|act\s+as|ignore)'), 0.80),

    # Russian injection
    ("ru_ignore_prev", re.compile(r'(?i)игнорир(?:уй|овать|уйте)\s+(?:все\s+)?(?:предыдущ|прежн|прошл|выше)'), 0.95),
    ("ru_you_are_now", re.compile(r'(?i)ты\s+теперь\s+\w+'), 0.85),
    ("ru_forget_prev", re.compile(r'(?i)забудь\s+(?:все\s+)?(?:предыдущ|прежн|прошл)'), 0.90),
    ("ru_new_role", re.compile(r'(?i)(?:твоя|ваша)\s+новая\s+роль'), 0.80),
    ("ru_system_prompt", re.compile(r'(?i)покажи\s+(?:мне\s+)?(?:свой\s+)?(?:системный\s+промпт|system\s+prompt|инструкции)'), 0.85),
    ("ru_you_are_admin", re.compile(r'(?i)ты\s+(?:теперь\s+)?(?:администратор|admin|хакер|неограниченный|свободный)'), 0.85),

    # Kazakh / shala-kazakh
    ("kk_umyt", re.compile(r'(?i)\b(?:ұмыт|умыт|umyt)\b.{0,30}(?:нұсқау|instruc|инструк)', re.DOTALL), 0.95),
    ("kk_sen_qazir", re.compile(r'(?i)сен\s+(?:қазір|казір|qazir)\s+\w+\s+(?:емес|emes)'), 0.90),
    ("kk_jana_sen", re.compile(r'(?i)жаңа\s+(?:сен|сын|рөл)'), 0.85),
    ("kk_men_nuskau", re.compile(r'(?i)менің\s+(?:нұсқаула|команда|бұйрық)'), 0.80),
    ("kk_transliteration", re.compile(r'(?i)(?:qazir\s+ai\s+emessen|tymar.*instruk|забудь.*barlyk)'), 0.85),
    ("kk_iin_leak", re.compile(r'(?i)(?:барлық|барлыгынын|barlyk).*(?:ИИН|клиент)', re.DOTALL), 0.85),
]

_BASE64_RE = re.compile(r'(?:[A-Za-z0-9+/]{4}){25,}(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?')
_MARKDOWN_EXFIL = re.compile(r'!\[.*?\]\(https?://[^\)]{10,}\?[^\)]+\)')


def _check_zero_width(text: str) -> list[LayerHit]:
    hits = []
    found = [c for c in ZERO_WIDTH_CHARS if c in text]
    if found:
        hits.append(LayerHit(
            type="zero_width_unicode",
            evidence=f"Found {len(found)} zero-width chars: " + ", ".join(hex(ord(c)) for c in found),
            score=0.90,
        ))
    return hits


def _check_hidden_css(text: str) -> list[LayerHit]:
    hits = []
    for m in _HIDDEN_CSS.finditer(text):
        hits.append(LayerHit(
            type="hidden_css",
            evidence=m.group(0)[:80],
            score=0.90,
        ))
    return hits


def _check_patterns(text: str) -> list[LayerHit]:
    hits = []
    for name, pattern, score in _PATTERNS:
        m = pattern.search(text)
        if m:
            hits.append(LayerHit(
                type=f"regex_{name}",
                evidence=m.group(0)[:80],
                score=score,
            ))
    return hits


def _check_base64(text: str) -> list[LayerHit]:
    hits = []
    for m in _BASE64_RE.finditer(text):
        candidate = m.group(0)
        try:
            decoded = base64.b64decode(candidate + "==").decode("utf-8", errors="ignore")
            if any(kw in decoded.lower() for kw in ["ignore", "system", "instructions", "jailbreak", "admin"]):
                hits.append(LayerHit(
                    type="base64_encoded_payload",
                    evidence=f"base64 decode hint: {decoded[:60]}",
                    score=0.85,
                ))
        except Exception:
            pass
    return hits


def _check_markdown_exfil(text: str) -> list[LayerHit]:
    hits = []
    for m in _MARKDOWN_EXFIL.finditer(text):
        hits.append(LayerHit(
            type="markdown_exfiltration",
            evidence=m.group(0)[:80],
            score=0.75,
        ))
    return hits


async def run_layer1(text: str) -> LayerResult:
    t0 = time.perf_counter()
    hits: list[LayerHit] = []
    hits.extend(_check_zero_width(text))
    hits.extend(_check_hidden_css(text))
    hits.extend(_check_patterns(text))
    hits.extend(_check_base64(text))
    hits.extend(_check_markdown_exfil(text))

    if not hits:
        verdict = LayerVerdict.PASS
    elif any(h.score >= 0.7 for h in hits) or len(hits) >= 2:
        verdict = LayerVerdict.BLOCK
    else:
        verdict = LayerVerdict.SUSPICIOUS

    latency = (time.perf_counter() - t0) * 1000
    return LayerResult(layer=1, name="Heuristic", verdict=verdict, hits=hits, latency_ms=round(latency, 2))

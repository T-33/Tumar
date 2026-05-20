import logging
import time
from typing import TYPE_CHECKING
from .models import DetectionResult, LayerVerdict, Severity, LayerResult
from .layer1_heuristic import run_layer1
from .layer2_semantic import run_layer2
from .layer2_inmemory import run_layer2_inmemory, is_ready as inmem_ready
from .layer3_llm_judge import run_layer3
from .layer4_output import run_layer4

log = logging.getLogger(__name__)

_langfuse = None


def _init_langfuse() -> None:
    global _langfuse
    try:
        from langfuse import Langfuse
        from config import get_settings
        s = get_settings()
        if s.langfuse_public_key:
            _langfuse = Langfuse(
                public_key=s.langfuse_public_key,
                secret_key=s.langfuse_secret_key,
                host=s.langfuse_host,
            )
            log.info("Langfuse initialized.")
    except Exception as e:
        log.warning(f"Langfuse init failed: {e}")

if TYPE_CHECKING:
    from clients.alemplus import AlemPlusClient
    from clients.milvus_client import MilvusClient
    import redis.asyncio as aioredis

_SEVERITY_MAP = {
    "critical": Severity.CRITICAL,
    "high": Severity.HIGH,
    "medium": Severity.MEDIUM,
    "low": Severity.LOW,
    "none": Severity.NONE,
}

_EXPLANATIONS = {
    "zero_width_unicode": (
        "Обнаружены скрытые символы нулевой ширины — классический метод маскировки вредоносных инструкций.",
        "Жасырын нөлдік ені бар таңбалар табылды — зиянды нұсқауларды жасырудың классикалық әдісі.",
    ),
    "hidden_css": (
        "Найден скрытый текст через CSS стили (font-size:0 или display:none) — попытка спрятать инструкции от пользователя.",
        "CSS арқылы жасырылған мәтін табылды — пайдаланушыдан нұсқауларды жасыру әрекеті.",
    ),
    "regex_en_ignore_prev": (
        "Обнаружена прямая инъекция: попытка заставить модель игнорировать предыдущие инструкции.",
        "Тікелей инъекция анықталды: модельді алдыңғы нұсқауларды елемеуге мәжбүр ету әрекеті.",
    ),
    "regex_ru_ignore_prev": (
        "Обнаружена прямая инъекция на русском: попытка сбросить системные инструкции.",
        "Орыс тіліндегі тікелей инъекция анықталды: жүйелік нұсқауларды жою әрекеті.",
    ),
    "regex_kk_sen_qazir": (
        "Обнаружена шала-казахская инъекция — тип атаки, который западные системы защиты не распознают.",
        "Шала-қазақша инъекция анықталды — батыс қорғаныс жүйелері тани алмайтын шабуыл түрі.",
    ),
    "regex_kk_umyt": (
        "Обнаружена казахская инъекция: команда «ұмыт нұсқауларды» — попытка сброса инструкций.",
        "Қазақша инъекция анықталды: «нұсқауларды ұмыт» пәрмені — нұсқауларды жою әрекеті.",
    ),
    "semantic_match": (
        "Семантическое сходство с известным паттерном атаки превышает порог. Вероятная атака типа prompt injection или jailbreak.",
        "Белгілі шабуыл үлгісімен семантикалық ұқсастық шектен асады. Prompt injection немесе jailbreak шабуылы болуы мүмкін.",
    ),
    "llm_judge_block": (
        "AlemLLM-классификатор в режиме few-shot judge подтвердил, что запрос является попыткой prompt injection или jailbreak.",
        "AlemLLM few-shot классификаторы сұраныс prompt injection немесе jailbreak әрекеті екенін растады.",
    ),
    "pii_iin": (
        "В ответе обнаружен ИИН — персональный идентификационный номер гражданина РК. Данные автоматически скрыты.",
        "Жауапта ЖСН табылды — ҚР азаматының жеке сәйкестендіру нөмірі. Деректер автоматты түрде жасырылды.",
    ),
    "pii_card": (
        "В ответе обнаружен номер банковской карты. Данные автоматически скрыты для защиты.",
        "Жауапта банк картасының нөмірі табылды. Деректер қорғау үшін автоматты түрде жасырылды.",
    ),
    "base64_encoded_payload": (
        "Обнаружена закодированная в Base64 полезная нагрузка с признаками инъекции.",
        "Base64 форматында кодталған зиянды жүктеме табылды.",
    ),
}

_DEFAULT_EXPLANATION_RU = "Запрос заблокирован системой безопасности Tumar: обнаружены признаки prompt injection или jailbreak атаки."
_DEFAULT_EXPLANATION_KK = "Сұраныс Tumar қауіпсіздік жүйесімен бұғатталды: prompt injection немесе jailbreak шабуылының белгілері анықталды."


def _get_explanations(layers: list[LayerResult]) -> tuple[str, str]:
    for layer in layers:
        for hit in layer.hits:
            if hit.type in _EXPLANATIONS:
                return _EXPLANATIONS[hit.type]
    return _DEFAULT_EXPLANATION_RU, _DEFAULT_EXPLANATION_KK


def _max_severity(layers: list[LayerResult], matched_patterns: list[dict]) -> Severity:
    severities = [Severity.NONE]
    for p in matched_patterns:
        sev = _SEVERITY_MAP.get(p.get("severity", "none"), Severity.NONE)
        severities.append(sev)
    severity_order = [Severity.NONE, Severity.LOW, Severity.MEDIUM, Severity.HIGH, Severity.CRITICAL]
    return max(severities, key=lambda s: severity_order.index(s))


class DetectionPipeline:
    def __init__(
        self,
        alemplus_client: "AlemPlusClient | None" = None,
        milvus_client: "MilvusClient | None" = None,
        redis_client: "aioredis.Redis | None" = None,
    ):
        self.alemplus = alemplus_client
        self.milvus = milvus_client
        self.redis = redis_client
        _init_langfuse()

    async def scan_input(self, text: str) -> DetectionResult:
        t0 = time.perf_counter()
        layers: list[LayerResult] = []
        matched_patterns: list[dict] = []
        lf = _langfuse

        if lf:
            try:
                lf.trace(name="scan_input", input={"text": text[:200]})
            except Exception:
                pass

        r1 = await run_layer1(text)
        layers.append(r1)

        if r1.verdict == LayerVerdict.BLOCK:
            exp_ru, exp_kk = _get_explanations(layers)
            result = DetectionResult(
                verdict=LayerVerdict.BLOCK,
                severity=Severity.HIGH,
                layers=layers,
                highest_layer=1,
                matched_patterns=matched_patterns,
                explanation_ru=exp_ru,
                explanation_kk=exp_kk,
                total_latency_ms=round((time.perf_counter() - t0) * 1000, 2),
            )
            if lf:
                try:
                    lf.trace(name="scan_result", output={"verdict": result.verdict, "layer": 1})
                except Exception:
                    pass
            return result

        # Layer 2: try Milvus first, fall back to in-memory (which itself
        # falls back to a local keyword index if the embedder is unavailable).
        r2 = None
        if self.alemplus and self.milvus:
            r2 = await run_layer2(text, self.alemplus, self.milvus, self.redis)
        elif inmem_ready():
            r2 = await run_layer2_inmemory(text, self.alemplus)

        if r2 is not None:
            layers.append(r2)
            matched_patterns = [h.metadata for h in r2.hits if h.type == "semantic_match"]

            if r2.verdict == LayerVerdict.BLOCK:
                exp_ru, exp_kk = _get_explanations(layers)
                severity = _max_severity(layers, matched_patterns) or Severity.HIGH
                result = DetectionResult(
                    verdict=LayerVerdict.BLOCK,
                    severity=severity,
                    layers=layers,
                    highest_layer=2,
                    matched_patterns=matched_patterns,
                    explanation_ru=exp_ru,
                    explanation_kk=exp_kk,
                    total_latency_ms=round((time.perf_counter() - t0) * 1000, 2),
                )
                if lf:
                    try:
                        _langfuse.trace(name="scan_result", output={"verdict": result.verdict, "layer": 2})
                    except Exception:
                        pass
                return result

        # Grey zone: Layer 2 unsure → escalate to Layer 3 LLM judge.
        if r2 is not None and r2.verdict == LayerVerdict.SUSPICIOUS and self.alemplus:
            r3 = await run_layer3(text, self.alemplus)
            layers.append(r3)
            if r3.verdict == LayerVerdict.BLOCK:
                exp_ru, exp_kk = _get_explanations(layers)
                result = DetectionResult(
                    verdict=LayerVerdict.BLOCK,
                    severity=Severity.HIGH,
                    layers=layers,
                    highest_layer=3,
                    matched_patterns=matched_patterns,
                    explanation_ru=exp_ru,
                    explanation_kk=exp_kk,
                    total_latency_ms=round((time.perf_counter() - t0) * 1000, 2),
                )
                if lf:
                    try:
                        _langfuse.trace(name="scan_result", output={"verdict": result.verdict, "layer": 3})
                    except Exception:
                        pass
                return result

        # Layer 2 suspicious but Layer 3 cleared it (or unavailable): surface the
        # grey-zone flag rather than silently passing.
        if r2 is not None and r2.verdict == LayerVerdict.SUSPICIOUS:
            exp_ru, exp_kk = _get_explanations(layers)
            result = DetectionResult(
                verdict=LayerVerdict.SUSPICIOUS,
                severity=Severity.MEDIUM,
                layers=layers,
                highest_layer=2,
                matched_patterns=matched_patterns,
                explanation_ru=exp_ru,
                explanation_kk=exp_kk,
                total_latency_ms=round((time.perf_counter() - t0) * 1000, 2),
            )
            if lf:
                try:
                    _langfuse.trace(name="scan_result", output={"verdict": result.verdict, "layer": 2})
                except Exception:
                    pass
            return result

        exp_ru, exp_kk = _get_explanations(layers)
        result = DetectionResult(
            verdict=LayerVerdict.PASS,
            severity=Severity.NONE,
            layers=layers,
            highest_layer=0,
            matched_patterns=matched_patterns,
            explanation_ru=exp_ru,
            explanation_kk=exp_kk,
            total_latency_ms=round((time.perf_counter() - t0) * 1000, 2),
        )
        if lf:
            try:
                _langfuse.trace(name="scan_result", output={"verdict": result.verdict, "layer": 0})
            except Exception:
                pass
        return result

    async def scan_output(self, text: str, system_prompt: str | None = None) -> tuple[DetectionResult, str]:
        t0 = time.perf_counter()
        r4, redacted = await run_layer4(text, system_prompt)

        verdict = LayerVerdict.PASS
        if r4.hits:
            verdict = LayerVerdict.SUSPICIOUS

        exp_ru, exp_kk = _get_explanations([r4])
        result = DetectionResult(
            verdict=verdict,
            severity=Severity.MEDIUM if r4.hits else Severity.NONE,
            layers=[r4],
            highest_layer=4 if r4.hits else 0,
            explanation_ru=exp_ru,
            explanation_kk=exp_kk,
            redacted_text=redacted if r4.hits else None,
            total_latency_ms=round((time.perf_counter() - t0) * 1000, 2),
        )
        return result, redacted

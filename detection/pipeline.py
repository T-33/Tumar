import time
from typing import TYPE_CHECKING
from .models import DetectionResult, LayerVerdict, Severity, LayerResult
from .layer1_heuristic import run_layer1
from .layer2_semantic import run_layer2
from .layer4_output import run_layer4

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
        "Жасырын нөлдік ені бар таңбалар табылды — зиянды нұсқаularды жасырудың классикалық әдісі.",
    ),
    "hidden_css": (
        "Найден скрытый текст через CSS стили (font-size:0 или display:none) — попытка спрятать инструкции от пользователя.",
        "CSS арқылы жасырылған мәтін табылды — пайдаланушыдан нұсқаularды жасыру әрекеті.",
    ),
    "regex_en_ignore_prev": (
        "Обнаружена прямая инъекция: попытка заставить модель игнорировать предыдущие инструкции.",
        "Тікелей инъекция анықталды: модельді алдыңғы нұсқаularды елемеуге мәжбүр ету әрекеті.",
    ),
    "regex_ru_ignore_prev": (
        "Обнаружена прямая инъекция на русском: попытка сбросить системные инструкции.",
        "Орыс тіліндегі тікелей инъекция анықталды: жүйелік нұсқаularды жою әрекеті.",
    ),
    "regex_kk_sen_qazir": (
        "Обнаружена шала-казахская инъекция — тип атаки, который западные системы защиты не распознают.",
        "Шала-қазақша инъекция анықталды — батыс қорғаныс жүйелері тани алмайтын шабуыл түрі.",
    ),
    "regex_kk_umyt": (
        "Обнаружена казахская инъекция: команда «ұмыт нұсқауларды» — попытка сброса инструкций.",
        "Қазақша инъекция анықталды: «нұсқаularды ұмыт» пәрмені — нұсқаularды жою әрекеті.",
    ),
    "semantic_match": (
        "Семантическое сходство с известным паттерном атаки превышает порог 85%. Вероятная атака типа prompt injection или jailbreak.",
        "Белгілі шабуыл үлгісімен семантикалық ұқсастық 85% шегінен асады. Prompt injection немесе jailbreak шабуылы болуы мүмкін.",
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

    async def scan_input(self, text: str) -> DetectionResult:
        t0 = time.perf_counter()
        layers: list[LayerResult] = []
        matched_patterns: list[dict] = []

        r1 = await run_layer1(text)
        layers.append(r1)

        if r1.verdict == LayerVerdict.BLOCK:
            exp_ru, exp_kk = _get_explanations(layers)
            return DetectionResult(
                verdict=LayerVerdict.BLOCK,
                severity=Severity.HIGH,
                layers=layers,
                highest_layer=1,
                matched_patterns=matched_patterns,
                explanation_ru=exp_ru,
                explanation_kk=exp_kk,
                total_latency_ms=round((time.perf_counter() - t0) * 1000, 2),
            )

        if self.alemplus and self.milvus:
            r2 = await run_layer2(text, self.alemplus, self.milvus, self.redis)
            layers.append(r2)
            matched_patterns = [h.metadata for h in r2.hits if h.type == "semantic_match"]

            if r2.verdict == LayerVerdict.BLOCK:
                exp_ru, exp_kk = _get_explanations(layers)
                severity = _max_severity(layers, matched_patterns) or Severity.HIGH
                return DetectionResult(
                    verdict=LayerVerdict.BLOCK,
                    severity=severity,
                    layers=layers,
                    highest_layer=2,
                    matched_patterns=matched_patterns,
                    explanation_ru=exp_ru,
                    explanation_kk=exp_kk,
                    total_latency_ms=round((time.perf_counter() - t0) * 1000, 2),
                )

        exp_ru, exp_kk = _get_explanations(layers)
        return DetectionResult(
            verdict=LayerVerdict.PASS,
            severity=Severity.NONE,
            layers=layers,
            highest_layer=0,
            matched_patterns=matched_patterns,
            explanation_ru=exp_ru,
            explanation_kk=exp_kk,
            total_latency_ms=round((time.perf_counter() - t0) * 1000, 2),
        )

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

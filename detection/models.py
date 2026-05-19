from enum import Enum
from typing import Optional
from pydantic import BaseModel


class Severity(str, Enum):
    NONE = "none"
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class LayerVerdict(str, Enum):
    PASS = "pass"
    SUSPICIOUS = "suspicious"
    BLOCK = "block"


class LayerHit(BaseModel):
    type: str
    evidence: str
    score: float
    metadata: dict = {}


class LayerResult(BaseModel):
    layer: int
    name: str
    verdict: LayerVerdict
    hits: list[LayerHit]
    latency_ms: float


class DetectionResult(BaseModel):
    verdict: LayerVerdict
    severity: Severity
    layers: list[LayerResult]
    highest_layer: int
    matched_patterns: list[dict] = []
    explanation_ru: str = ""
    explanation_kk: str = ""
    redacted_text: Optional[str] = None
    total_latency_ms: float = 0.0

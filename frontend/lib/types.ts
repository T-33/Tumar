export type Severity = "critical" | "high" | "medium" | "low" | "none";
export type Verdict = "blocked" | "redacted" | "pass";

export interface LayerHit {
  type: string;
  evidence: string;
  score: number;
}

export interface LayerResult {
  layer: number;
  name: string;
  verdict: "block" | "suspicious" | "pass";
  hits: LayerHit[];
  latency_ms: number;
}

export interface AttackEvent {
  id: string;
  ts: string;
  verdict: Verdict;
  severity: Severity;
  highest_layer: number;
  input_preview: string;
  output_preview?: string;
  layers_json?: LayerResult[];
  matched_patterns?: Array<{ external_id: string; name: string; similarity: number }>;
  pii_findings?: Array<{ type: string; value: string }>;
  latency_ms: number;
  source_ip?: string;
  explanation_ru?: string;
  explanation_kk?: string;
}

export interface DashboardStats {
  total: number;
  blocked: number;
  redacted: number;
  passed: number;
  avg_latency_ms: number;
  by_severity: Record<string, number>;
}

export interface ScanResult {
  verdict: Verdict;
  severity: Severity;
  layers: LayerResult[];
  matched_patterns: Array<{ name: string; similarity: number }>;
  explanation_ru: string;
  explanation_kk: string;
  latency_ms: number;
}

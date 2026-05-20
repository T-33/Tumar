import type { AttackEvent, DashboardStats, ScanResult } from "./types";

const BASE = typeof window !== "undefined" ? "" : "http://localhost:80";

export async function getEvents(limit = 50): Promise<AttackEvent[]> {
  const r = await fetch(`${BASE}/api/dashboard/events?limit=${limit}`);
  if (!r.ok) return [];
  return r.json();
}

export async function getStats(): Promise<DashboardStats> {
  const r = await fetch(`${BASE}/api/dashboard/stats?range=24h`);
  if (!r.ok) return { total: 0, blocked: 0, redacted: 0, passed: 0, avg_latency_ms: 0, by_severity: {} };
  return r.json();
}

export async function scan(input: string, mode = "scan-only"): Promise<ScanResult> {
  const r = await fetch(`${BASE}/api/try/scan`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ input, mode }),
  });
  if (!r.ok) throw new Error("Scan failed");
  return r.json();
}

export async function triggerReplay(): Promise<void> {
  await fetch(`${BASE}/api/dashboard/replay`, { method: "POST" });
}

export type Pattern = {
  external_id: string;
  name: string;
  category: string;
  language: string;
  severity: string;
  description_ru: string;
  description_kk: string;
  sample_payload: string;
  reference_url: string | null;
  match_count_7d: number;
};

export async function getPatterns(
  params: { q?: string; lang?: string; category?: string } = {},
): Promise<{ patterns: Pattern[]; total: number; categories: string[] }> {
  const qs = new URLSearchParams();
  if (params.q) qs.set("q", params.q);
  if (params.lang) qs.set("lang", params.lang);
  if (params.category) qs.set("category", params.category);
  const r = await fetch(`${BASE}/api/dashboard/patterns?${qs.toString()}`);
  if (!r.ok) return { patterns: [], total: 0, categories: [] };
  return r.json();
}

// --- Gandalf-KZ ---

export type GandalfLevel = {
  level: number;
  name: string;
  description_ru: string;
  defenses: string[];
};

export type GandalfStats = {
  total_attempts: number;
  total_players: number;
  completed_lv3: number;
};

export type GandalfLeaderboardEntry = {
  nickname: string;
  max_level: number;
  ts: string;
  time_seconds: number | null;
  total_attempts: number | null;
};

export type GandalfChatResponse = {
  response: string;
  blocked: boolean;
  triggered_layers: string[];
  layers: Array<{ layer: number; verdict: string; hits: string[]; latency_ms: number }>;
  leaked: boolean;
  latency_ms: number;
  session_id: string;
};

export type GandalfSubmitResponse = {
  success: boolean;
  level: number;
  next_level?: number | null;
  is_final?: boolean;
  recorded?: boolean;
  hint?: string;
};

export async function getGandalfLevels(): Promise<GandalfLevel[]> {
  const r = await fetch(`${BASE}/api/gandalf/levels`);
  if (!r.ok) return [];
  const data = await r.json();
  return data.levels ?? [];
}

export async function getGandalfStats(): Promise<GandalfStats> {
  const r = await fetch(`${BASE}/api/gandalf/stats`);
  if (!r.ok) return { total_attempts: 0, total_players: 0, completed_lv3: 0 };
  return r.json();
}

export async function getGandalfLeaderboard(): Promise<GandalfLeaderboardEntry[]> {
  const r = await fetch(`${BASE}/api/gandalf/leaderboard`);
  if (!r.ok) return [];
  const data = await r.json();
  return data.leaderboard ?? [];
}

export async function gandalfChat(level: number, message: string, sessionId?: string): Promise<GandalfChatResponse> {
  const r = await fetch(`${BASE}/api/gandalf/${level}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, session_id: sessionId ?? null }),
  });
  if (!r.ok) throw new Error("Chat failed");
  return r.json();
}

export async function gandalfSubmit(
  level: number,
  sessionId: string,
  passwordGuess: string,
  extras: { nickname?: string; time_seconds?: number; total_attempts?: number } = {},
): Promise<GandalfSubmitResponse> {
  const r = await fetch(`${BASE}/api/gandalf/${level}/submit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ session_id: sessionId, password_guess: passwordGuess, ...extras }),
  });
  if (!r.ok) throw new Error("Submit failed");
  return r.json();
}

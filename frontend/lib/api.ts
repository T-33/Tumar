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

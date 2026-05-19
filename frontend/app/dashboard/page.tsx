"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import type { AttackEvent, DashboardStats } from "@/lib/types";
import { getEvents, getStats, triggerReplay } from "@/lib/api";
import { AttackCard } from "@/components/attack-card";
import { EventDetail } from "@/components/event-detail";

function StatCard({ label, value, sub, tone }: { label: string; value: string | number; sub?: string; tone?: "danger" | "warning" | "success" | "default" }) {
  const color = tone === "danger" ? "var(--critical)" : tone === "warning" ? "var(--medium)" : tone === "success" ? "var(--tumar)" : "var(--text-1)";
  return (
    <div className="card p-4">
      <p className="text-xs text-[var(--text-4)] mb-1 uppercase tracking-wider">{label}</p>
      <p className="text-2xl font-bold font-mono" style={{ color }}>{value}</p>
      {sub && <p className="text-xs text-[var(--text-4)] mt-0.5">{sub}</p>}
    </div>
  );
}

export default function DashboardPage() {
  const [events, setEvents] = useState<AttackEvent[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [selected, setSelected] = useState<AttackEvent | null>(null);
  const [live, setLive] = useState(true);
  const [replaying, setReplaying] = useState(false);
  const esRef = useRef<EventSource | null>(null);

  const loadInitial = useCallback(async () => {
    const [evts, st] = await Promise.all([getEvents(50), getStats()]);
    setEvents(evts);
    setStats(st);
    setSelected((prev) => (evts.length > 0 && !prev ? evts[0] : prev));
  }, []);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  useEffect(() => {
    if (!live) return;
    const es = new EventSource("/api/dashboard/feed");
    esRef.current = es;
    es.onmessage = (e) => {
      try {
        const event: AttackEvent = JSON.parse(e.data);
        if (!event.id) return;
        setEvents((prev) => {
          const exists = prev.some((p) => p.id === event.id);
          if (exists) return prev;
          return [event, ...prev].slice(0, 100);
        });
        setStats((prev) => prev ? {
          ...prev,
          total: prev.total + 1,
          blocked: event.verdict === "blocked" ? prev.blocked + 1 : prev.blocked,
          redacted: event.verdict === "redacted" ? prev.redacted + 1 : prev.redacted,
        } : prev);
      } catch {}
    };
    es.onerror = () => es.close();
    return () => es.close();
  }, [live]);

  const handleReplay = async () => {
    setReplaying(true);
    await triggerReplay();
    setTimeout(() => setReplaying(false), 9000);
  };

  return (
    <div style={{ background: "var(--background)", minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      {/* Top bar */}
      <header className="border-b border-[var(--border)] px-6 h-12 flex items-center justify-between flex-shrink-0" style={{ background: "rgba(10,10,11,0.95)" }}>
        <div className="flex items-center gap-4">
          <Link href="/" className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-[var(--tumar)] flex items-center justify-center text-black text-[10px] font-black">T</span>
            <span className="text-sm font-bold text-[var(--text-1)]">Tumar</span>
          </Link>
          <span className="text-[var(--text-4)] text-xs">·</span>
          <span className="text-sm text-[var(--text-3)]">Dashboard</span>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleReplay}
            disabled={replaying}
            className="text-xs px-3 py-1.5 rounded-lg border border-[var(--border)] text-[var(--text-2)] hover:bg-[var(--card)] transition-colors disabled:opacity-50"
          >
            {replaying ? "⏳ Replaying..." : "▶ Replay Demo"}
          </button>
          <button
            onClick={() => setLive((v) => !v)}
            className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border transition-colors ${
              live ? "border-[var(--tumar)] text-[var(--tumar)]" : "border-[var(--border)] text-[var(--text-4)]"
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${live ? "bg-[var(--tumar)] animate-pulse" : "bg-zinc-600"}`} />
            {live ? "Live" : "Paused"}
          </button>
        </div>
      </header>

      {/* Stats row */}
      {stats && (
        <div className="grid grid-cols-4 gap-3 px-6 py-3 flex-shrink-0 border-b border-[var(--border)]">
          <StatCard label="Blocked" value={stats.blocked} sub="24h" tone="danger" />
          <StatCard label="Redacted PII" value={stats.redacted} sub="24h" tone="warning" />
          <StatCard label="Total Scans" value={stats.total} sub="24h" />
          <StatCard label="Avg Latency" value={`${stats.avg_latency_ms}ms`} sub="p50" tone="success" />
        </div>
      )}

      {/* Main grid */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left: feed */}
        <div className="w-96 flex-shrink-0 border-r border-[var(--border)] flex flex-col">
          <div className="px-4 py-2.5 border-b border-[var(--border)] flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-3)]">
              {events.length} events
            </span>
            <button onClick={loadInitial} className="text-[10px] text-[var(--text-4)] hover:text-[var(--text-2)] transition-colors">
              ↻ Refresh
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {events.length === 0 ? (
              <div className="text-center text-[var(--text-4)] text-xs py-8">
                No events yet. Try clicking &quot;Replay Demo&quot; above.
              </div>
            ) : (
              events.map((event) => (
                <AttackCard
                  key={event.id}
                  event={event}
                  selected={selected?.id === event.id}
                  onClick={() => setSelected(event)}
                />
              ))
            )}
          </div>
        </div>

        {/* Right: detail */}
        <div className="flex-1 overflow-hidden">
          <EventDetail event={selected} />
        </div>
      </div>
    </div>
  );
}

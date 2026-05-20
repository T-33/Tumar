"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { AttackCard } from "@/components/attack-card";
import { EventDrawer } from "@/components/event-drawer";
import LiveChart from "@/components/LiveChart";
import { getEvents, getStats, triggerReplay } from "@/lib/api";
import type { AttackEvent, DashboardStats } from "@/lib/types";

function StatCard({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string | number;
  sub?: string;
  tone?: "danger" | "warning" | "success" | "default";
}) {
  const color =
    tone === "danger"
      ? "var(--critical)"
      : tone === "warning"
        ? "var(--medium)"
        : tone === "success"
          ? "var(--tumar)"
          : "var(--text-1)";
  return (
    <div className="card p-4">
      <p className="text-xs text-[var(--text-4)] mb-1 uppercase tracking-wider">{label}</p>
      <p className="text-2xl font-bold font-mono" style={{ color }}>
        {value}
      </p>
      {sub && <p className="text-xs text-[var(--text-4)] mt-0.5">{sub}</p>}
    </div>
  );
}

export default function OverviewPage() {
  const [events, setEvents] = useState<AttackEvent[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [live, setLive] = useState(true);
  const [replaying, setReplaying] = useState(false);
  const [lastEvent, setLastEvent] = useState<AttackEvent | null>(null);
  const [drawerEvent, setDrawerEvent] = useState<AttackEvent | null>(null);
  const esRef = useRef<EventSource | null>(null);

  const loadInitial = useCallback(async () => {
    const [evts, st] = await Promise.all([getEvents(20), getStats()]);
    setEvents(evts);
    setStats(st);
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
        setLastEvent(event);
        setEvents((prev) => {
          if (prev.some((p) => p.id === event.id)) return prev;
          return [event, ...prev].slice(0, 20);
        });
        setStats((prev) =>
          prev
            ? {
                ...prev,
                total: prev.total + 1,
                blocked: event.verdict === "blocked" ? prev.blocked + 1 : prev.blocked,
                redacted: event.verdict === "redacted" ? prev.redacted + 1 : prev.redacted,
                passed: event.verdict === "pass" ? prev.passed + 1 : prev.passed,
              }
            : prev,
        );
      } catch {}
    };
    // Let EventSource auto-reconnect on transient drops; closing here would
    // permanently kill the feed after the first idle disconnect.
    return () => es.close();
  }, [live]);

  const handleReplay = async () => {
    setReplaying(true);
    try {
      await triggerReplay();
    } finally {
      setTimeout(() => setReplaying(false), 20000);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="px-6 py-5 max-w-6xl">
        {/* Section header */}
        <div className="flex items-end justify-between mb-5">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-[var(--text-4)] mb-1">Overview</p>
            <h1 className="text-2xl font-bold text-[var(--text-1)]">Real-time threat console</h1>
            <p className="text-sm text-[var(--text-3)] mt-1">
              Снимок состояния защиты за последние 24 часа.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleReplay}
              disabled={replaying}
              className="text-xs px-3 py-1.5 rounded-lg border border-[var(--border)] text-[var(--text-2)] hover:bg-[var(--card)] transition-colors disabled:opacity-50"
              title="Прогнать через pipeline 10 заготовленных атак"
            >
              {replaying ? "⏳ Replaying..." : "▶ Replay Demo"}
            </button>
            <button
              onClick={() => setLive((v) => !v)}
              className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border transition-colors ${
                live
                  ? "border-[var(--tumar)] text-[var(--tumar)]"
                  : "border-[var(--border)] text-[var(--text-4)]"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${live ? "bg-[var(--tumar)] animate-pulse" : "bg-zinc-600"}`}
              />
              {live ? "Live" : "Paused"}
            </button>
          </div>
        </div>

        {/* KPI tiles */}
        <div className="grid grid-cols-4 gap-3 mb-6">
          <StatCard label="Blocked" value={stats?.blocked ?? "—"} sub="24h" tone="danger" />
          <StatCard label="Redacted PII" value={stats?.redacted ?? "—"} sub="24h" tone="warning" />
          <StatCard label="Total scans" value={stats?.total ?? "—"} sub="24h" />
          <StatCard
            label="Avg latency"
            value={stats ? `${stats.avg_latency_ms}ms` : "—"}
            sub="p50"
            tone="success"
          />
        </div>

        {/* Live chart */}
        <LiveChart lastEvent={lastEvent} />

        {/* Recent events */}
        <div className="card overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[var(--border)] flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-[var(--text-2)]">Recent events</span>
              <span className="text-xs text-[var(--text-4)] ml-2">{events.length} of last 20</span>
            </div>
            <Link
              href="/app/events"
              className="text-xs text-[var(--tumar)] hover:underline"
            >
              View all events →
            </Link>
          </div>
          <div className="p-3 space-y-2 min-h-[200px]">
            {events.length === 0 ? (
              <div className="text-center text-[var(--text-4)] text-xs py-10">
                Пока нет событий. Запустите{" "}
                <Link href="/app/playground" className="text-[var(--tumar)] hover:underline">
                  атаку в Playground
                </Link>{" "}
                или нажмите «▶ Replay Demo».
              </div>
            ) : (
              events.map((event) => (
                <AttackCard
                  key={event.id}
                  event={event}
                  selected={drawerEvent?.id === event.id}
                  onClick={() => setDrawerEvent(event)}
                />
              ))
            )}
          </div>
        </div>
      </div>
      <EventDrawer event={drawerEvent} onClose={() => setDrawerEvent(null)} />
    </div>
  );
}

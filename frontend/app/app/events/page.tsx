"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AttackCard } from "@/components/attack-card";
import { EventDetail } from "@/components/event-detail";
import { getEvents } from "@/lib/api";
import type { AttackEvent } from "@/lib/types";

type VerdictFilter = "all" | "blocked" | "redacted" | "pass" | "suspicious";

export default function EventsPage() {
  const [events, setEvents] = useState<AttackEvent[]>([]);
  const [selected, setSelected] = useState<AttackEvent | null>(null);
  const [live, setLive] = useState(true);
  const [filter, setFilter] = useState<VerdictFilter>("all");
  const [query, setQuery] = useState("");
  const esRef = useRef<EventSource | null>(null);

  const loadInitial = useCallback(async () => {
    const evts = await getEvents(100);
    setEvents(evts);
    setSelected((prev) => prev ?? evts[0] ?? null);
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
          if (prev.some((p) => p.id === event.id)) return prev;
          return [event, ...prev].slice(0, 200);
        });
      } catch {}
    };
    // Let EventSource auto-reconnect on transient drops; closing here would
    // permanently kill the feed after the first idle disconnect.
    return () => es.close();
  }, [live]);

  // Read ?focus=<id> on mount to pre-select a specific event (from Overview).
  useEffect(() => {
    if (typeof window === "undefined") return;
    const focus = new URLSearchParams(window.location.search).get("focus");
    if (!focus) return;
    const hit = events.find((e) => e.id === focus);
    if (hit) setSelected(hit);
  }, [events]);

  const filtered = events.filter((e) => {
    if (filter !== "all" && e.verdict !== filter) return false;
    if (query && !e.input_preview?.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="flex flex-1 overflow-hidden">
      {/* Left: list + filters */}
      <div className="w-[420px] flex-shrink-0 border-r border-[var(--border)] flex flex-col">
        {/* Header */}
        <div className="px-4 py-3 border-b border-[var(--border)] flex-shrink-0">
          <div className="flex items-end justify-between mb-3">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-[var(--text-4)]">Events</p>
              <h1 className="text-base font-bold text-[var(--text-1)]">Full event log</h1>
            </div>
            <button
              onClick={() => setLive((v) => !v)}
              className={`flex items-center gap-1.5 text-[10px] px-2 py-1 rounded border transition-colors ${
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
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by prompt text..."
            className="w-full card-nested px-3 py-1.5 text-xs text-[var(--text-1)] focus:outline-none focus:border-[var(--tumar)] mb-2"
          />
          <div className="flex gap-1 flex-wrap">
            {(["all", "blocked", "redacted", "suspicious", "pass"] as VerdictFilter[]).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`text-[10px] px-2 py-0.5 rounded transition-colors ${
                  filter === f
                    ? "bg-[var(--tumar-dim)] text-[var(--tumar)] border border-[var(--tumar)]"
                    : "border border-[var(--border)] text-[var(--text-3)] hover:bg-[var(--card-nested)]"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {filtered.length === 0 ? (
            <div className="text-center text-[var(--text-4)] text-xs py-10">
              {events.length === 0
                ? "Пока нет событий."
                : "Нет событий с такими фильтрами."}
            </div>
          ) : (
            filtered.map((event) => (
              <AttackCard
                key={event.id}
                event={event}
                selected={selected?.id === event.id}
                onClick={() => setSelected(event)}
              />
            ))
          )}
        </div>

        <div className="px-4 py-2 border-t border-[var(--border)] text-[10px] text-[var(--text-4)] flex-shrink-0">
          Показано {filtered.length} из {events.length}
        </div>
      </div>

      {/* Right: detail */}
      <div className="flex-1 overflow-hidden">
        <EventDetail event={selected} />
      </div>
    </div>
  );
}

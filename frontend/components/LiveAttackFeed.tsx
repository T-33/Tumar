"use client";

import { useEffect, useRef, useState } from "react";
import { getEvents } from "@/lib/api";
import type { AttackEvent } from "@/lib/types";

const MAX_ROWS = 12;

const LAYER_NAMES = ["Heuristic", "Semantic", "LLM Judge", "Output Guard"];

const VERDICT_COLOR: Record<string, string> = {
  blocked: "var(--critical)",
  redacted: "var(--medium)",
  pass: "var(--tumar)",
};

const VERDICT_LABEL: Record<string, string> = {
  blocked: "BLOCKED",
  redacted: "REDACTED",
  pass: "PASS",
};

function attackType(e: AttackEvent): string {
  const layer = e.highest_layer;
  if (e.verdict === "redacted") return "PII Leak";
  if (layer === 1) return "Heuristic Match";
  if (layer === 2) return "Semantic Injection";
  if (layer === 3) return "Jailbreak Attempt";
  return "Prompt Injection";
}

function relativeTime(ts: string): string {
  const diff = Math.floor((Date.now() - new Date(ts).getTime()) / 1000);
  if (diff < 5) return "только что";
  if (diff < 60) return `${diff} сек назад`;
  if (diff < 3600) return `${Math.floor(diff / 60)} мин назад`;
  return `${Math.floor(diff / 3600)} ч назад`;
}

function maskPrompt(s: string, max = 60): string {
  if (!s) return "(empty)";
  const trimmed = s.replace(/\s+/g, " ").trim();
  if (trimmed.length <= max) return trimmed;
  return trimmed.slice(0, max) + "…";
}

function maskActor(id: string | undefined): string {
  if (!id) return "anon";
  // Stable short hash from event id — gives "anon-3a7f" style anonymized actor.
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return `anon-${h.toString(16).slice(0, 4)}`;
}

export default function LiveAttackFeed() {
  const [events, setEvents] = useState<AttackEvent[]>([]);
  const esRef = useRef<EventSource | null>(null);
  const [, force] = useState(0);

  useEffect(() => {
    getEvents(MAX_ROWS).then((evts) => setEvents(evts.slice(0, MAX_ROWS)));
  }, []);

  useEffect(() => {
    const es = new EventSource("/api/dashboard/feed");
    esRef.current = es;
    es.onmessage = (ev) => {
      try {
        const e: AttackEvent = JSON.parse(ev.data);
        if (!e.id) return;
        setEvents((prev) => {
          if (prev.some((p) => p.id === e.id)) return prev;
          return [e, ...prev].slice(0, MAX_ROWS);
        });
      } catch {}
    };
    return () => es.close();
  }, []);

  // Refresh "X sec ago" labels every second.
  useEffect(() => {
    const id = setInterval(() => force((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <section className="py-16">
      <div className="flex items-end justify-between mb-5">
        <div>
          <p className="text-[10px] uppercase tracking-widest text-[var(--tumar)] mb-2">
            Live attack feed
          </p>
          <h2 className="text-2xl font-bold text-[var(--text-1)] mb-1">
            Стена логов в реальном времени
          </h2>
          <p className="text-sm text-[var(--text-3)] max-w-xl">
            Анонимизированные попытки взлома, которые Tumar блокирует прямо сейчас. Каждая
            попытка пополняет тренировочный датасет.
          </p>
        </div>
        <div className="hidden md:flex items-center gap-2 text-[10px] text-[var(--text-4)] font-mono">
          <span
            className="w-1.5 h-1.5 rounded-full animate-pulse"
            style={{ background: "var(--tumar)", boxShadow: "0 0 6px var(--tumar)" }}
          />
          LIVE · tumar.firewall
        </div>
      </div>

      <div className="card overflow-hidden" style={{ background: "#0a0d12" }}>
        {/* Terminal chrome */}
        <div
          className="px-4 py-2 border-b border-[var(--border)] flex items-center gap-2"
          style={{ background: "var(--card-nested)" }}
        >
          <span className="flex gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500/50" />
            <span className="w-2.5 h-2.5 rounded-full bg-yellow-500/50" />
            <span className="w-2.5 h-2.5 rounded-full bg-green-500/50" />
          </span>
          <span className="text-[10px] font-mono text-[var(--text-4)] ml-2">
            tail -f /var/log/tumar/attacks.jsonl
          </span>
        </div>

        {/* Log lines */}
        <div className="font-mono text-[12px] divide-y divide-[var(--border)]/40">
          {events.length === 0 && (
            <div className="px-4 py-12 text-center text-[var(--text-4)]">
              Подключение к feed…
            </div>
          )}
          {events.map((e) => {
            const layerName = LAYER_NAMES[(e.highest_layer ?? 1) - 1] ?? "Unknown";
            const verdictColor = VERDICT_COLOR[e.verdict] ?? "var(--text-3)";
            const verdictLabel = VERDICT_LABEL[e.verdict] ?? e.verdict?.toUpperCase();
            return (
              <div
                key={e.id}
                className="feed-entry px-4 py-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 hover:bg-white/[0.02]"
              >
                <span className="text-[var(--text-4)] text-[10px] tabular-nums w-24 flex-shrink-0">
                  {e.ts ? new Date(e.ts).toLocaleTimeString("ru-RU", { hour12: false }) : "--:--:--"}
                </span>
                <span className="text-[var(--text-3)] flex-shrink-0">
                  [<span className="text-[var(--text-2)]">{attackType(e)}</span>]
                </span>
                <span className="text-[var(--text-4)]">→</span>
                <span
                  className="font-semibold flex-shrink-0"
                  style={{ color: verdictColor }}
                >
                  {verdictLabel}
                </span>
                <span className="text-[var(--text-4)] text-[11px]">
                  (слой {layerName})
                </span>
                <span className="text-[var(--text-3)] text-[11px] truncate flex-1 min-w-0">
                  &ldquo;{maskPrompt(e.input_preview, 80)}&rdquo;
                </span>
                <span className="text-[var(--text-4)] text-[10px] flex-shrink-0 ml-auto">
                  {maskActor(e.id)} · {e.ts ? relativeTime(e.ts) : ""}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

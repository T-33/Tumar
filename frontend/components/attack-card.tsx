"use client";
import type { AttackEvent } from "@/lib/types";

const SEV_DOT: Record<string, string> = {
  critical: "bg-red-500",
  high: "bg-orange-500",
  medium: "bg-yellow-500",
  low: "bg-blue-500",
  none: "bg-zinc-500",
};

const VERDICT_BADGE: Record<string, string> = {
  blocked: "badge-blocked",
  redacted: "badge-redacted",
  pass: "badge-pass",
};

function timeAgo(ts: string) {
  const diff = Math.floor((Date.now() - new Date(ts).getTime()) / 1000);
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}

export function AttackCard({
  event,
  selected,
  onClick,
}: {
  event: AttackEvent;
  selected: boolean;
  onClick: () => void;
}) {
  const dot = SEV_DOT[event.severity] ?? SEV_DOT.none;
  const badge = VERDICT_BADGE[event.verdict] ?? "badge-pass";

  return (
    <button
      onClick={onClick}
      className={`feed-entry w-full text-left p-3 rounded-lg border transition-all duration-200 cursor-pointer ${
        selected
          ? "border-[var(--tumar)] bg-[var(--card-nested)]"
          : "border-[var(--border)] bg-[var(--card)] hover:bg-[var(--card-nested)] hover:border-zinc-600"
      }`}
      style={
        selected
          ? { boxShadow: "0 0 0 1px rgba(16,185,129,.25)" }
          : event.severity === "critical"
          ? { borderLeftColor: "var(--critical)", borderLeftWidth: 3 }
          : event.severity === "high"
          ? { borderLeftColor: "var(--high)", borderLeftWidth: 3 }
          : {}
      }
    >
      <div className="flex items-start justify-between gap-2 mb-1">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`w-2 h-2 rounded-full flex-shrink-0 mt-0.5 ${dot}`} />
          <span className="text-xs font-medium text-[var(--text-1)] truncate">
            {event.severity?.toUpperCase()} · L{event.highest_layer || "?"}
          </span>
        </div>
        <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium flex-shrink-0 ${badge}`}>
          {event.verdict?.toUpperCase()}
        </span>
      </div>
      <p className="text-xs text-[var(--text-3)] truncate mb-1.5 font-mono">
        {event.input_preview?.slice(0, 90)}
      </p>
      <div className="flex items-center justify-between text-[10px] text-[var(--text-4)]">
        <span>{event.ts ? timeAgo(event.ts) : ""}</span>
        <span>{event.latency_ms}ms</span>
      </div>
    </button>
  );
}

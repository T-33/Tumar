"use client";

import type { AttackEvent } from "@/lib/types";

const SEV_DOT: Record<string, string> = {
  critical: "bg-red-400",
  high: "bg-orange-400",
  medium: "bg-yellow-400",
  low: "bg-blue-400",
  none: "bg-zinc-500",
};

const VERDICT_BADGE: Record<string, string> = {
  blocked: "badge-blocked",
  redacted: "badge-redacted",
  pass: "badge-pass",
};

const VERDICT_LABEL: Record<string, string> = {
  blocked: "BLOCKED",
  redacted: "REDACTED",
  pass: "PASS",
};

function timeAgo(ts: string) {
  const diff = Math.floor((Date.now() - new Date(ts).getTime()) / 1000);
  if (diff < 60) return `${diff}s`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
  return `${Math.floor(diff / 86400)}d`;
}

export function EventTable({
  events,
  selectedId,
  onSelect,
}: {
  events: AttackEvent[];
  selectedId?: string | null;
  onSelect: (e: AttackEvent) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="tbl">
        <thead>
          <tr>
            <th style={{ width: 70 }}>Время</th>
            <th style={{ width: 140 }}>Угроза</th>
            <th>Промпт</th>
            <th style={{ width: 100 }}>Действие</th>
            <th style={{ width: 60, textAlign: "right" }}>Latency</th>
          </tr>
        </thead>
        <tbody>
          {events.map((e) => {
            const dot = SEV_DOT[e.severity] ?? SEV_DOT.none;
            const badge = VERDICT_BADGE[e.verdict] ?? "badge-pass";
            const label = VERDICT_LABEL[e.verdict] ?? e.verdict?.toUpperCase();
            const preview = e.input_preview ?? "";
            const isSelected = selectedId === e.id;
            return (
              <tr
                key={e.id}
                className={`feed-entry ${isSelected ? "selected" : ""}`}
                onClick={() => onSelect(e)}
              >
                <td className="text-[var(--text-4)] font-mono text-[11px] whitespace-nowrap">
                  {e.ts ? timeAgo(e.ts) : "—"}
                </td>
                <td>
                  <div className="flex items-center gap-2">
                    <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${dot}`} />
                    <span className="text-[11px] font-medium text-[var(--text-2)] uppercase tracking-wide">
                      {e.severity}
                    </span>
                    <span className="text-[10px] text-[var(--text-4)] font-mono">
                      L{e.highest_layer || "?"}
                    </span>
                  </div>
                </td>
                <td className="max-w-0">
                  <div
                    className="font-mono text-[11px] text-[var(--text-3)] truncate"
                    title={preview}
                  >
                    {preview || <span className="text-[var(--text-4)] italic">(пустой)</span>}
                  </div>
                </td>
                <td>
                  <span className={`text-[10px] px-2 py-0.5 rounded font-semibold ${badge}`}>
                    {label}
                  </span>
                </td>
                <td className="text-right font-mono text-[11px] text-[var(--text-4)] whitespace-nowrap">
                  {e.latency_ms}ms
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

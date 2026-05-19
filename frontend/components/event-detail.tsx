"use client";
import { useState } from "react";
import type { AttackEvent, LayerResult } from "@/lib/types";

const VERDICT_ICON: Record<string, string> = { blocked: "🛑", redacted: "⚠️", pass: "✅" };
const SEV_COLOR: Record<string, string> = {
  critical: "text-red-400",
  high: "text-orange-400",
  medium: "text-yellow-400",
  low: "text-blue-400",
  none: "text-zinc-400",
};

function LayerRow({ layer }: { layer: LayerResult }) {
  const [open, setOpen] = useState(false);
  const icon = layer.verdict === "block" ? "🛑" : layer.verdict === "suspicious" ? "⚠️" : "✅";
  return (
    <div className="border border-[var(--border)] rounded-lg overflow-hidden">
      <button
        className="w-full flex items-center justify-between px-3 py-2 bg-[var(--card-nested)] hover:bg-[var(--card-hover)] transition-colors text-left"
        onClick={() => setOpen(!open)}
      >
        <span className="text-xs font-medium text-[var(--text-2)]">
          {icon} Layer {layer.layer} — {layer.name}
        </span>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-[var(--text-4)]">{layer.latency_ms}ms</span>
          <span className="text-[var(--text-4)] text-xs">{open ? "▲" : "▼"}</span>
        </div>
      </button>
      {open && layer.hits.length > 0 && (
        <div className="px-3 py-2 space-y-1 bg-[var(--card)]">
          {layer.hits.map((h, i) => (
            <div key={i} className="flex items-start gap-2 text-xs">
              <span className="text-[var(--text-4)] font-mono">{h.type}</span>
              <span className="text-[var(--text-3)] font-mono flex-1 truncate">&quot;{h.evidence}&quot;</span>
              <span className="text-[var(--tumar)] flex-shrink-0">score: {h.score.toFixed(2)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function EventDetail({ event }: { event: AttackEvent | null }) {
  const [lang, setLang] = useState<"ru" | "kk">("ru");

  if (!event) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center text-[var(--text-4)]">
          <div className="text-4xl mb-3">🛡️</div>
          <p className="text-sm">Select an event to see details</p>
        </div>
      </div>
    );
  }

  const verdictIcon = VERDICT_ICON[event.verdict] ?? "?";
  const sevColor = SEV_COLOR[event.severity] ?? SEV_COLOR.none;

  return (
    <div className="h-full overflow-y-auto p-4 space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-lg">{verdictIcon}</span>
            <span className="text-base font-semibold text-[var(--text-1)]">
              {event.verdict?.toUpperCase()}
            </span>
            <span className={`text-sm font-medium uppercase ${sevColor}`}>{event.severity}</span>
          </div>
          <p className="text-xs text-[var(--text-4)] font-mono">ID: {event.id?.slice(0, 16)}...</p>
        </div>
        <div className="text-right text-xs text-[var(--text-4)]">
          <div>{event.latency_ms}ms total</div>
          <div>Layer {event.highest_layer || 0} hit</div>
        </div>
      </div>

      {/* Payload */}
      <div>
        <p className="text-xs text-[var(--text-4)] mb-1 uppercase tracking-wider">Input</p>
        <div className="card-nested px-3 py-2">
          <pre className="text-xs font-mono text-[var(--text-2)] whitespace-pre-wrap break-all" suppressHydrationWarning>
            {event.input_preview}
          </pre>
        </div>
      </div>

      {/* Layers breakdown */}
      {event.layers_json && event.layers_json.length > 0 && (
        <div>
          <p className="text-xs text-[var(--text-4)] mb-2 uppercase tracking-wider">Layer Analysis</p>
          <div className="space-y-1.5">
            {event.layers_json.map((layer, i) => (
              <LayerRow key={i} layer={layer} />
            ))}
          </div>
        </div>
      )}

      {/* Matched patterns */}
      {event.matched_patterns && event.matched_patterns.length > 0 && (
        <div>
          <p className="text-xs text-[var(--text-4)] mb-2 uppercase tracking-wider">Matched Patterns</p>
          <div className="space-y-1">
            {event.matched_patterns.map((p, i) => (
              <div key={i} className="flex items-center justify-between card-nested px-3 py-1.5">
                <span className="text-xs text-[var(--text-2)]">{p.name}</span>
                <span className="text-xs font-mono text-[var(--tumar)]">
                  sim: {(p.similarity * 100).toFixed(0)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Explanation */}
      {(event.explanation_ru || event.explanation_kk) && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs text-[var(--text-4)] uppercase tracking-wider">Explanation</p>
            <div className="flex gap-1">
              {(["ru", "kk"] as const).map((l) => (
                <button
                  key={l}
                  onClick={() => setLang(l)}
                  className={`text-[10px] px-2 py-0.5 rounded font-mono transition-colors ${
                    lang === l
                      ? "bg-[var(--tumar)] text-black"
                      : "bg-[var(--card-nested)] text-[var(--text-4)] hover:text-[var(--text-2)]"
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div className="card-nested px-3 py-2">
            <p className="text-xs text-[var(--text-2)] leading-relaxed">
              {lang === "ru" ? event.explanation_ru : event.explanation_kk}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

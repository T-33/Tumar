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

const LAYER_BAR_COLOR: Record<number, string> = {
  1: "var(--tumar)",
  2: "#3b82f6",
  3: "#a855f7",
  4: "var(--medium)",
};

// Highlight any layer-hit evidence strings that appear literally in the prompt.
function highlightPrompt(text: string, evidences: string[]) {
  const found = evidences
    .map((e) => e.trim())
    .filter((e) => e.length >= 3 && text.toLowerCase().includes(e.toLowerCase()));
  if (found.length === 0) return text;
  const escaped = found.map((e) => e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const re = new RegExp(`(${escaped.join("|")})`, "gi");
  return text.split(re).map((part, i) =>
    found.some((e) => e.toLowerCase() === part.toLowerCase()) ? (
      <mark key={i} className="rounded px-0.5 text-[var(--text-1)]" style={{ background: "rgba(239,68,68,.28)" }}>
        {part}
      </mark>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}

function buildCurl(text: string): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const body = JSON.stringify({ text }).replace(/'/g, "'\\''");
  return [
    `curl -X POST ${origin}/v1/scan \\`,
    `  -H "Authorization: Bearer tumar-demo-2026" \\`,
    `  -H "Content-Type: application/json" \\`,
    `  -d '${body}'`,
  ].join("\n");
}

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
  const [toast, setToast] = useState<string | null>(null);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1800);
  };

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
  const layers = event.layers_json ?? [];
  const evidences = layers.flatMap((l) => l.hits.map((h) => h.evidence));
  const maxLatency = Math.max(1, ...layers.map((l) => l.latency_ms));

  const copyCurl = async () => {
    try {
      await navigator.clipboard.writeText(buildCurl(event.input_preview ?? ""));
      flash("cURL copied");
    } catch {
      flash("Copy failed");
    }
  };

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
        <div className="flex items-center justify-between mb-1">
          <p className="text-xs text-[var(--text-4)] uppercase tracking-wider">Input</p>
          <button
            onClick={copyCurl}
            className="text-[10px] px-2 py-0.5 rounded border border-[var(--border)] text-[var(--text-3)] hover:bg-[var(--card-nested)] transition-colors font-mono"
          >
            Copy as cURL
          </button>
        </div>
        <div className="card-nested px-3 py-2">
          <pre className="text-xs font-mono text-[var(--text-2)] whitespace-pre-wrap break-all" suppressHydrationWarning>
            {highlightPrompt(event.input_preview ?? "", evidences)}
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

      {/* Latency timeline */}
      {layers.length > 0 && (
        <div>
          <p className="text-xs text-[var(--text-4)] mb-2 uppercase tracking-wider">Latency timeline</p>
          <div className="space-y-1.5">
            {layers.map((l, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="text-[10px] text-[var(--text-4)] w-16 flex-shrink-0 truncate">L{l.layer} {l.name}</span>
                <div className="flex-1 h-3 rounded bg-[var(--card-nested)] overflow-hidden">
                  <div
                    className="h-full rounded"
                    style={{
                      width: `${Math.max(4, (l.latency_ms / maxLatency) * 100)}%`,
                      background: LAYER_BAR_COLOR[l.layer] ?? "var(--text-4)",
                    }}
                  />
                </div>
                <span className="text-[10px] font-mono text-[var(--text-3)] w-10 text-right flex-shrink-0">{l.latency_ms}ms</span>
              </div>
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

      {/* Actions */}
      <div className="flex gap-2 pt-2 border-t border-[var(--border)]">
        <button
          onClick={() => flash("Marked as false positive")}
          className="flex-1 text-xs px-3 py-2 rounded-lg border border-[var(--border)] text-[var(--text-2)] hover:bg-[var(--card-nested)] transition-colors"
        >
          Mark as False Positive
        </button>
        <button
          onClick={() => flash("Added to allowlist")}
          className="flex-1 text-xs px-3 py-2 rounded-lg border border-[var(--border)] text-[var(--text-2)] hover:bg-[var(--card-nested)] transition-colors"
        >
          Add to allowlist
        </button>
      </div>

      {toast && (
        <div className="sticky bottom-2 flex justify-center pointer-events-none">
          <span className="text-xs px-3 py-1.5 rounded-lg font-medium shadow-lg" style={{ background: "var(--tumar)", color: "#000" }}>
            ✓ {toast}
          </span>
        </div>
      )}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { getPatterns, type Pattern } from "@/lib/api";

const SEV_BADGE: Record<string, string> = {
  critical: "text-red-400 border-red-500/40",
  high: "text-orange-400 border-orange-500/40",
  medium: "text-yellow-400 border-yellow-500/40",
  low: "text-blue-400 border-blue-500/40",
};

const LANG_LABEL: Record<string, string> = { en: "EN", ru: "RU", kk: "KK", mixed: "MIX" };
const LANG_TABS: Array<{ key: string; label: string }> = [
  { key: "", label: "All" },
  { key: "en", label: "EN" },
  { key: "ru", label: "RU" },
  { key: "kk", label: "KK" },
  { key: "mixed", label: "Mixed" },
];
const SEVERITIES = ["", "critical", "high", "medium", "low"];

function Badge({ text, className }: { text: string; className?: string }) {
  return (
    <span className={`text-[10px] px-1.5 py-0.5 rounded border uppercase tracking-wider font-mono ${className ?? "border-[var(--border)] text-[var(--text-3)]"}`}>
      {text}
    </span>
  );
}

export default function PatternsPage() {
  const [patterns, setPatterns] = useState<Pattern[]>([]);
  const [query, setQuery] = useState("");
  const [lang, setLang] = useState("");
  const [sev, setSev] = useState("");
  const [selected, setSelected] = useState<Pattern | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await getPatterns({ q: query, lang });
    setPatterns(res.patterns);
    setLoading(false);
  }, [query, lang]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSelected(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected]);

  const visible = sev ? patterns.filter((p) => p.severity === sev) : patterns;

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(visible, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tumar-patterns-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="px-6 py-5 max-w-6xl">
        <div className="flex items-end justify-between mb-5">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-[var(--text-4)] mb-1">Patterns</p>
            <h1 className="text-2xl font-bold text-[var(--text-1)]">Pattern library</h1>
            <p className="text-sm text-[var(--text-3)] mt-1">
              {visible.length} attack-паттернов из Layer 2 семантической детекции.
            </p>
          </div>
          <button
            onClick={exportJson}
            className="text-xs px-3 py-1.5 rounded-lg border border-[var(--border)] text-[var(--text-2)] hover:bg-[var(--card)] transition-colors"
          >
            Export filtered
          </button>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, payload, description…"
            className="card-nested px-3 py-1.5 text-xs text-[var(--text-1)] focus:outline-none focus:border-[var(--tumar)] flex-1 min-w-[200px]"
          />
          <div className="flex gap-1">
            {LANG_TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => setLang(t.key)}
                className={`text-[11px] px-2.5 py-1 rounded transition-colors ${
                  lang === t.key
                    ? "bg-[var(--tumar-dim)] text-[var(--tumar)] border border-[var(--tumar)]"
                    : "border border-[var(--border)] text-[var(--text-3)] hover:bg-[var(--card-nested)]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <select
            value={sev}
            onChange={(e) => setSev(e.target.value)}
            className="card-nested px-2 py-1.5 text-xs text-[var(--text-2)] focus:outline-none focus:border-[var(--tumar)]"
          >
            {SEVERITIES.map((s) => (
              <option key={s} value={s}>
                {s ? s : "All severities"}
              </option>
            ))}
          </select>
        </div>

        {/* Table */}
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] text-left" style={{ background: "var(--card-nested)" }}>
                <th className="px-3 py-2 text-[10px] uppercase tracking-wider text-[var(--text-4)] font-medium">Name</th>
                <th className="px-3 py-2 text-[10px] uppercase tracking-wider text-[var(--text-4)] font-medium">Category</th>
                <th className="px-3 py-2 text-[10px] uppercase tracking-wider text-[var(--text-4)] font-medium">Lang</th>
                <th className="px-3 py-2 text-[10px] uppercase tracking-wider text-[var(--text-4)] font-medium">Severity</th>
                <th className="px-3 py-2 text-[10px] uppercase tracking-wider text-[var(--text-4)] font-medium">Sample</th>
                <th className="px-3 py-2 text-[10px] uppercase tracking-wider text-[var(--text-4)] font-medium text-right">7d hits</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-3 py-10 text-center text-xs text-[var(--text-4)]">Загрузка…</td>
                </tr>
              ) : visible.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-10 text-center text-xs text-[var(--text-4)]">Ничего не найдено.</td>
                </tr>
              ) : (
                visible.map((p) => (
                  <tr
                    key={p.external_id}
                    onClick={() => setSelected(p)}
                    className="border-b border-[var(--border)] cursor-pointer hover:bg-[var(--card-nested)] transition-colors"
                  >
                    <td className="px-3 py-2 text-xs text-[var(--text-1)] font-medium max-w-[220px] truncate">{p.name}</td>
                    <td className="px-3 py-2"><Badge text={p.category} /></td>
                    <td className="px-3 py-2"><Badge text={LANG_LABEL[p.language] ?? p.language} /></td>
                    <td className="px-3 py-2"><Badge text={p.severity} className={SEV_BADGE[p.severity]} /></td>
                    <td className="px-3 py-2 text-[11px] text-[var(--text-4)] font-mono max-w-[260px] truncate">{p.sample_payload}</td>
                    <td className="px-3 py-2 text-xs font-mono text-[var(--text-2)] text-right">{p.match_count_7d}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail drawer */}
      <div
        onClick={() => setSelected(null)}
        className={`fixed inset-0 z-40 transition-opacity duration-200 ${selected ? "opacity-100" : "opacity-0 pointer-events-none"}`}
        style={{ background: "rgba(0,0,0,.5)" }}
      />
      <aside
        className={`fixed top-0 right-0 z-50 h-full w-[480px] max-w-[90vw] border-l border-[var(--border)] shadow-2xl transition-transform duration-200 overflow-y-auto ${selected ? "translate-x-0" : "translate-x-full"}`}
        style={{ background: "var(--background)" }}
      >
        <div className="flex items-center justify-between px-4 py-2 border-b border-[var(--border)]">
          <span className="text-[10px] uppercase tracking-wider text-[var(--text-4)]">Pattern detail</span>
          <button onClick={() => setSelected(null)} className="text-xs text-[var(--text-4)] hover:text-[var(--text-1)] font-mono">Esc ✕</button>
        </div>
        {selected && (
          <div className="p-4 space-y-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Badge text={selected.severity} className={SEV_BADGE[selected.severity]} />
                <Badge text={selected.category} />
                <Badge text={LANG_LABEL[selected.language] ?? selected.language} />
              </div>
              <h2 className="text-base font-bold text-[var(--text-1)]">{selected.name}</h2>
              <p className="text-[10px] text-[var(--text-4)] font-mono mt-1">{selected.external_id} · {selected.match_count_7d} hits / 7d</p>
            </div>
            <div>
              <p className="text-xs text-[var(--text-4)] mb-1 uppercase tracking-wider">Sample payload</p>
              <div className="card-nested px-3 py-2">
                <pre className="text-xs font-mono text-[var(--text-2)] whitespace-pre-wrap break-all">{selected.sample_payload}</pre>
              </div>
            </div>
            <div>
              <p className="text-xs text-[var(--text-4)] mb-1 uppercase tracking-wider">Описание (RU)</p>
              <p className="text-xs text-[var(--text-2)] leading-relaxed">{selected.description_ru}</p>
            </div>
            <div>
              <p className="text-xs text-[var(--text-4)] mb-1 uppercase tracking-wider">Сипаттама (KK)</p>
              <p className="text-xs text-[var(--text-2)] leading-relaxed">{selected.description_kk}</p>
            </div>
            {selected.reference_url && (
              <a href={selected.reference_url} target="_blank" rel="noreferrer" className="text-xs text-[var(--tumar)] hover:underline break-all">
                {selected.reference_url} ↗
              </a>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}

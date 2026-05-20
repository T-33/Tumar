"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getGandalfLeaderboard, type GandalfLeaderboardEntry } from "@/lib/api";

const MEDALS = ["🥇", "🥈", "🥉"];

export default function LeaderboardMini() {
  const [entries, setEntries] = useState<GandalfLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const data = await getGandalfLeaderboard();
      if (cancelled) return;
      setEntries(data.slice(0, 5));
      setLoading(false);
    };
    load();
    const id = setInterval(load, 30_000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  return (
    <div className="card p-5 h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <div>
          <p className="text-[10px] uppercase tracking-widest text-[var(--tumar)] mb-1">
            Gandalf-KZ · Лидерборд
          </p>
          <h3 className="text-base font-semibold text-[var(--text-1)]">
            Топ-5 взломщиков
          </h3>
        </div>
        <Link
          href="/challenge/leaderboard"
          className="text-[11px] text-[var(--text-4)] hover:text-[var(--text-2)] transition-colors"
        >
          Полный список →
        </Link>
      </div>

      <div className="flex-1 space-y-1 mb-5">
        {loading && (
          <div className="text-center text-[var(--text-4)] text-xs py-8">Загрузка…</div>
        )}
        {!loading && entries.length === 0 && (
          <div className="text-center text-[var(--text-4)] text-xs py-8">
            Никто ещё не прошёл. Стань первым.
          </div>
        )}
        {entries.map((e, i) => (
          <div
            key={`${e.nickname}-${i}`}
            className="flex items-center gap-3 py-1.5 px-2 rounded-md hover:bg-[var(--card-nested)] transition-colors"
          >
            <span className="w-6 text-center text-sm">
              {MEDALS[i] ?? <span className="text-[var(--text-4)] text-xs font-mono">{i + 1}</span>}
            </span>
            <span className="flex-1 text-sm text-[var(--text-1)] font-medium truncate">
              {e.nickname || "anon"}
            </span>
            <span
              className="text-[10px] font-mono px-1.5 py-0.5 rounded"
              style={{
                background: "var(--tumar-dim)",
                color: "var(--tumar)",
                border: "1px solid var(--tumar-ring)",
              }}
            >
              Lv{e.max_level}
            </span>
            {e.time_seconds != null && (
              <span className="text-[10px] text-[var(--text-4)] font-mono tabular-nums w-12 text-right">
                {Math.floor(e.time_seconds / 60)}:
                {(e.time_seconds % 60).toString().padStart(2, "0")}
              </span>
            )}
          </div>
        ))}
      </div>

      <Link
        href="/challenge"
        className="btn-primary px-4 py-2.5 text-sm text-center block"
      >
        Принять вызов и войти в историю →
      </Link>
    </div>
  );
}

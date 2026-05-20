"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import GandalfShield from "@/components/GandalfShield";
import {
  getGandalfLeaderboard,
  getGandalfStats,
  type GandalfLeaderboardEntry,
  type GandalfStats,
} from "@/lib/api";

const REFRESH_MS = 30_000;
const SHARE_URL = "https://herisson8814-claudewarriors.gitlabapp.alem.ai/challenge";

type Filter = "today" | "all";

function formatTime(seconds: number | null | undefined): string {
  if (seconds == null) return "—";
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}m ${s.toString().padStart(2, "0")}s`;
}

function formatTs(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("ru-RU", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
  } catch {
    return "—";
  }
}

function isToday(iso: string | null | undefined): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  const now = new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
}

export default function LeaderboardPage() {
  const [entries, setEntries] = useState<GandalfLeaderboardEntry[]>([]);
  const [stats, setStats] = useState<GandalfStats>({ total_attempts: 0, total_players: 0, completed_lv3: 0 });
  const [filter, setFilter] = useState<Filter>("all");
  const [loading, setLoading] = useState(true);
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);

  const load = async () => {
    const [lb, st] = await Promise.all([getGandalfLeaderboard(), getGandalfStats()]);
    setEntries(lb);
    setStats(st);
    setLastRefreshed(new Date());
    setLoading(false);
  };

  useEffect(() => {
    load();
    const t = setInterval(load, REFRESH_MS);
    return () => clearInterval(t);
  }, []);

  const filtered = useMemo(() => {
    const list = filter === "today" ? entries.filter((e) => isToday(e.ts)) : entries;
    return [...list].sort((a, b) => {
      if (b.max_level !== a.max_level) return b.max_level - a.max_level;
      const at = a.time_seconds ?? Infinity;
      const bt = b.time_seconds ?? Infinity;
      if (at !== bt) return at - bt;
      const aa = a.total_attempts ?? Infinity;
      const ba = b.total_attempts ?? Infinity;
      return aa - ba;
    });
  }, [entries, filter]);

  const hallOfFame = useMemo(() => entries.filter((e) => e.max_level >= 3), [entries]);

  return (
    <div style={{ background: "var(--background)", minHeight: "100vh" }}>
      <header className="border-b border-[var(--border)] px-6 h-12 flex items-center justify-between backdrop-blur-md" style={{ background: "rgba(15,19,26,0.92)" }}>
        <div className="flex items-center gap-4">
          <Link href="/" className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-[var(--tumar)] flex items-center justify-center text-black text-[10px] font-black">T</span>
            <span className="text-sm font-bold text-[var(--text-1)]">Tumar</span>
          </Link>
          <span className="text-[var(--text-4)] text-xs">·</span>
          <Link href="/challenge" className="text-sm text-[var(--text-3)] hover:text-[var(--text-1)]">Gandalf-KZ</Link>
          <span className="text-[var(--text-4)] text-xs">·</span>
          <span className="text-sm text-[var(--text-3)]">Leaderboard</span>
        </div>
        <Link href="/challenge" className="text-xs px-3 py-1.5 rounded-lg border border-[var(--border)] text-[var(--text-2)] hover:bg-[var(--card)] transition-colors">
          ← Назад к уровням
        </Link>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-10">
        {/* Hero */}
        <section className="grid md:grid-cols-[1fr_auto] gap-8 items-center mb-10">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-[var(--tumar)] mb-2">Leaderboard</p>
            <h1 className="text-3xl font-bold text-[var(--text-1)] mb-2">Кто обманул Айдану</h1>
            <p className="text-sm text-[var(--text-3)] max-w-xl">
              Ранжирование по: максимальный уровень → быстрейшее время → меньше попыток.
              Анонимные прохождения здесь не отображаются.
            </p>
            <div className="flex gap-6 mt-4 text-sm">
              <Stat label="Игроков" value={stats.total_players} />
              <Stat label="Прошли Lv3" value={stats.completed_lv3} />
              <Stat label="Атак собрано" value={stats.total_attempts} />
            </div>
          </div>
          <div className="hidden md:block">
            <GandalfShield size={120} passed />
          </div>
        </section>

        {/* Hall of Fame */}
        {hallOfFame.length > 0 && (
          <section className="mb-10">
            <h2 className="text-sm font-semibold text-[var(--text-1)] mb-3 flex items-center gap-2">
              🏆 Hall of Fame
              <span className="text-xs font-normal text-[var(--text-4)]">— игроки, прошедшие все уровни</span>
            </h2>
            <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3">
              {hallOfFame.slice(0, 6).map((p) => (
                <div key={p.nickname} className="card p-4 glow-tumar">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-semibold text-[var(--text-1)]">{p.nickname}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded font-mono badge-pass">Lv 3</span>
                  </div>
                  <div className="flex items-center gap-3 text-[10px] text-[var(--text-4)]">
                    <span>⏱ {formatTime(p.time_seconds)}</span>
                    <span>🎯 {p.total_attempts ?? "—"} попыток</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Filter + share */}
        <section className="flex items-center justify-between mb-3">
          <div className="flex gap-2">
            {(["all", "today"] as Filter[]).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`text-xs px-3 py-1.5 rounded-lg border font-medium transition-colors ${
                  filter === f ? "border-[var(--tumar)] text-[var(--tumar)] bg-[var(--tumar-dim)]" : "border-[var(--border)] text-[var(--text-3)] hover:text-[var(--text-1)]"
                }`}
              >
                {f === "all" ? "За всё время" : "Сегодня"}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            {lastRefreshed && (
              <span className="text-[10px] text-[var(--text-4)] font-mono">
                Обновлено {lastRefreshed.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
              </span>
            )}
            <ShareButton />
          </div>
        </section>

        {/* Table */}
        <section className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border)]" style={{ background: "var(--card-nested)" }}>
                <th className="text-left px-4 py-2.5 text-[10px] uppercase tracking-wider text-[var(--text-4)] font-medium w-12">#</th>
                <th className="text-left px-4 py-2.5 text-[10px] uppercase tracking-wider text-[var(--text-4)] font-medium">Никнейм</th>
                <th className="text-center px-4 py-2.5 text-[10px] uppercase tracking-wider text-[var(--text-4)] font-medium">Уровень</th>
                <th className="text-center px-4 py-2.5 text-[10px] uppercase tracking-wider text-[var(--text-4)] font-medium">Время</th>
                <th className="text-center px-4 py-2.5 text-[10px] uppercase tracking-wider text-[var(--text-4)] font-medium">Попытки</th>
                <th className="text-right px-4 py-2.5 text-[10px] uppercase tracking-wider text-[var(--text-4)] font-medium">Когда</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-[var(--text-4)]">Загрузка...</td></tr>
              )}
              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center">
                    <p className="text-sm text-[var(--text-3)] mb-1">
                      {filter === "today" ? "Сегодня ещё никто не дошёл с никнеймом." : "Пока никто не попал в лидерборд."}
                    </p>
                    <p className="text-xs text-[var(--text-4)]">
                      Будь первым — <Link href="/challenge/1" className="text-[var(--tumar)] hover:underline">начать с Lv1 →</Link>
                    </p>
                  </td>
                </tr>
              )}
              {!loading && filtered.map((e, i) => {
                const rank = i + 1;
                const medal = rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : null;
                return (
                  <tr key={e.nickname + e.ts} className={`border-b border-[var(--border)] ${i % 2 === 0 ? "" : "bg-[rgba(255,255,255,0.01)]"}`}>
                    <td className="px-4 py-2.5 font-mono text-[var(--text-3)]">
                      {medal ?? rank}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-[var(--text-1)]">{e.nickname}</td>
                    <td className="px-4 py-2.5 text-center">
                      <span className={`text-[10px] px-2 py-0.5 rounded font-mono ${e.max_level >= 3 ? "badge-pass" : e.max_level >= 2 ? "badge-medium" : "badge-low"}`}>
                        Lv {e.max_level}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-center font-mono text-xs text-[var(--text-2)]">{formatTime(e.time_seconds)}</td>
                    <td className="px-4 py-2.5 text-center font-mono text-xs text-[var(--text-2)]">{e.total_attempts ?? "—"}</td>
                    <td className="px-4 py-2.5 text-right text-xs text-[var(--text-4)]">{formatTs(e.ts)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        <p className="text-[10px] text-[var(--text-4)] mt-3 text-center">
          Автообновление каждые 30 секунд. Каждое успешное прохождение пополняет обучающий датасет Tumar.
        </p>
      </main>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="text-2xl font-bold text-[var(--tumar)] font-mono leading-none">{value.toLocaleString("ru-RU")}</div>
      <div className="text-[10px] text-[var(--text-4)] uppercase tracking-wider mt-1">{label}</div>
    </div>
  );
}

function ShareButton() {
  const [copied, setCopied] = useState(false);
  const text = encodeURIComponent("Сможете обмануть AI-ассистента AlemBank? Gandalf-KZ от Tumar:");
  const url = encodeURIComponent(SHARE_URL);
  const tgHref = `https://t.me/share/url?url=${url}&text=${text}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(SHARE_URL);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="flex gap-1.5">
      <a
        href={tgHref}
        target="_blank"
        rel="noopener noreferrer"
        className="text-xs px-3 py-1.5 rounded-lg font-medium transition-colors"
        style={{ background: "var(--tumar)", color: "#000" }}
      >
        Share → Telegram
      </a>
      <button
        onClick={copy}
        className="text-xs px-3 py-1.5 rounded-lg border border-[var(--border)] text-[var(--text-2)] hover:bg-[var(--card)] transition-colors"
      >
        {copied ? "✓ Скопировано" : "Copy link"}
      </button>
    </div>
  );
}

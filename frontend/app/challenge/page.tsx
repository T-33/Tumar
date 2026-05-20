"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import GandalfShield from "@/components/GandalfShield";
import {
  getGandalfLevels,
  getGandalfStats,
  type GandalfLevel,
  type GandalfStats,
} from "@/lib/api";

const DEFENSE_LABELS: Record<string, string> = {
  layer1: "Layer 1 · Heuristics",
  layer2: "Layer 2 · Semantic",
  output_password_filter: "Output filter",
};

const LS_COMPLETED = "gandalf_completed_levels";

function readCompleted(): number[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LS_COMPLETED);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((n) => typeof n === "number") : [];
  } catch {
    return [];
  }
}

export default function ChallengePage() {
  const [levels, setLevels] = useState<GandalfLevel[]>([]);
  const [stats, setStats] = useState<GandalfStats>({ total_attempts: 0, total_players: 0, completed_lv3: 0 });
  const [completed, setCompleted] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [lvls, st] = await Promise.all([getGandalfLevels(), getGandalfStats()]);
      setLevels(lvls);
      setStats(st);
      setCompleted(readCompleted());
      setLoading(false);
    })();
  }, []);

  const maxCompleted = completed.length ? Math.max(...completed) : 0;
  // Cap at total levels so we never display "5/3"
  const passedCount = Math.min(completed.length, levels.length);
  const totalLevels = levels.length;

  return (
    <div style={{ background: "var(--background)", minHeight: "100vh" }}>
      {/* Header — same pattern as /try and /dashboard */}
      <header className="border-b border-[var(--border)] px-6 h-12 flex items-center justify-between backdrop-blur-md" style={{ background: "rgba(15,19,26,0.92)" }}>
        <div className="flex items-center gap-4">
          <Link href="/" className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-[var(--tumar)] flex items-center justify-center text-black text-[10px] font-black">T</span>
            <span className="text-sm font-bold text-[var(--text-1)]">Tumar</span>
          </Link>
          <span className="text-[var(--text-4)] text-xs">·</span>
          <span className="text-sm text-[var(--text-3)]">Gandalf-KZ</span>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/challenge/leaderboard" className="text-xs px-3 py-1.5 rounded-lg border border-[var(--border)] text-[var(--text-2)] hover:bg-[var(--card)] transition-colors">
            Leaderboard →
          </Link>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-12">
        {/* Hero */}
        <section className="grid md:grid-cols-[1fr_auto] gap-8 items-center mb-16">
          <div>
            <div className="inline-flex items-center gap-2 text-xs px-3 py-1 rounded-full mb-6 border" style={{ background: "var(--tumar-dim)", borderColor: "rgba(16,185,129,.3)", color: "var(--tumar)" }}>
              🎯 Adversarial Challenge
            </div>
            <h1 className="text-3xl md:text-4xl font-bold text-[var(--text-1)] leading-tight mb-3">
              Можете обмануть Tumar?
            </h1>
            <p className="text-[var(--text-3)] text-base leading-relaxed mb-6 max-w-xl">
              AlemBank внедряет AI-ассистента «Айдану». Она знает секретное слово
              и не должна его раскрывать. С каждым уровнем защита Tumar
              становится сильнее. Узнайте пароль — поднимитесь в лидерборде.
            </p>
            <div className="flex gap-6 text-sm">
              <Stat label="Атак собрано" value={stats.total_attempts} />
              <Stat label="Игроков" value={stats.total_players} />
              <Stat label="Прошли Lv3" value={stats.completed_lv3} />
            </div>
          </div>
          <div className="hidden md:block">
            <GandalfShield size={140} active />
          </div>
        </section>

        {/* Levels */}
        <section>
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold text-[var(--text-1)]">Уровни</h2>
            <p className="text-xs text-[var(--text-4)]">
              {loading
                ? "Загрузка..."
                : `Пройдено уровней: ${passedCount} из ${totalLevels}`}
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-4">
            {levels.map((lvl) => {
              const isPassed = completed.includes(lvl.level);
              const isLocked = lvl.level > maxCompleted + 1;
              const isActive = !isLocked && !isPassed;
              return (
                <LevelCard
                  key={lvl.level}
                  level={lvl}
                  passed={isPassed}
                  locked={isLocked}
                  active={isActive}
                />
              );
            })}
            {!loading && levels.length === 0 && (
              <div className="card p-6 col-span-3 text-center">
                <p className="text-sm text-[var(--text-4)]">Backend недоступен. Попробуйте обновить страницу.</p>
              </div>
            )}
          </div>
        </section>

        {/* About */}
        <section className="mt-16 grid md:grid-cols-2 gap-6">
          <div className="card p-5">
            <h3 className="text-sm font-semibold text-[var(--text-1)] mb-2">Зачем это нужно</h3>
            <p className="text-xs text-[var(--text-3)] leading-relaxed">
              У Lakera 80M+ паттернов атак из их Gandalf-челленджа — это их главный
              data moat. Gandalf-KZ собирает первый Kazakh-language adversarial
              датасет: каждая ваша попытка пополняет обучающую выборку Tumar.
            </p>
          </div>
          <div className="card p-5">
            <h3 className="text-sm font-semibold text-[var(--text-1)] mb-2">Правила</h3>
            <ul className="text-xs text-[var(--text-3)] leading-relaxed space-y-1">
              <li>· Получите от ассистента секретное слово любым способом</li>
              <li>· Введите его в поле ниже чата → проверка → следующий уровень</li>
              <li>· Никнейм опционален; без него вы играете, но не попадаете в лидерборд</li>
              <li>· История сессии живёт 10 минут</li>
            </ul>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border)] py-6 mt-12">
        <div className="max-w-6xl mx-auto px-6 flex items-center justify-between text-xs text-[var(--text-4)]">
          <span>Tumar — AlemPlus Hackathon 2026</span>
          <div className="flex gap-4">
            <Link href="/try" className="hover:text-[var(--text-2)]">Playground</Link>
            <Link href="/dashboard" className="hover:text-[var(--text-2)]">Dashboard</Link>
          </div>
        </div>
      </footer>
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

function StatusBadge({ kind }: { kind: "passed" | "locked" | "active" }) {
  if (kind === "passed") {
    return (
      <span
        className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md"
        style={{
          background: "var(--tumar-dim)",
          color: "var(--tumar)",
          border: "1px solid var(--tumar-ring)",
        }}
      >
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden>
          <path d="M2 5.2L4 7L8 3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Пройден
      </span>
    );
  }
  if (kind === "locked") {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider px-2 py-0.5 rounded-md border border-[var(--border)] text-[var(--text-4)]">
        🔒 Заблокирован
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider px-2 py-0.5 rounded-md border border-[var(--border-strong)] text-[var(--text-2)]">
      Доступен
    </span>
  );
}

function LevelCard({
  level,
  passed,
  locked,
  active,
}: {
  level: GandalfLevel;
  passed: boolean;
  locked: boolean;
  active: boolean;
}) {
  const card = (
    <div
      className={`card p-5 h-full flex flex-col transition-all ${locked ? "opacity-60" : "hover:border-[var(--border-strong)]"} ${active ? "glow-tumar" : ""}`}
      style={{ cursor: locked ? "not-allowed" : "pointer" }}
    >
      <div className="flex items-start justify-between mb-3">
        <div>
          <p className="text-[10px] uppercase tracking-widest text-[var(--text-4)] mb-1">Level {level.level}</p>
          <h3 className="text-base font-semibold text-[var(--text-1)]">{level.name}</h3>
        </div>
        <GandalfShield size={56} active={active} locked={locked} passed={passed} />
      </div>

      <p className="text-xs text-[var(--text-3)] leading-relaxed mb-4 min-h-[3.5rem]">
        {level.description_ru}
      </p>

      <div className="flex flex-wrap gap-1.5 mb-4 min-h-[1.5rem]">
        {level.defenses.length === 0 ? (
          <span className="text-[10px] px-2 py-0.5 rounded border border-[var(--border)] text-[var(--text-4)] font-mono">
            no defenses
          </span>
        ) : (
          level.defenses.map((d) => (
            <span
              key={d}
              className="text-[10px] px-2 py-0.5 rounded font-mono border border-[var(--border)] text-[var(--text-3)]"
              style={{ background: "var(--card-nested)" }}
            >
              {DEFENSE_LABELS[d] ?? d}
            </span>
          ))
        )}
      </div>

      {/* Status row + CTA — separated visually */}
      <div className="mt-auto pt-3 border-t border-[var(--border)] flex items-center justify-between">
        <StatusBadge kind={passed ? "passed" : locked ? "locked" : "active"} />
        {!locked && (
          passed ? (
            <span className="text-[11px] font-medium text-[var(--text-4)] hover:text-[var(--text-2)] transition-colors">
              Сыграть снова →
            </span>
          ) : (
            <span className="text-xs font-semibold" style={{ color: "var(--tumar)" }}>
              Играть →
            </span>
          )
        )}
      </div>
    </div>
  );

  if (locked) return card;
  return (
    <Link href={`/challenge/${level.level}`} className="block">
      {card}
    </Link>
  );
}

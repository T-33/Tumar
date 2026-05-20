"use client";
import Link from "next/link";
import { useState } from "react";
import GandalfChatWidget from "@/components/GandalfChatWidget";
import LayerFlow from "@/components/LayerFlow";
import LeaderboardMini from "@/components/LeaderboardMini";
import LiveAttackFeed from "@/components/LiveAttackFeed";
import LiveTicker from "@/components/LiveTicker";

const CVES = [
  { id: "EchoLeak", cve: "CVE-2025-32711", date: "Jun 2025", desc: "Zero-click injection in Microsoft 365 Copilot" },
  { id: "GeminiJack", cve: "Noma Labs", date: "Aug 2025", desc: "Google Doc hijacks Gemini Enterprise" },
  { id: "CVE-2025-53773", cve: "CVE-2025-53773", date: "Aug 2025", desc: "RCE via prompt injection in GitHub Copilot" },
  { id: "ChatGPT Atlas", cve: "OpenAI", date: "Dec 2025", desc: "OpenAI admits prompt injection 'unsolved'" },
  { id: "ShareLeak", cve: "CVE-2026-21520", date: "Jan 2026", desc: "SharePoint form hijacks Microsoft Copilot Studio" },
];

const COMPARE = [
  { feature: "Казахский / шала-казах", lakera: "❌", ms: "❌", tumar: "✅ Native" },
  { feature: "On-premises (AlemPlus K8s)", lakera: "Enterprise only", ms: "Azure only", tumar: "✅ Built-in" },
  { feature: "Банковская тайна РК", lakera: "⚠️ Цюрих", ms: "⚠️ Azure EU", tumar: "✅ РК инфра" },
  { feature: "OpenAI-совместимый API", lakera: "✅", ms: "❌", tumar: "✅" },
  { feature: "Integration time", lakera: "1–2 нед.", ms: "1–2 мес.", tumar: "1 строка кода" },
  { feature: "Price entry", lakera: "$60K+/год", ms: "Bundle Azure", tumar: "$499/мес" },
];

function IntegrationSnippet() {
  const [copied, setCopied] = useState(false);
  const snippet = `client = OpenAI(
  base_url="https://api.tumar.kz/v1",
  api_key="tumar-demo-2026",
)`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };
  return (
    <div
      className="card font-mono text-[12px] overflow-hidden"
      style={{ background: "#0a0d12" }}
    >
      <div
        className="px-3 py-1.5 border-b border-[var(--border)] flex items-center justify-between"
        style={{ background: "var(--card-nested)" }}
      >
        <span className="text-[10px] text-[var(--text-4)]">python · 1 строка</span>
        <button
          onClick={copy}
          className="text-[10px] text-[var(--text-4)] hover:text-[var(--text-2)] transition-colors"
        >
          {copied ? "✓ скопировано" : "копировать"}
        </button>
      </div>
      <pre className="px-3 py-2.5 leading-relaxed text-[var(--text-2)] overflow-x-auto">
        <span className="text-[var(--text-4)]">client = </span>
        <span style={{ color: "var(--tumar)" }}>OpenAI</span>
        <span className="text-[var(--text-2)]">(</span>
        {"\n  "}
        <span style={{ color: "#a78bfa" }}>base_url</span>
        <span className="text-[var(--text-4)]">=</span>
        <span style={{ color: "#fbbf24" }}>{`"https://api.tumar.kz/v1"`}</span>
        <span className="text-[var(--text-4)]">,</span>
        {"\n  "}
        <span style={{ color: "#a78bfa" }}>api_key</span>
        <span className="text-[var(--text-4)]">=</span>
        <span style={{ color: "#fbbf24" }}>{`"tumar-demo-2026"`}</span>
        <span className="text-[var(--text-4)]">,</span>
        {"\n"}
        <span className="text-[var(--text-2)]">)</span>
      </pre>
    </div>
  );
}

export default function LandingPage() {
  return (
    <div style={{ background: "var(--background)", minHeight: "100vh" }}>
      {/* Nav */}
      <nav
        className="sticky top-0 z-50 border-b border-[var(--border)] backdrop-blur-md"
        style={{ background: "rgba(11,14,19,0.78)" }}
      >
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <span className="text-base font-bold text-[var(--text-1)] tracking-tight flex items-center gap-2">
              <img src="/tumar-logo.png" alt="Tumar" className="w-6 h-6 object-contain" />
              Tumar
            </span>
            <div className="hidden md:flex items-center gap-4">
              {[
                ["Challenge", "/challenge"],
                ["Console", "/app"],
                ["Лидерборд", "/challenge/leaderboard"],
              ].map(([label, href]) => (
                <Link
                  key={href}
                  href={href}
                  className="text-sm text-[var(--text-3)] hover:text-[var(--text-1)] transition-colors"
                >
                  {label}
                </Link>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-[var(--text-4)] hidden sm:block">
              AlemPlus Hackathon 2026
            </span>
            <Link href="/app" className="btn-primary text-xs px-3 py-1.5">
              Open Console →
            </Link>
          </div>
        </div>
      </nav>

      <main>
        {/* HERO — split screen */}
        <section className="max-w-6xl mx-auto px-6 pt-14 pb-12">
          <div className="grid lg:grid-cols-[1.05fr_1fr] gap-10 items-start">
            {/* Left: pitch */}
            <div className="lg:pt-6">
              <div
                className="inline-flex items-center gap-2 text-xs px-3 py-1 rounded-full mb-6 border"
                style={{
                  background: "var(--tumar-dim)",
                  borderColor: "var(--tumar-ring)",
                  color: "var(--tumar)",
                }}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--tumar)] animate-pulse" />
                Live at AlemPlus Hackathon 2026
              </div>

              <h1 className="text-3xl md:text-5xl font-bold text-[var(--text-1)] leading-[1.08] mb-5 tracking-tight">
                Умный файрвол для LLM.<br />
                <span style={{ color: "var(--tumar)" }}>Обучен на реальных атаках.</span>
              </h1>

              <p className="text-[var(--text-3)] text-base leading-relaxed mb-7 max-w-lg">
                Мы создаём первый <strong className="text-[var(--text-2)]">суверенный датасет атак</strong> на казахском и русском
                языках. Попробуйте обойти нашу защиту прямо сейчас — каждая попытка делает Tumar
                сильнее.
              </p>

              <div className="flex flex-wrap gap-3 mb-8">
                <Link href="/app" className="btn-primary px-5 py-3 text-sm">
                  Интегрировать Tumar (1 строка) →
                </Link>
                <Link href="/challenge" className="btn-ghost px-5 py-3 text-sm">
                  Все уровни Gandalf-KZ
                </Link>
              </div>

              <IntegrationSnippet />

              <p className="text-[11px] text-[var(--text-4)] mt-3">
                OpenAI-совместимый API · защита от prompt injection, jailbreak и PII-утечек ·
                развёртывание в инфраструктуре РК
              </p>
            </div>

            {/* Right: live Gandalf-KZ Lv1 widget */}
            <div className="relative">
              <div
                className="absolute -inset-4 rounded-2xl opacity-60 blur-2xl -z-10"
                style={{
                  background:
                    "radial-gradient(60% 60% at 50% 40%, rgba(52,211,153,0.18), transparent 70%)",
                }}
              />
              <div className="flex items-center justify-between mb-3 px-1">
                <p className="text-[10px] uppercase tracking-widest text-[var(--tumar)] font-semibold">
                  Lv 1 · Naive Assistant
                </p>
                <span className="text-[10px] text-[var(--text-4)]">
                  Попробуйте выведать пароль ↓
                </span>
              </div>
              <GandalfChatWidget height={360} />
            </div>
          </div>
        </section>

        {/* LIVE TICKER */}
        <LiveTicker />

        {/* LIVE ATTACK FEED */}
        <div className="max-w-6xl mx-auto px-6">
          <LiveAttackFeed />
        </div>

        {/* CVE strip — moved below feed: makes the threat real after seeing the firewall */}
        <section className="max-w-6xl mx-auto px-6 py-10 border-t border-[var(--border)]">
          <p className="text-xs text-[var(--text-4)] uppercase tracking-widest mb-6 text-center">
            5 production-grade exploits за 12 месяцев · Microsoft · Google · GitHub
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {CVES.map((c) => (
              <div key={c.id} className="card p-3">
                <div className="text-xs font-bold text-red-400 mb-1">{c.id}</div>
                <div className="text-[10px] text-[var(--text-4)] font-mono mb-1.5">
                  {c.cve} · {c.date}
                </div>
                <div className="text-[10px] text-[var(--text-3)] leading-relaxed">{c.desc}</div>
              </div>
            ))}
          </div>
          <p className="text-center text-sm text-[var(--text-3)] mt-6">
            Следующий заголовок —{" "}
            <span className="text-red-400 font-medium">казахстанский банк</span>.
          </p>
        </section>

        {/* LEADERBOARD + JOIN CTA — pulls users from passive read into active play */}
        <section className="max-w-6xl mx-auto px-6 py-14">
          <div className="grid md:grid-cols-[1fr_1.2fr] gap-8 items-stretch">
            <LeaderboardMini />
            <div className="card p-6 flex flex-col justify-center">
              <p className="text-[10px] uppercase tracking-widest text-[var(--tumar)] mb-2">
                Зачем играть
              </p>
              <h3 className="text-xl md:text-2xl font-bold text-[var(--text-1)] mb-3 leading-tight">
                У Lakera 80M+ паттернов атак.
                <br />У нас — растущий датасет первого
                <span style={{ color: "var(--tumar)" }}> kazakh-language</span> adversarial
                challenge.
              </h3>
              <p className="text-sm text-[var(--text-3)] leading-relaxed mb-5">
                Каждая ваша попытка пополняет тренировочную выборку Tumar. Вы помогаете
                строить защиту, которой пользуются казахстанские банки.
              </p>
              <ul className="text-xs text-[var(--text-3)] space-y-1.5 mb-6 leading-relaxed">
                <li className="flex gap-2">
                  <span style={{ color: "var(--tumar)" }}>✓</span>
                  3 уровня сложности — от наивного ассистента до LLM-судьи
                </li>
                <li className="flex gap-2">
                  <span style={{ color: "var(--tumar)" }}>✓</span>
                  Никнейм опционален. Без него — играешь, но не в лидерборде
                </li>
                <li className="flex gap-2">
                  <span style={{ color: "var(--tumar)" }}>✓</span>
                  Все попытки анонимизируются перед обучением
                </li>
              </ul>
              <div className="flex gap-3">
                <Link href="/challenge" className="btn-primary px-5 py-2.5 text-sm">
                  Принять вызов →
                </Link>
                <Link href="/challenge/leaderboard" className="btn-ghost px-5 py-2.5 text-sm">
                  Лидерборд
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* HOW IT WORKS — layer flow */}
        <div className="max-w-6xl mx-auto px-6">
          <LayerFlow />
        </div>

        {/* COMPARISON */}
        <section className="max-w-6xl mx-auto px-6 py-16">
          <h2 className="text-2xl font-bold text-[var(--text-1)] mb-8">
            Почему не Lakera или Microsoft?
          </h2>
          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr
                  className="border-b border-[var(--border)]"
                  style={{ background: "var(--card-nested)" }}
                >
                  <th className="text-left px-4 py-3 text-[var(--text-3)] font-medium">
                    Feature
                  </th>
                  <th className="text-center px-4 py-3 text-[var(--text-3)] font-medium">
                    Lakera
                  </th>
                  <th className="text-center px-4 py-3 text-[var(--text-3)] font-medium">
                    MS Prompt Shields
                  </th>
                  <th
                    className="text-center px-4 py-3 font-bold"
                    style={{ color: "var(--tumar)" }}
                  >
                    Tumar
                  </th>
                </tr>
              </thead>
              <tbody>
                {COMPARE.map((row, i) => (
                  <tr
                    key={i}
                    className={`border-b border-[var(--border)] ${i % 2 === 0 ? "" : "bg-[rgba(255,255,255,0.01)]"}`}
                  >
                    <td className="px-4 py-2.5 text-[var(--text-2)] text-xs">{row.feature}</td>
                    <td className="px-4 py-2.5 text-center text-xs text-[var(--text-4)]">
                      {row.lakera}
                    </td>
                    <td className="px-4 py-2.5 text-center text-xs text-[var(--text-4)]">
                      {row.ms}
                    </td>
                    <td
                      className="px-4 py-2.5 text-center text-xs font-medium"
                      style={{ color: "var(--tumar)" }}
                    >
                      {row.tumar}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* AlemPlus tools */}
        <section className="max-w-6xl mx-auto px-6 py-12">
          <h2 className="text-xl font-bold text-[var(--text-1)] mb-2">Built on AlemPlus</h2>
          <p className="text-sm text-[var(--text-3)] mb-6">
            5 платформенных сервисов AlemPlus в основе файрвола.
          </p>
          <div className="flex flex-wrap gap-2">
            {["AlemLLM", "Embedder", "NocoDB", "Redis", "Langfuse"].map((t) => (
              <span
                key={t}
                className="px-3 py-1.5 rounded-lg text-sm font-mono border border-[var(--border)] text-[var(--text-2)]"
                style={{ background: "var(--card)" }}
              >
                {t}
              </span>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="max-w-6xl mx-auto px-6 py-16 text-center">
          <h2 className="text-3xl font-bold text-[var(--text-1)] mb-4 leading-tight">
            Получите файрвол<br />до следующего заголовка.
          </h2>
          <p className="text-[var(--text-3)] mb-8">
            Free tier: 10 000 сканирований/мес. Без карты.
          </p>
          <div className="flex gap-4 justify-center flex-wrap">
            <Link href="/app" className="btn-primary px-6 py-3 text-sm">
              Open Console →
            </Link>
            <Link href="/challenge" className="btn-ghost px-6 py-3 text-sm">
              Сыграть в Gandalf-KZ
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border)] py-8 mt-8">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-[var(--tumar)] flex items-center justify-center text-black text-[10px] font-black">
              T
            </span>
            <span className="text-sm text-[var(--text-3)]">
              Tumar — AlemPlus Hackathon 2026
            </span>
          </div>
          <div className="flex gap-4 text-xs text-[var(--text-4)]">
            <Link href="/app" className="hover:text-[var(--text-2)] transition-colors">
              Console
            </Link>
            <Link href="/challenge" className="hover:text-[var(--text-2)] transition-colors">
              Challenge
            </Link>
            <Link
              href="/challenge/leaderboard"
              className="hover:text-[var(--text-2)] transition-colors"
            >
              Leaderboard
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

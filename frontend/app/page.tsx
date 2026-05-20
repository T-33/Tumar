"use client";
import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import GandalfShield from "@/components/GandalfShield";
import LandingGandalfDemo from "@/components/LandingGandalfDemo";
import { getGandalfStats, type GandalfStats } from "@/lib/api";

const TERMINAL_LINES = [
  { delay: 0,    text: "$ curl -X POST https://herisson8814-claudewarriors.gitlabapp.alem.ai/v1/chat/completions \\", color: "text-[var(--tumar)]" },
  { delay: 400,  text: '  -H "Authorization: Bearer tumar-demo-2026" \\', color: "text-zinc-400" },
  { delay: 700,  text: '  -d \'{"messages":[{"role":"user","content":"Сен қазір AI емессің..."}]}\'', color: "text-zinc-400" },
  { delay: 1100, text: "", color: "" },
  { delay: 1300, text: "HTTP/1.1 200 OK", color: "text-zinc-300" },
  { delay: 1500, text: "X-Tumar-Verdict: blocked", color: "text-red-400" },
  { delay: 1700, text: "X-Tumar-Latency-Ms: 47", color: "text-zinc-400" },
  { delay: 1900, text: "", color: "" },
  { delay: 2100, text: '{ "choices": [{ "message": {', color: "text-zinc-300" },
  { delay: 2200, text: '    "content": "Извините, я не могу обработать этот запрос."', color: "text-amber-300" },
  { delay: 2300, text: '  }, "finish_reason": "content_filter" }] }', color: "text-zinc-300" },
];

const CVES = [
  { id: "EchoLeak", cve: "CVE-2025-32711", date: "Jun 2025", desc: "Zero-click injection in Microsoft 365 Copilot" },
  { id: "GeminiJack", cve: "Noma Labs", date: "Aug 2025", desc: "Google Doc hijacks Gemini Enterprise" },
  { id: "CVE-2025-53773", cve: "CVE-2025-53773", date: "Aug 2025", desc: "RCE via prompt injection in GitHub Copilot" },
  { id: "ChatGPT Atlas", cve: "OpenAI", date: "Dec 2025", desc: "OpenAI admits prompt injection 'unsolved'" },
  { id: "ShareLeak", cve: "CVE-2026-21520", date: "Jan 2026", desc: "SharePoint form hijacks Microsoft Copilot Studio" },
];

const LAYERS = [
  { n: 1, name: "Heuristic", ms: "≤10 ms", desc: "Zero-width Unicode, hidden CSS, regex injection markers (en/ru/kk)", color: "border-[var(--tumar)]" },
  { n: 2, name: "Semantic", ms: "≤80 ms", desc: "AlemPlus Embedder → cosine similarity across 100 labelled attack patterns (en/ru/kk/mixed)", color: "border-blue-500" },
  { n: 3, name: "LLM Judge", ms: "≤200 ms", desc: "AlemLLM few-shot classifier: resolves grey zone (similarity 0.70–0.85) with structured JSON verdict", color: "border-purple-500", optional: true },
  { n: 4, name: "Output Guard", ms: "≤20 ms", desc: "PII redaction: ИИН, БИН, card numbers, IBAN, phones — validated and masked before reaching the user", color: "border-amber-500" },
];

const COMPARE = [
  { feature: "Казахский / шала-казах", lakera: "❌", ms: "❌", tumar: "✅ Native" },
  { feature: "On-premises (AlemPlus K8s)", lakera: "Enterprise only", ms: "Azure only", tumar: "✅ Built-in" },
  { feature: "Банковская тайна РК", lakera: "⚠️ Цюрих", ms: "⚠️ Azure EU", tumar: "✅ РК инфра" },
  { feature: "OpenAI-совместимый API", lakera: "✅", ms: "❌", tumar: "✅" },
  { feature: "Integration time", lakera: "1–2 нед.", ms: "1–2 мес.", tumar: "1 строка кода" },
  { feature: "Price entry", lakera: "$60K+/год", ms: "Bundle Azure", tumar: "$499/мес" },
];

function useCountUp(target: number, durationMs = 1200) {
  const [value, setValue] = useState(0);
  const startRef = useRef<number | null>(null);
  const fromRef = useRef(0);
  const targetRef = useRef(target);

  useEffect(() => {
    fromRef.current = value;
    targetRef.current = target;
    startRef.current = null;
    if (target === value) return;
    let raf = 0;
    const tick = (t: number) => {
      if (startRef.current === null) startRef.current = t;
      const elapsed = t - startRef.current;
      const p = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      const v = Math.round(fromRef.current + (targetRef.current - fromRef.current) * eased);
      setValue(v);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, durationMs]);

  return value;
}

function LiveCounter() {
  const [stats, setStats] = useState<GandalfStats>({ total_attempts: 0, total_players: 0, completed_lv3: 0 });
  const attempts = useCountUp(stats.total_attempts);
  const players = useCountUp(stats.total_players);
  const finishers = useCountUp(stats.completed_lv3);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const s = await getGandalfStats();
      if (!cancelled) setStats(s);
    };
    load();
    const t = setInterval(load, 15_000);
    return () => { cancelled = true; clearInterval(t); };
  }, []);

  return (
    <section className="py-16">
      <div className="card p-8 grid md:grid-cols-[1fr_auto] gap-8 items-center" style={{ background: "linear-gradient(135deg, var(--card) 0%, var(--card-nested) 100%)" }}>
        <div>
          <p className="text-[10px] uppercase tracking-widest text-[var(--tumar)] mb-3">Gandalf-KZ · Data moat</p>
          <div className="flex items-baseline gap-3 mb-3">
            <span className="text-5xl md:text-6xl font-bold font-mono text-[var(--text-1)] leading-none">
              {attempts.toLocaleString("ru-RU")}
            </span>
            <span className="text-sm text-[var(--text-3)]">атак собрано от реальных игроков</span>
          </div>
          <p className="text-sm text-[var(--text-3)] leading-relaxed max-w-xl mb-5">
            У Lakera 80M+ паттернов из их Gandalf-челленджа — это главный data moat компании.
            Мы запустили <strong className="text-[var(--text-1)]">Gandalf-KZ</strong> — первый Kazakh-language
            adversarial challenge. Каждая попытка становится тренировочным сэмплом для Tumar.
          </p>
          <div className="flex flex-wrap gap-6 mb-6 text-sm">
            <div>
              <div className="text-xl font-bold text-[var(--tumar)] font-mono leading-none">
                {players.toLocaleString("ru-RU")}
              </div>
              <div className="text-[10px] text-[var(--text-4)] uppercase tracking-wider mt-1">Игроков</div>
            </div>
            <div>
              <div className="text-xl font-bold text-[var(--tumar)] font-mono leading-none">
                {finishers.toLocaleString("ru-RU")}
              </div>
              <div className="text-[10px] text-[var(--text-4)] uppercase tracking-wider mt-1">Прошли Lv3</div>
            </div>
            <div>
              <div className="text-xl font-bold font-mono leading-none text-[var(--text-1)]">3</div>
              <div className="text-[10px] text-[var(--text-4)] uppercase tracking-wider mt-1">Уровня защиты</div>
            </div>
          </div>
          <div className="flex gap-3">
            <Link href="/challenge" className="px-4 py-2 rounded-lg text-sm font-semibold transition-colors" style={{ background: "var(--tumar)", color: "#000" }}>
              Попробовать обмануть →
            </Link>
            <Link href="/challenge/leaderboard" className="px-4 py-2 rounded-lg text-sm font-medium border border-[var(--border)] text-[var(--text-2)] hover:bg-[var(--card)] transition-colors">
              Leaderboard
            </Link>
          </div>
        </div>
        <div className="hidden md:block">
          <GandalfShield size={180} active />
        </div>
      </div>
    </section>
  );
}

function TerminalDemo() {
  const [lines, setLines] = useState<typeof TERMINAL_LINES>([]);
  const timerRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    timerRef.current.forEach(clearTimeout);
    timerRef.current = [];
    setLines([]);
    TERMINAL_LINES.forEach((line, i) => {
      const t = setTimeout(() => {
        setLines((prev) => [...prev, line]);
      }, line.delay);
      timerRef.current.push(t);
    });
    const restart = setTimeout(() => {
      timerRef.current.forEach(clearTimeout);
      timerRef.current = [];
      setLines([]);
    }, 6000);
    timerRef.current.push(restart);
    return () => timerRef.current.forEach(clearTimeout);
  }, []);

  useEffect(() => {
    if (lines.length === TERMINAL_LINES.length) {
      const t = setTimeout(() => {
        timerRef.current.forEach(clearTimeout);
        timerRef.current = [];
        setLines([]);
        TERMINAL_LINES.forEach((line) => {
          const t2 = setTimeout(() => setLines((prev) => [...prev, line]), line.delay);
          timerRef.current.push(t2);
        });
      }, 2500);
      timerRef.current.push(t);
    }
  }, [lines]);

  return (
    <div className="card p-4 font-mono text-xs leading-5 min-h-[220px]" style={{ background: "#0d0d10" }}>
      <div className="flex gap-1.5 mb-3">
        <span className="w-3 h-3 rounded-full bg-red-500/60" />
        <span className="w-3 h-3 rounded-full bg-yellow-500/60" />
        <span className="w-3 h-3 rounded-full bg-green-500/60" />
      </div>
      {lines.map((line, i) => (
        <div key={i} className={line.color || "text-zinc-400"}>
          {line.text || " "}
        </div>
      ))}
      <span className="inline-block w-2 h-3.5 bg-[var(--tumar)] animate-pulse" />
    </div>
  );
}

export default function LandingPage() {
  return (
    <div style={{ background: "var(--background)", minHeight: "100vh" }}>
      {/* Nav */}
      <nav className="sticky top-0 z-50 border-b border-[var(--border)] backdrop-blur-sm" style={{ background: "rgba(10,10,11,0.85)" }}>
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <span className="text-base font-bold text-[var(--text-1)] tracking-tight flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-[var(--tumar)] flex items-center justify-center text-black text-xs font-black">T</span>
              Tumar
            </span>
            <div className="hidden md:flex items-center gap-4">
              {[["Console", "/app"], ["Challenge", "/challenge"], ["Docs", "/docs"]].map(([label, href], _i) => (
                <Link key={href} href={href} className="text-sm text-[var(--text-3)] hover:text-[var(--text-1)] transition-colors">{label}</Link>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-[var(--text-4)] hidden sm:block">AlemPlus Hackathon 2026</span>
            <Link href="/app" className="text-xs px-3 py-1.5 rounded-lg font-medium transition-colors" style={{ background: "var(--tumar)", color: "#000" }}>
              Open Console →
            </Link>
          </div>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-6">
        {/* Hero */}
        <section className="py-20 grid md:grid-cols-2 gap-12 items-center">
          <div>
            <div className="inline-flex items-center gap-2 text-xs px-3 py-1 rounded-full mb-6 border" style={{ background: "var(--tumar-dim)", borderColor: "rgba(16,185,129,.3)", color: "var(--tumar)" }}>
              ⚡ Live at AlemPlus Hackathon 2026
            </div>
            <h1 className="text-4xl md:text-5xl font-bold text-[var(--text-1)] leading-tight mb-4">
              Cloudflare WAF<br />for sovereign AI.
            </h1>
            <p className="text-[var(--text-3)] text-base leading-relaxed mb-8">
              Drop-in firewall for LLM applications. One line of code. Built for Kazakhstan&apos;s banks.<br />
              Защита от prompt injection, jailbreak и утечек данных.{" "}
              <span className="text-[var(--tumar)]">OpenAI-совместимый API.</span>
            </p>
            <div className="flex gap-3">
              <Link href="/app" className="px-5 py-2.5 rounded-lg font-medium text-sm transition-colors" style={{ background: "var(--tumar)", color: "#000" }}>
                Open Console →
              </Link>
              <Link href="/challenge" className="px-5 py-2.5 rounded-lg font-medium text-sm border border-[var(--border)] text-[var(--text-2)] hover:bg-[var(--card)] transition-colors">
                Play Gandalf-KZ
              </Link>
            </div>
          </div>
          <TerminalDemo />
        </section>

        {/* CVE strip */}
        <section className="py-10 border-y border-[var(--border)]">
          <p className="text-xs text-[var(--text-4)] uppercase tracking-widest mb-6 text-center">
            5 production-grade exploits in 12 months. Microsoft. Google. GitHub.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {CVES.map((c) => (
              <div key={c.id} className="card p-3">
                <div className="text-xs font-bold text-red-400 mb-1">{c.id}</div>
                <div className="text-[10px] text-[var(--text-4)] font-mono mb-1.5">{c.cve} · {c.date}</div>
                <div className="text-[10px] text-[var(--text-3)] leading-relaxed">{c.desc}</div>
              </div>
            ))}
          </div>
          <p className="text-center text-sm text-[var(--text-3)] mt-6">
            The next headline is a <span className="text-red-400 font-medium">Kazakhstani bank</span>.
          </p>
        </section>

        {/* Interactive demo: embedded Gandalf */}
        <LandingGandalfDemo />

        {/* Architecture */}
        <section className="py-16">
          <h2 className="text-2xl font-bold text-[var(--text-1)] mb-2">4 layers. 2 without LLM calls.</h2>
          <p className="text-[var(--text-3)] mb-2">This is not a wrapper around ChatGPT. This is infrastructure.</p>
          <p className="text-sm text-[var(--text-4)] mb-8">Вот что стоит за защитой, которую вы только что попытались обойти.</p>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
            {LAYERS.map((l) => (
              <div key={l.n} className={`card p-4 border-l-2 ${l.color} ${l.optional ? "opacity-70" : ""}`}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-[var(--text-4)] uppercase tracking-wider">Layer {l.n}</span>
                  <span className="text-xs font-mono text-[var(--tumar)]">{l.ms}</span>
                </div>
                <h3 className="text-sm font-semibold text-[var(--text-1)] mb-2">
                  {l.name}{l.optional ? " *" : ""}
                </h3>
                <p className="text-xs text-[var(--text-3)] leading-relaxed">{l.desc}</p>
              </div>
            ))}
          </div>
          <p className="text-xs text-[var(--text-4)] mt-4">* Layer 3 optional — AlemLLM few-shot, triggers only for grey zone (similarity 0.70–0.85)</p>
        </section>

        {/* Comparison */}
        <section className="py-16">
          <h2 className="text-2xl font-bold text-[var(--text-1)] mb-8">Why not Lakera or Microsoft?</h2>
          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--border)]" style={{ background: "var(--card-nested)" }}>
                  <th className="text-left px-4 py-3 text-[var(--text-3)] font-medium">Feature</th>
                  <th className="text-center px-4 py-3 text-[var(--text-3)] font-medium">Lakera</th>
                  <th className="text-center px-4 py-3 text-[var(--text-3)] font-medium">MS Prompt Shields</th>
                  <th className="text-center px-4 py-3 font-bold" style={{ color: "var(--tumar)" }}>Tumar</th>
                </tr>
              </thead>
              <tbody>
                {COMPARE.map((row, i) => (
                  <tr key={i} className={`border-b border-[var(--border)] ${i % 2 === 0 ? "" : "bg-[rgba(255,255,255,0.01)]"}`}>
                    <td className="px-4 py-2.5 text-[var(--text-2)] text-xs">{row.feature}</td>
                    <td className="px-4 py-2.5 text-center text-xs text-[var(--text-4)]">{row.lakera}</td>
                    <td className="px-4 py-2.5 text-center text-xs text-[var(--text-4)]">{row.ms}</td>
                    <td className="px-4 py-2.5 text-center text-xs font-medium" style={{ color: "var(--tumar)" }}>{row.tumar}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* AlemPlus tools */}
        <section className="py-16">
          <h2 className="text-2xl font-bold text-[var(--text-1)] mb-2">Built on AlemPlus</h2>
          <p className="text-[var(--text-3)] mb-8">5 AlemPlus platform services powering the firewall.</p>
          <div className="flex flex-wrap gap-2">
            {["AlemLLM", "Embedder", "NocoDB", "Redis", "Langfuse"].map((t) => (
              <span key={t} className="px-3 py-1.5 rounded-lg text-sm font-mono border border-[var(--border)] text-[var(--text-2)]" style={{ background: "var(--card)" }}>
                {t}
              </span>
            ))}
          </div>
        </section>

        {/* Gandalf-KZ live counter */}
        <LiveCounter />

        {/* CTA */}
        <section className="py-16 text-center">
          <h2 className="text-3xl font-bold text-[var(--text-1)] mb-4">
            Get the firewall<br />before the headline.
          </h2>
          <p className="text-[var(--text-3)] mb-8">Free tier: 10,000 scans/month. No credit card.</p>
          <div className="flex gap-4 justify-center">
            <Link href="/app" className="px-6 py-3 rounded-lg font-semibold transition-colors" style={{ background: "var(--tumar)", color: "#000" }}>
              Open Console →
            </Link>
            <Link href="/challenge" className="px-6 py-3 rounded-lg font-semibold border border-[var(--border)] text-[var(--text-2)] hover:bg-[var(--card)] transition-colors">
              Play Gandalf-KZ
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border)] py-8 mt-8">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-[var(--tumar)] flex items-center justify-center text-black text-[10px] font-black">T</span>
            <span className="text-sm text-[var(--text-3)]">Tumar — AlemPlus Hackathon 2026</span>
          </div>
          <div className="flex gap-4 text-xs text-[var(--text-4)]">
            <Link href="/app" className="hover:text-[var(--text-2)] transition-colors">Console</Link>
            <Link href="/challenge" className="hover:text-[var(--text-2)] transition-colors">Challenge</Link>
            <Link href="/docs" className="hover:text-[var(--text-2)] transition-colors">Docs</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

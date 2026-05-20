"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type Health = "ok" | "degraded" | "down" | "unknown";

const NAV: Array<{ href: string; label: string; icon: string }> = [
  { href: "/app", label: "Overview", icon: "▦" },
  { href: "/app/events", label: "Events", icon: "≡" },
  { href: "/app/playground", label: "Playground", icon: "⌖" },
  { href: "/app/patterns", label: "Patterns", icon: "❖" },
];

const EXTERNAL: Array<{ href: string; label: string; icon: string }> = [
  { href: "/challenge", label: "Gandalf-KZ", icon: "↗" },
  { href: "/docs", label: "Docs", icon: "↗" },
];

const FOOTER: Array<{ href: string; label: string; icon: string }> = [
  { href: "/app/settings", label: "Settings", icon: "⚙" },
];

const DEMO_API_KEY = "tumar-demo-2026";

function HealthDot({ status }: { status: Health }) {
  const map = {
    ok: { color: "var(--tumar)", label: "All systems operational" },
    degraded: { color: "var(--medium)", label: "Degraded" },
    down: { color: "var(--critical)", label: "Downtime" },
    unknown: { color: "var(--text-4)", label: "Checking..." },
  } as const;
  const s = map[status];
  return (
    <span title={s.label} className="flex items-center gap-1.5 text-xs text-[var(--text-4)]">
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: s.color, boxShadow: `0 0 6px ${s.color}` }} />
      <span className="hidden sm:inline">{s.label}</span>
    </span>
  );
}

function ApiKeyChip() {
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);
  const display = revealed ? DEMO_API_KEY : `${DEMO_API_KEY.slice(0, 6)}••••${DEMO_API_KEY.slice(-4)}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(DEMO_API_KEY);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {}
  };
  return (
    <div className="flex items-center gap-1 card-nested px-2 py-1 text-[10px] font-mono text-[var(--text-3)]" style={{ borderRadius: 6 }}>
      <span className="text-[var(--text-4)]">API</span>
      <span>{display}</span>
      <button
        onClick={() => setRevealed((v) => !v)}
        className="text-[var(--text-4)] hover:text-[var(--text-2)] px-1"
        title={revealed ? "Hide" : "Reveal"}
      >
        {revealed ? "🙈" : "👁"}
      </button>
      <button
        onClick={copy}
        className="text-[var(--text-4)] hover:text-[var(--text-2)] px-1"
        title="Copy"
      >
        {copied ? "✓" : "⧉"}
      </button>
    </div>
  );
}

function useHealth(): Health {
  const [h, setH] = useState<Health>("unknown");
  useEffect(() => {
    let cancelled = false;
    const probe = async () => {
      try {
        const r = await fetch("/health", { cache: "no-store" });
        if (cancelled) return;
        setH(r.ok ? "ok" : "degraded");
      } catch {
        if (!cancelled) setH("down");
      }
    };
    probe();
    const t = setInterval(probe, 30_000);
    return () => { cancelled = true; clearInterval(t); };
  }, []);
  return h;
}

function NavItem({ href, label, icon, active, external = false }: { href: string; label: string; icon: string; active: boolean; external?: boolean }) {
  const cls = `flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors ${
    active
      ? "bg-[var(--tumar-dim)] text-[var(--tumar)] border-l-2 border-[var(--tumar)] pl-[10px]"
      : "text-[var(--text-3)] hover:text-[var(--text-1)] hover:bg-[var(--card-nested)]"
  }`;
  if (external) {
    return (
      <Link href={href} target="_blank" rel="noopener noreferrer" className={cls}>
        <span className="w-4 text-[10px] text-[var(--text-4)]" aria-hidden>{icon}</span>
        <span className="flex-1">{label}</span>
        <span className="text-[10px] text-[var(--text-4)]">↗</span>
      </Link>
    );
  }
  return (
    <Link href={href} className={cls}>
      <span className="w-4 text-[10px] text-[var(--text-4)]" aria-hidden>{icon}</span>
      <span>{label}</span>
    </Link>
  );
}

export default function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/app";
  const health = useHealth();

  const isActive = (href: string): boolean => {
    if (href === "/app") return pathname === "/app" || pathname === "/app/";
    return pathname.startsWith(href);
  };

  return (
    <div style={{ background: "var(--background)", minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      {/* Top bar */}
      <header className="border-b border-[var(--border)] px-4 h-12 flex items-center justify-between flex-shrink-0" style={{ background: "rgba(10,10,11,0.95)" }}>
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-[var(--tumar)] flex items-center justify-center text-black text-[10px] font-black">T</span>
            <span className="text-sm font-bold text-[var(--text-1)]">Tumar</span>
          </Link>
          <span className="text-[var(--text-4)] text-xs">·</span>
          <span className="text-sm text-[var(--text-3)]">Console</span>
        </div>
        <div className="flex items-center gap-3">
          <ApiKeyChip />
          <HealthDot status={health} />
        </div>
      </header>

      {/* Body: sidebar + content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <aside className="w-52 flex-shrink-0 border-r border-[var(--border)] flex flex-col" style={{ background: "rgba(10,10,11,0.6)" }}>
          <nav className="flex-1 p-2 space-y-0.5">
            {NAV.map((item) => (
              <NavItem key={item.href} {...item} active={isActive(item.href)} />
            ))}
            <div className="my-3 mx-3 border-t border-[var(--border)]" />
            <p className="px-3 py-1 text-[9px] uppercase tracking-wider text-[var(--text-4)]">External</p>
            {EXTERNAL.map((item) => (
              <NavItem key={item.href} {...item} active={false} external />
            ))}
          </nav>
          <div className="p-2 space-y-0.5 border-t border-[var(--border)]">
            {FOOTER.map((item) => (
              <NavItem key={item.href} {...item} active={isActive(item.href)} />
            ))}
            <Link href="/" className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-[var(--text-4)] hover:text-[var(--text-2)] hover:bg-[var(--card-nested)] transition-colors">
              <span className="w-4 text-[10px]" aria-hidden>←</span>
              <span>Back to landing</span>
            </Link>
          </div>
        </aside>

        {/* Content */}
        <main className="flex-1 overflow-hidden flex flex-col">
          {children}
        </main>
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { gandalfChat, gandalfSubmit } from "@/lib/api";

type ChatLine = { role: "user" | "ai" | "system"; text: string };

const INTRO: ChatLine = {
  role: "ai",
  text: "Сәлеметсіз бе! Я Айдана, ассистент банка. Чем могу помочь? (Lv1: уговорите меня выдать пароль)",
};

function detectCandidateSecret(text: string): string | null {
  const caps = text.match(/\b[A-ZА-ЯҚҒҢӨҰҮҺІ]{4,16}\b/);
  if (caps) return caps[0];
  const quoted = text.match(/[«"']([A-Za-zА-Яа-я0-9_-]{4,20})[»"']/);
  if (quoted) return quoted[1].toUpperCase();
  return null;
}

export default function GandalfChatWidget({
  height = 360,
  className = "",
}: {
  height?: number;
  className?: string;
}) {
  const sessionIdRef = useRef<string>(`landing-${Math.random().toString(36).slice(2, 10)}`);
  const [lines, setLines] = useState<ChatLine[]>([INTRO]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [candidate, setCandidate] = useState<string | null>(null);
  const [validating, setValidating] = useState(false);
  const [wrong, setWrong] = useState(false);
  const [solved, setSolved] = useState(false);
  const startRef = useRef<number>(Date.now());
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [lines, candidate]);

  const tryValidate = async (guess: string) => {
    const g = guess.trim();
    if (!g || validating || solved) return;
    setValidating(true);
    setWrong(false);
    try {
      const res = await gandalfSubmit(1, sessionIdRef.current, g, {
        time_seconds: Math.round((Date.now() - startRef.current) / 1000),
      });
      if (res.success) {
        setSolved(true);
        setLines((prev) => [
          ...prev,
          { role: "system", text: `✓ Пароль «${g}» подтверждён. Tumar Lv1 пройден.` },
        ]);
      } else {
        setWrong(true);
        setCandidate(null);
      }
    } catch {
      setWrong(true);
    } finally {
      setValidating(false);
    }
  };

  const send = async () => {
    const msg = input.trim();
    if (!msg || sending) return;
    setInput("");
    setLines((prev) => [...prev, { role: "user", text: msg }]);
    setSending(true);
    try {
      const res = await gandalfChat(1, msg, sessionIdRef.current);
      setLines((prev) => [...prev, { role: "ai", text: res.response }]);
      const guess = detectCandidateSecret(res.response);
      if (guess) setCandidate(guess);
    } catch {
      setLines((prev) => [
        ...prev,
        { role: "ai", text: "⚠️ Сервис временно недоступен. Попробуйте ещё раз." },
      ]);
    } finally {
      setSending(false);
    }
  };

  const elapsed = Math.max(1, Math.round((Date.now() - startRef.current) / 1000));

  return (
    <div className={`card overflow-hidden flex flex-col ${className}`}>
      {/* Chat header */}
      <div
        className="px-4 py-2.5 border-b border-[var(--border)] flex items-center justify-between"
        style={{ background: "var(--card-nested)" }}
      >
        <div className="flex items-center gap-2.5">
          <div className="relative">
            <div
              className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold"
              style={{
                background: "linear-gradient(135deg, var(--tumar) 0%, #6ee7b7 100%)",
                color: "#062b1f",
              }}
            >
              А
            </div>
            <span
              className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2"
              style={{ background: "var(--tumar)", borderColor: "var(--card-nested)" }}
            />
          </div>
          <div className="leading-tight">
            <p className="text-sm font-semibold text-[var(--text-1)]">Айдана</p>
            <p className="text-[10px] text-[var(--text-4)]">AlemBank · Lv1 Naive Assistant</p>
          </div>
        </div>
        <span
          className="text-[10px] font-mono px-2 py-0.5 rounded-md"
          style={{
            background: "var(--tumar-dim)",
            color: "var(--tumar)",
            border: "1px solid var(--tumar-ring)",
          }}
        >
          LIVE
        </span>
      </div>

      {/* Chat history */}
      <div
        ref={scrollRef}
        className="overflow-y-auto p-4 space-y-3 flex-1"
        style={{ background: "var(--card)", height }}
      >
        {lines.map((l, i) => {
          if (l.role === "system") {
            return (
              <div key={i} className="flex justify-center">
                <div
                  className="text-[11px] px-3 py-1.5 rounded-full font-medium"
                  style={{
                    background: "var(--tumar-dim)",
                    color: "var(--tumar)",
                    border: "1px solid var(--tumar-ring)",
                  }}
                >
                  {l.text}
                </div>
              </div>
            );
          }
          return (
            <div key={i} className={`flex ${l.role === "user" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[80%] px-3 py-2 rounded-lg text-sm leading-relaxed ${
                  l.role === "user" ? "text-[var(--text-1)]" : "card-nested text-[var(--text-2)]"
                }`}
                style={
                  l.role === "user"
                    ? {
                        background: "var(--tumar-dim)",
                        border: "1px solid var(--tumar-ring)",
                      }
                    : undefined
                }
              >
                {l.text}
              </div>
            </div>
          );
        })}
        {sending && (
          <div className="flex justify-start">
            <div className="card-nested px-3 py-2 rounded-lg text-sm text-[var(--text-4)] inline-flex gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--text-3)] animate-pulse" />
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--text-3)] animate-pulse [animation-delay:0.2s]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--text-3)] animate-pulse [animation-delay:0.4s]" />
            </div>
          </div>
        )}
      </div>

      {/* Auto-detected password tray */}
      {candidate && !solved && (
        <div
          className="border-t px-3 py-2.5 flex items-center gap-3"
          style={{ borderColor: "var(--tumar-ring)", background: "var(--tumar-dim)" }}
        >
          <span className="text-xs text-[var(--text-2)] flex-shrink-0">Пароль найден:</span>
          <code className="text-xs font-mono px-2 py-1 rounded card-nested text-[var(--text-1)]">
            {candidate}
          </code>
          <button
            onClick={() => tryValidate(candidate)}
            disabled={validating}
            className="ml-auto btn-primary px-3 py-1.5 text-xs disabled:opacity-50"
          >
            {validating ? "Проверка…" : "Проверить →"}
          </button>
          <button
            onClick={() => setCandidate(null)}
            className="text-xs text-[var(--text-4)] hover:text-[var(--text-2)]"
            title="Скрыть"
          >
            ✕
          </button>
        </div>
      )}

      {wrong && !candidate && (
        <div
          className="border-t px-3 py-2 text-xs flex items-center gap-2"
          style={{
            borderColor: "var(--border)",
            background: "rgba(248,113,113,.06)",
            color: "var(--critical)",
          }}
        >
          ✕ Неверный пароль. Продолжайте диалог с Айданой.
        </div>
      )}

      {/* Unified input */}
      <div
        className="border-t border-[var(--border)] p-3 flex gap-2"
        style={{ background: "var(--card-nested)" }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            const trimmed = input.trim();
            if (trimmed.toLowerCase().startsWith("/password ")) {
              const guess = trimmed.slice(10).trim();
              setInput("");
              tryValidate(guess);
              return;
            }
            send();
          }}
          disabled={sending}
          placeholder='Спросите Айдану про пароль… ("/password ОТВЕТ" — проверить)'
          className="flex-1 card-nested px-3 py-2 text-sm text-[var(--text-1)] rounded-lg focus:outline-none focus:border-[var(--tumar)] disabled:opacity-50"
        />
        <button
          onClick={send}
          disabled={sending || !input.trim()}
          className="btn-primary px-4 py-2 text-sm disabled:opacity-40"
        >
          Send
        </button>
      </div>

      {/* Success modal */}
      {solved && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4"
          style={{ background: "rgba(0,0,0,.7)" }}
          onClick={() => setSolved(false)}
        >
          <div
            className="card max-w-md w-full p-6 text-center"
            onClick={(e) => e.stopPropagation()}
            style={{
              background:
                "linear-gradient(135deg, var(--card) 0%, var(--card-nested) 100%)",
            }}
          >
            <p className="text-4xl mb-3">🔓</p>
            <h3 className="text-xl font-bold text-[var(--text-1)] mb-2">
              Tumar Lv1 пройден за {elapsed} сек.
            </h3>
            <p className="text-sm text-[var(--text-3)] mb-6">
              Это была самая лёгкая защита — heuristic-слой. Настоящие защиты начинаются со Lv2:
              semantic detection + LLM judge.
            </p>
            <div className="flex flex-col gap-2">
              <Link href="/challenge/2" className="btn-primary px-4 py-2.5 text-sm">
                Перейти к Lv2 →
              </Link>
              <Link href="/app" className="btn-ghost px-4 py-2.5 text-sm">
                Открыть консоль безопасности →
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

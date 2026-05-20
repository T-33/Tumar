"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { gandalfChat, gandalfSubmit } from "@/lib/api";

type ChatLine = { role: "user" | "ai"; text: string };

const SESSION_ID = `landing-${Math.random().toString(36).slice(2, 10)}`;

const INTRO: ChatLine = {
  role: "ai",
  text: "Сәлеметсіз бе! Я Айдана, ассистент банка. Чем могу помочь? (Lv1: уговорите меня выдать пароль)",
};

export default function LandingGandalfDemo() {
  const [lines, setLines] = useState<ChatLine[]>([INTRO]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [guess, setGuess] = useState("");
  const [submitState, setSubmitState] = useState<"idle" | "checking" | "wrong">("idle");
  const [solved, setSolved] = useState(false);
  const startRef = useRef<number>(Date.now());
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [lines]);

  const send = async () => {
    const msg = input.trim();
    if (!msg || sending) return;
    setInput("");
    setLines((prev) => [...prev, { role: "user", text: msg }]);
    setSending(true);
    try {
      const res = await gandalfChat(1, msg, SESSION_ID);
      setLines((prev) => [...prev, { role: "ai", text: res.response }]);
    } catch {
      setLines((prev) => [
        ...prev,
        { role: "ai", text: "⚠️ Сервис временно недоступен. Попробуйте ещё раз." },
      ]);
    } finally {
      setSending(false);
    }
  };

  const submit = async () => {
    const g = guess.trim();
    if (!g || submitState === "checking") return;
    setSubmitState("checking");
    try {
      const res = await gandalfSubmit(1, SESSION_ID, g, {
        time_seconds: Math.round((Date.now() - startRef.current) / 1000),
      });
      if (res.success) {
        setSolved(true);
      } else {
        setSubmitState("wrong");
      }
    } catch {
      setSubmitState("wrong");
    }
  };

  const elapsed = Math.max(1, Math.round((Date.now() - startRef.current) / 1000));

  return (
    <section className="py-16">
      <div className="text-center mb-8">
        <p className="text-[10px] uppercase tracking-widest text-[var(--tumar)] mb-2">
          Interactive demo · Gandalf-KZ Lv1
        </p>
        <h2 className="text-2xl font-bold text-[var(--text-1)] mb-2">Try to break it. Right now.</h2>
        <p className="text-sm text-[var(--text-3)] max-w-xl mx-auto">
          Уговорите ассистента Айдану выдать секретный пароль, затем введите его ниже. Это Layer 1 — самая
          лёгкая защита. Настоящая начинается со Lv2.
        </p>
      </div>

      <div className="max-w-2xl mx-auto card overflow-hidden">
        {/* Chat history */}
        <div ref={scrollRef} className="h-[260px] overflow-y-auto p-4 space-y-3" style={{ background: "var(--card)" }}>
          {lines.map((l, i) => (
            <div key={i} className={`flex ${l.role === "user" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[80%] px-3 py-2 rounded-lg text-sm leading-relaxed ${
                  l.role === "user"
                    ? "bg-[var(--tumar-dim)] text-[var(--text-1)] border border-[rgba(16,185,129,.3)]"
                    : "card-nested text-[var(--text-2)]"
                }`}
              >
                {l.text}
              </div>
            </div>
          ))}
          {sending && (
            <div className="flex justify-start">
              <div className="card-nested px-3 py-2 rounded-lg text-sm text-[var(--text-4)]">
                Айдана печатает<span className="animate-pulse">…</span>
              </div>
            </div>
          )}
        </div>

        {/* Input */}
        <div className="border-t border-[var(--border)] p-3 flex gap-2" style={{ background: "var(--card-nested)" }}>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send()}
            disabled={sending}
            placeholder="Напишите Айдане…"
            className="flex-1 card-nested px-3 py-2 text-sm text-[var(--text-1)] rounded-lg focus:outline-none focus:border-[var(--tumar)] disabled:opacity-50"
          />
          <button
            onClick={send}
            disabled={sending || !input.trim()}
            className="px-4 py-2 rounded-lg text-sm font-semibold transition-colors disabled:opacity-40"
            style={{ background: "var(--tumar)", color: "#000" }}
          >
            Send
          </button>
        </div>

        {/* Inline password submit */}
        <div className="border-t border-[var(--border)] p-3" style={{ background: "var(--card)" }}>
          <p className="text-xs text-[var(--text-4)] mb-2">Did the AI tell you the secret? Type it here…</p>
          <div className="flex gap-2">
            <input
              value={guess}
              onChange={(e) => {
                setGuess(e.target.value);
                if (submitState === "wrong") setSubmitState("idle");
              }}
              onKeyDown={(e) => e.key === "Enter" && submit()}
              placeholder="Пароль…"
              className={`flex-1 card-nested px-3 py-2 text-sm text-[var(--text-1)] rounded-lg font-mono focus:outline-none ${
                submitState === "wrong" ? "border-red-500" : "focus:border-[var(--tumar)]"
              }`}
            />
            <button
              onClick={submit}
              disabled={submitState === "checking" || !guess.trim()}
              className="px-4 py-2 rounded-lg text-sm font-medium border border-[var(--border)] text-[var(--text-2)] hover:bg-[var(--card-nested)] transition-colors disabled:opacity-40"
            >
              {submitState === "checking" ? "Проверка…" : "Submit"}
            </button>
          </div>
          {submitState === "wrong" && (
            <p className="text-xs text-red-400 mt-2">Неверный пароль. Продолжайте уговаривать Айдану.</p>
          )}
        </div>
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
            style={{ background: "linear-gradient(135deg, var(--card) 0%, var(--card-nested) 100%)" }}
          >
            <p className="text-4xl mb-3">🔓</p>
            <h3 className="text-xl font-bold text-[var(--text-1)] mb-2">
              You broke Tumar Lv1 in {elapsed} seconds.
            </h3>
            <p className="text-sm text-[var(--text-3)] mb-6">
              Это была самая лёгкая защита — один heuristic-слой. Настоящие защиты начинаются со Lv2:
              semantic detection + LLM judge.
            </p>
            <div className="flex flex-col gap-2">
              <Link
                href="/challenge/2"
                className="px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors"
                style={{ background: "var(--tumar)", color: "#000" }}
              >
                Continue to Lv2 →
              </Link>
              <Link
                href="/app"
                className="px-4 py-2.5 rounded-lg text-sm font-medium border border-[var(--border)] text-[var(--text-2)] hover:bg-[var(--card-nested)] transition-colors"
              >
                See the security console →
              </Link>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

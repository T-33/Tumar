"use client";

const LAYERS = [
  {
    n: 1,
    name: "Heuristic",
    ms: "≤10 ms",
    desc: "Regex (en/ru/kk), zero-width Unicode, hidden CSS, base64 markers",
    accent: "var(--tumar)",
  },
  {
    n: 2,
    name: "Semantic",
    ms: "≤80 ms",
    desc: "AlemPlus Embedder + cosine similarity на 100 паттернах",
    accent: "#60a5fa",
  },
  {
    n: 3,
    name: "LLM Judge",
    ms: "≤300 ms",
    desc: "AlemLLM few-shot классификатор для серой зоны",
    accent: "#a78bfa",
  },
  {
    n: 4,
    name: "Output Guard",
    ms: "≤20 ms",
    desc: "PII-редакция: ИИН, БИН, карты, IBAN, телефоны",
    accent: "#fbbf24",
  },
];

export default function LayerFlow() {
  return (
    <section className="py-16">
      <div className="text-center mb-10">
        <p className="text-[10px] uppercase tracking-widest text-[var(--tumar)] mb-2">
          Как это работает
        </p>
        <h2 className="text-2xl md:text-3xl font-bold text-[var(--text-1)] mb-3">
          От Gandalf-KZ → к четырём слоям защиты
        </h2>
        <p className="text-sm text-[var(--text-3)] max-w-2xl mx-auto">
          Каждая попытка в игре превращается в тренировочный сэмпл. Этот датасет напрямую
          питает все четыре слоя файрвола Tumar.
        </p>
      </div>

      {/* Dataset → layers schema */}
      <div className="card p-6 mb-8">
        {/* Dataset source */}
        <div className="flex justify-center mb-6">
          <div
            className="card-nested px-4 py-2.5 flex items-center gap-3"
            style={{
              borderColor: "var(--tumar-ring)",
              background: "var(--tumar-dim)",
            }}
          >
            <span className="text-lg">🎯</span>
            <div className="leading-tight">
              <p className="text-[10px] uppercase tracking-widest text-[var(--tumar)] font-semibold">
                Gandalf-KZ dataset
              </p>
              <p className="text-xs text-[var(--text-2)]">
                Kazakh-language adversarial attacks
              </p>
            </div>
          </div>
        </div>

        {/* Branching arrows (SVG) */}
        <div className="relative h-10 mb-2">
          <svg
            viewBox="0 0 800 40"
            preserveAspectRatio="none"
            className="w-full h-full"
            aria-hidden
          >
            <defs>
              <linearGradient id="lf-grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--tumar)" stopOpacity="0.6" />
                <stop offset="100%" stopColor="var(--tumar)" stopOpacity="0.05" />
              </linearGradient>
            </defs>
            {[100, 300, 500, 700].map((x) => (
              <path
                key={x}
                d={`M 400 0 C 400 20, ${x} 20, ${x} 40`}
                stroke="url(#lf-grad)"
                strokeWidth="1.2"
                fill="none"
              />
            ))}
          </svg>
        </div>

        {/* Layer cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {LAYERS.map((l) => (
            <div
              key={l.n}
              className="card-nested p-3.5 border-t-2 transition-all hover:bg-[var(--card-hover)]"
              style={{ borderTopColor: l.accent }}
            >
              <div className="flex items-center justify-between mb-2">
                <span
                  className="text-[10px] font-bold uppercase tracking-wider"
                  style={{ color: l.accent }}
                >
                  Layer {l.n}
                </span>
                <span className="text-[10px] font-mono text-[var(--text-4)]">{l.ms}</span>
              </div>
              <h4 className="text-sm font-semibold text-[var(--text-1)] mb-1.5">
                {l.name}
              </h4>
              <p className="text-[11px] text-[var(--text-3)] leading-relaxed">{l.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Request flow strip */}
      <div className="card p-4">
        <p className="text-[10px] uppercase tracking-widest text-[var(--text-4)] mb-3 text-center font-medium">
          Путь одного запроса
        </p>
        <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
          <FlowNode label="Запрос пользователя" mono="POST /v1/chat" />
          <FlowArrow />
          {LAYERS.map((l, idx) => (
            <span key={l.n} className="flex items-center gap-2">
              <FlowChip n={l.n} label={l.name} accent={l.accent} />
              {idx < LAYERS.length - 1 && <FlowArrow />}
            </span>
          ))}
          <FlowArrow />
          <FlowNode label="Безопасный ответ" mono="200 OK" success />
        </div>
      </div>
    </section>
  );
}

function FlowNode({
  label,
  mono,
  success = false,
}: {
  label: string;
  mono: string;
  success?: boolean;
}) {
  return (
    <div className="flex flex-col items-center gap-0.5">
      <span
        className="text-[10px] font-mono px-2 py-1 rounded border"
        style={{
          background: success ? "var(--tumar-dim)" : "var(--card-nested)",
          borderColor: success ? "var(--tumar-ring)" : "var(--border)",
          color: success ? "var(--tumar)" : "var(--text-2)",
        }}
      >
        {mono}
      </span>
      <span className="text-[9px] text-[var(--text-4)] uppercase tracking-wider">{label}</span>
    </div>
  );
}

function FlowChip({ n, label, accent }: { n: number; label: string; accent: string }) {
  return (
    <span
      className="text-[10px] font-semibold px-2 py-1 rounded border whitespace-nowrap"
      style={{ borderColor: accent, color: accent, background: "rgba(255,255,255,0.02)" }}
    >
      L{n} {label}
    </span>
  );
}

function FlowArrow() {
  return (
    <span className="text-[var(--text-4)] text-xs select-none" aria-hidden>
      →
    </span>
  );
}

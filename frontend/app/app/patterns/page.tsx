export default function PatternsPage() {
  return (
    <div className="flex-1 overflow-y-auto">
      <div className="px-6 py-5 max-w-6xl">
        <div className="mb-5">
          <p className="text-[10px] uppercase tracking-wider text-[var(--text-4)] mb-1">Patterns</p>
          <h1 className="text-2xl font-bold text-[var(--text-1)]">Pattern library</h1>
          <p className="text-sm text-[var(--text-3)] mt-1">
            Все размеченные attack-паттерны, использующиеся в Layer 2 семантической детекции.
          </p>
        </div>
        <div className="card p-8 text-center">
          <p className="text-3xl mb-2">❖</p>
          <p className="text-sm text-[var(--text-2)] mb-1">Pattern viewer coming next</p>
          <p className="text-xs text-[var(--text-4)]">
            Здесь будет 100 паттернов с поиском, фильтром по языку и match-аналитикой.
          </p>
        </div>
      </div>
    </div>
  );
}

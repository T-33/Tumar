export default function SettingsPage() {
  return (
    <div className="flex-1 overflow-y-auto">
      <div className="px-6 py-5 max-w-6xl">
        <div className="mb-5">
          <p className="text-[10px] uppercase tracking-wider text-[var(--text-4)] mb-1">Settings</p>
          <h1 className="text-2xl font-bold text-[var(--text-1)]">Project settings</h1>
          <p className="text-sm text-[var(--text-3)] mt-1">
            API keys, integration snippets, pipeline configuration.
          </p>
        </div>
        <div className="card p-8 text-center">
          <p className="text-3xl mb-2">⚙</p>
          <p className="text-sm text-[var(--text-2)] mb-1">Settings panel coming next</p>
          <p className="text-xs text-[var(--text-4)]">
            Здесь будут API keys, copy-сниппеты для Python/Node/curl, и пресеты политик.
          </p>
        </div>
      </div>
    </div>
  );
}

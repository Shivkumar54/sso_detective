const STORAGE_KEY = 'sso-detective-history';

export function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

export function saveRunToHistory(run) {
  const existing = loadHistory();
  const entry = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    entityId: run.entityId,
    acsUrl: run.acsUrl,
    overallStatus: run.overallStatus,
    headlineReason: run.headlineReason,
    full: run,
  };
  const updated = [entry, ...existing].slice(0, 30);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  return updated;
}

export function clearHistory() {
  localStorage.removeItem(STORAGE_KEY);
}

export default function HistoryPanel({ history, onSelect, onClear }) {
  if (history.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-center px-10 py-20">
        <div className="text-[14px] mb-1.5" style={{ color: 'var(--film)' }}>
          No prior runs yet
        </div>
        <p className="text-[12.5px] max-w-xs leading-relaxed" style={{ color: 'var(--film-dim)' }}>
          Every diagnosis you run is kept here, in your browser, so you can revisit it later.
        </p>
      </div>
    );
  }

  return (
    <div className="px-5 py-5">
      <div className="flex items-center justify-between mb-4">
        <span
          className="text-[10.5px] font-semibold tracking-[0.14em] uppercase"
          style={{ fontFamily: 'var(--font-mono)', color: 'var(--film-dim)' }}
        >
          {history.length} past run{history.length === 1 ? '' : 's'} — stored locally
        </span>
        <button
          onClick={onClear}
          className="text-[11px] hover:opacity-80 transition-opacity"
          style={{ color: 'var(--fail)' }}
        >
          Clear all
        </button>
      </div>

      <div className="rounded-lg overflow-hidden" style={{ border: '1px solid var(--line)' }}>
        {history.map((entry) => {
          const pass = entry.overallStatus === 'pass';
          return (
            <button
              key={entry.id}
              onClick={() => onSelect(entry.full)}
              className="w-full text-left px-5 py-3 border-b last:border-b-0 hover:bg-white/[0.02] transition-colors flex items-center gap-3"
              style={{ borderColor: 'var(--line-soft)', background: 'var(--panel)' }}
            >
              <span
                className="shrink-0 w-2 h-2 rounded-full"
                style={{ background: pass ? 'var(--pass)' : 'var(--fail)' }}
              />
              <div className="flex-1 min-w-0">
                <div className="text-[12.5px] truncate" style={{ color: 'var(--film)' }}>
                  {entry.entityId}
                </div>
                <div className="text-[11px] truncate" style={{ color: 'var(--film-dim)' }}>
                  {entry.headlineReason}
                </div>
              </div>
              <span className="text-[10.5px] shrink-0" style={{ color: 'var(--film-dim)', fontFamily: 'var(--font-mono)' }}>
                {new Date(entry.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

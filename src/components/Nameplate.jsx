export default function Nameplate({ tab, onTabChange }) {
  return (
    <header className="border-b" style={{ borderColor: 'var(--line)' }}>
      <div className="max-w-[1400px] mx-auto px-6 py-4 flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
            <rect width="32" height="32" rx="6" fill="var(--panel-2)" stroke="var(--line)" />
            <circle cx="14" cy="14" r="6.5" fill="none" stroke="var(--warn)" strokeWidth="2.25" />
            <line x1="18.6" y1="18.6" x2="25" y2="25" stroke="var(--warn)" strokeWidth="2.25" strokeLinecap="round" />
          </svg>
          <div>
            <div
              className="font-semibold tracking-[0.18em] text-[13px] uppercase"
              style={{ fontFamily: 'var(--font-mono)', color: 'var(--film)' }}
            >
              SSO&nbsp;Detective
            </div>
            <div className="text-[11px]" style={{ color: 'var(--film-dim)' }}>
              SAML response diagnostics
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg" style={{ background: 'var(--panel-2)', border: '1px solid var(--line)' }}>
          {[
            { id: 'diagnose', label: 'Diagnose' },
            { id: 'history', label: 'History' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => onTabChange(t.id)}
              className="px-3 py-1.5 rounded-md text-[12px] font-medium transition-colors"
              style={{
                background: tab === t.id ? 'var(--warn)' : 'transparent',
                color: tab === t.id ? 'var(--ink)' : 'var(--film-dim)',
                fontFamily: 'var(--font-mono)',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-[11px]" style={{ fontFamily: 'var(--font-mono)', color: 'var(--film-dim)' }}>
          <span className="inline-block w-1.5 h-1.5 rounded-full" style={{ background: 'var(--pass)' }} />
          RUNS ENTIRELY IN YOUR BROWSER
        </div>
      </div>
    </header>
  );
}

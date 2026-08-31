import VerdictStamp from './VerdictStamp';
import CheckRow from './CheckRow';
import FilmStrip from './FilmStrip';
import EmptyState from './EmptyState';

export default function ResultsPanel({ result, isRunning, error }) {
  if (error) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-center px-10 py-20">
        <div
          className="text-[13px] mb-1.5 px-3 py-1 rounded"
          style={{ color: 'var(--fail)', background: 'var(--fail-dim)', border: '1px solid var(--fail)' }}
        >
          Could not process input
        </div>
        <p className="text-[12.5px] max-w-sm leading-relaxed mt-3" style={{ color: 'var(--film-dim)' }}>
          {error}
        </p>
      </div>
    );
  }

  if (isRunning) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-center px-10 py-20">
        <div className="text-[13px]" style={{ color: 'var(--film-dim)', fontFamily: 'var(--font-mono)' }}>
          Running diagnosis…
        </div>
      </div>
    );
  }

  if (!result) return <EmptyState />;

  const claimEntries = Object.entries(result.claims || {});

  return (
    <div className="px-5 py-5">
      <VerdictStamp overallStatus={result.overallStatus} headlineReason={result.headlineReason} />

      <div
        className="rounded-lg overflow-hidden mb-5"
        style={{ border: '1px solid var(--line)', background: 'var(--panel)' }}
      >
        <div
          className="px-5 py-2.5 text-[10.5px] font-semibold tracking-[0.14em] uppercase"
          style={{ fontFamily: 'var(--font-mono)', color: 'var(--film-dim)', borderBottom: '1px solid var(--line-soft)' }}
        >
          Chain of checks
        </div>
        {result.checks.map((c) => (
          <CheckRow key={c.check} result={c} />
        ))}
      </div>

      {claimEntries.length > 0 && (
        <div
          className="rounded-lg overflow-hidden mb-5 px-5 py-4"
          style={{ border: '1px solid var(--line)', background: 'var(--panel)' }}
        >
          <div
            className="text-[10.5px] font-semibold tracking-[0.14em] uppercase mb-3"
            style={{ fontFamily: 'var(--font-mono)', color: 'var(--film-dim)' }}
          >
            Claims in this assertion
          </div>
          <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[12.5px]">
            {result.nameId && (
              <>
                <span style={{ color: 'var(--film-dim)' }}>NameID</span>
                <span style={{ color: 'var(--film)', fontFamily: 'var(--font-mono)' }}>{result.nameId}</span>
              </>
            )}
            {claimEntries.map(([key, value]) => (
              <span key={key} className="contents">
                <span style={{ color: 'var(--film-dim)' }}>{key}</span>
                <span style={{ color: 'var(--film)', fontFamily: 'var(--font-mono)' }}>
                  {Array.isArray(value) ? value.join(', ') : value}
                </span>
              </span>
            ))}
          </div>
        </div>
      )}

      <FilmStrip decodedXml={result.decodedXml} checks={result.checks} />
    </div>
  );
}

export default function VerdictStamp({ overallStatus, headlineReason }) {
  const pass = overallStatus === 'pass';
  return (
    <div
      className="flex items-center gap-4 px-5 py-4 rounded-lg mb-5"
      style={{
        background: pass ? 'var(--pass-dim)' : 'var(--fail-dim)',
        border: `1px solid ${pass ? 'var(--pass)' : 'var(--fail)'}`,
      }}
    >
      <div
        className="shrink-0 rounded-full px-3 py-2 text-center leading-tight"
        style={{
          border: `2px solid ${pass ? 'var(--pass)' : 'var(--fail)'}`,
          color: pass ? 'var(--pass)' : 'var(--fail)',
          transform: 'rotate(-4deg)',
          fontFamily: 'var(--font-mono)',
        }}
      >
        <div className="text-[13px] font-bold tracking-wide">{pass ? 'CLEARED' : 'FLAGGED'}</div>
      </div>

      <div>
        <div
          className="text-[10.5px] font-semibold tracking-[0.14em] uppercase mb-0.5"
          style={{ fontFamily: 'var(--font-mono)', color: pass ? 'var(--pass)' : 'var(--fail)' }}
        >
          {pass ? 'This response is valid' : 'Most likely reason for failure'}
        </div>
        <div className="text-[13.5px] leading-snug" style={{ color: 'var(--film)' }}>
          {headlineReason}
        </div>
      </div>
    </div>
  );
}

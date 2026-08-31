import { useState } from 'react';

const LABELS = {
  signature: 'Signature',
  timing: 'Timing window',
  audience: 'Audience match',
  recipient: 'Recipient match',
  xsw: 'XSW tamper check',
};

export default function CheckRow({ result }) {
  const [open, setOpen] = useState(result.status === 'fail');
  const pass = result.status === 'pass';

  return (
    <div className="border-b last:border-b-0" style={{ borderColor: 'var(--line-soft)' }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-3 px-5 py-3 text-left hover:bg-white/[0.02] transition-colors"
      >
        <span
          className="shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold"
          style={{
            background: pass ? 'var(--pass-dim)' : 'var(--fail-dim)',
            color: pass ? 'var(--pass)' : 'var(--fail)',
            border: `1px solid ${pass ? 'var(--pass)' : 'var(--fail)'}`,
          }}
        >
          {pass ? '✓' : '✕'}
        </span>

        <span className="flex-1 text-[13px]" style={{ color: 'var(--film)' }}>
          {LABELS[result.check] || result.check}
        </span>

        <span
          className="text-[10.5px] font-semibold tracking-[0.1em] uppercase"
          style={{
            fontFamily: 'var(--font-mono)',
            color: pass ? 'var(--pass)' : 'var(--fail)',
          }}
        >
          {pass ? 'clear' : 'flagged'}
        </span>

        <span
          className="text-[11px] transition-transform"
          style={{ color: 'var(--film-dim)', transform: open ? 'rotate(180deg)' : 'none' }}
        >
          ▾
        </span>
      </button>

      {open && result.reason && (
        <div className="px-5 pb-3 pl-[44px]">
          <p className="text-[12.5px] leading-relaxed" style={{ color: 'var(--film-dim)' }}>
            {result.reason}
          </p>
        </div>
      )}
    </div>
  );
}

export default function EmptyState() {
  return (
    <div className="h-full flex flex-col items-center justify-center text-center px-10 py-20">
      <svg width="52" height="52" viewBox="0 0 32 32" aria-hidden="true" className="mb-5 opacity-70">
        <circle cx="14" cy="14" r="9" fill="none" stroke="var(--line)" strokeWidth="2" />
        <line x1="20.5" y1="20.5" x2="27" y2="27" stroke="var(--line)" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <div className="text-[14px] mb-1.5" style={{ color: 'var(--film)' }}>
        No specimen under inspection yet
      </div>
      <p className="text-[12.5px] max-w-xs leading-relaxed" style={{ color: 'var(--film-dim)' }}>
        Paste a SAML response on the left, or load a sample, then run the diagnosis to see the full readout here.
      </p>
    </div>
  );
}

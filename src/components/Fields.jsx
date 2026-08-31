export function Field({ label, hint, children }) {
  return (
    <label className="block mb-4">
      <div className="flex items-baseline justify-between mb-1.5">
        <span
          className="text-[10.5px] font-semibold tracking-[0.12em] uppercase"
          style={{ fontFamily: 'var(--font-mono)', color: 'var(--film-dim)' }}
        >
          {label}
        </span>
        {hint && (
          <span className="text-[10.5px]" style={{ color: 'var(--film-dim)', opacity: 0.6 }}>
            {hint}
          </span>
        )}
      </div>
      {children}
    </label>
  );
}

const inputBase =
  'w-full rounded-md px-3 py-2 text-[13px] outline-none transition-colors placeholder:opacity-40';

export function TextInput(props) {
  return (
    <input
      {...props}
      className={inputBase}
      style={{
        background: 'var(--panel-2)',
        border: '1px solid var(--line)',
        color: 'var(--film)',
      }}
    />
  );
}

export function TextArea(props) {
  return (
    <textarea
      {...props}
      className={inputBase + ' resize-none leading-relaxed'}
      style={{
        background: 'var(--panel-2)',
        border: '1px solid var(--line)',
        color: 'var(--film)',
      }}
    />
  );
}

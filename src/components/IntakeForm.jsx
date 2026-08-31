import { useState, useRef, useEffect } from 'react';
import { Field, TextInput, TextArea } from './Fields';
import { SAMPLES, DEMO_CONFIG } from '../lib/samples';

export default function IntakeForm({ onSubmit, isRunning }) {
  const [entityId, setEntityId] = useState('');
  const [acsUrl, setAcsUrl] = useState('');
  const [idpCertificate, setIdpCertificate] = useState('');
  const [skewToleranceMs, setSkewToleranceMs] = useState(DEMO_CONFIG.skewToleranceMs);
  const [samlInput, setSamlInput] = useState('');
  const [sampleOpen, setSampleOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    function onClick(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) setSampleOpen(false);
    }
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  function loadSample(sample) {
    setSamlInput(sample.xml);
    setEntityId(DEMO_CONFIG.entityId);
    setAcsUrl(DEMO_CONFIG.acsUrl);
    setIdpCertificate(DEMO_CONFIG.idpCertificate);
    setSampleOpen(false);
  }

  function handleSubmit(e) {
    e.preventDefault();
    onSubmit({ samlInput, entityId, acsUrl, idpCertificate, skewToleranceMs: Number(skewToleranceMs) });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col h-full">
      <div className="px-5 pt-5 pb-3">
        <div
          className="text-[10.5px] font-semibold tracking-[0.16em] uppercase mb-4 pb-3 border-b flex items-center gap-2"
          style={{ fontFamily: 'var(--font-mono)', color: 'var(--film-dim)', borderColor: 'var(--line-soft)' }}
        >
          <span style={{ color: 'var(--warn)' }}>01</span> Specimen intake
        </div>

        <Field label="Entity ID" hint="expected audience">
          <TextInput
            value={entityId}
            onChange={(e) => setEntityId(e.target.value)}
            placeholder="https://yourapp.com/sp"
            required
          />
        </Field>

        <Field label="ACS URL" hint="expected recipient">
          <TextInput
            value={acsUrl}
            onChange={(e) => setAcsUrl(e.target.value)}
            placeholder="https://yourapp.com/sso/acs"
            required
          />
        </Field>

        <Field label="IdP certificate" hint="PEM, trusted copy">
          <TextArea
            value={idpCertificate}
            onChange={(e) => setIdpCertificate(e.target.value)}
            placeholder="-----BEGIN CERTIFICATE-----"
            rows={3}
            required
          />
        </Field>

        <Field label="Clock skew tolerance" hint="milliseconds">
          <TextInput
            type="number"
            value={skewToleranceMs}
            onChange={(e) => setSkewToleranceMs(e.target.value)}
          />
        </Field>
      </div>

      <div className="px-5 pt-2 pb-3 flex-1 flex flex-col min-h-0">
        <div
          className="text-[10.5px] font-semibold tracking-[0.16em] uppercase mb-3 pb-3 border-b flex items-center justify-between"
          style={{ fontFamily: 'var(--font-mono)', color: 'var(--film-dim)', borderColor: 'var(--line-soft)' }}
        >
          <span><span style={{ color: 'var(--warn)' }}>02</span> SAML response</span>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setSampleOpen((v) => !v)}
              className="normal-case tracking-normal text-[11px] px-2 py-1 rounded hover:opacity-80 transition-opacity"
              style={{ color: 'var(--warn)', border: '1px solid var(--line)', fontFamily: 'var(--font-sans)' }}
            >
              Load sample ▾
            </button>
            {sampleOpen && (
              <div
                className="absolute right-0 mt-1 w-64 rounded-md overflow-hidden z-10 shadow-2xl"
                style={{ background: 'var(--panel-2)', border: '1px solid var(--line)' }}
              >
                {SAMPLES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => loadSample(s)}
                    className="w-full text-left px-3 py-2 hover:bg-white/5 transition-colors block"
                  >
                    <div className="text-[12px]" style={{ fontFamily: 'var(--font-sans)', color: 'var(--film)' }}>
                      {s.label}
                    </div>
                    <div className="text-[10.5px]" style={{ color: 'var(--film-dim)' }}>
                      {s.description}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <textarea
          value={samlInput}
          onChange={(e) => setSamlInput(e.target.value)}
          placeholder="Paste the full SAMLResponse here — base64 or raw XML, either works"
          required
          className="flex-1 min-h-[160px] w-full rounded-md px-3 py-2.5 text-[12px] leading-relaxed outline-none resize-none"
          style={{
            background: 'var(--panel-2)',
            border: '1px solid var(--line)',
            color: 'var(--film)',
            fontFamily: 'var(--font-mono)',
          }}
        />
      </div>

      <div className="px-5 pb-5 pt-2">
        <button
          type="submit"
          disabled={isRunning}
          className="w-full rounded-md py-2.5 text-[13px] font-semibold tracking-wide transition-all disabled:opacity-50"
          style={{
            background: 'var(--warn)',
            color: 'var(--ink)',
            fontFamily: 'var(--font-mono)',
          }}
        >
          {isRunning ? 'Running diagnosis…' : 'Run diagnosis →'}
        </button>
      </div>
    </form>
  );
}

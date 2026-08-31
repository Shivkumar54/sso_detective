import { useMemo, useRef, useEffect } from 'react';
import { prettyPrintXml } from '../lib/formatXml';

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function highlight(xmlPretty, evidenceList) {
  let html = escapeHtml(xmlPretty);

  // Order matters: attribute names must be colored FIRST, while the string
  // is still pure escaped text with no injected markup. If tag-name spans
  // were inserted first, this regex would incorrectly re-match the word
  // "class" inside the <span class="tag-name"> markup we just added.
  html = html.replace(/([\w:-]+)(=)(&quot;|")/g, '<span class="attr-name">$1</span>$2$3');
  // Tag names are safe to color second: this only matches the escaped
  // "&lt;" marker, which never appears inside the raw <span> tags above.
  html = html.replace(/(&lt;\/?)([\w:]+)/g, '$1<span class="tag-name">$2</span>');

  for (const ev of evidenceList) {
    if (!ev) continue;
    const escaped = escapeHtml(String(ev));
    if (!escaped || html.indexOf(escaped) === -1) continue;
    html = html.split(escaped).join(`<mark class="film-mark" data-marked="1">${escaped}</mark>`);
  }

  return html;
}

export default function FilmStrip({ decodedXml, checks }) {
  const containerRef = useRef(null);
  const pretty = useMemo(() => prettyPrintXml(decodedXml), [decodedXml]);
  const evidenceList = useMemo(() => checks.filter((c) => c.status === 'fail' && c.evidence).map((c) => c.evidence), [checks]);
  const html = useMemo(() => highlight(pretty, evidenceList), [pretty, evidenceList]);

  useEffect(() => {
    const marked = containerRef.current?.querySelector('[data-marked="1"]');
    marked?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [html]);

  return (
    <div className="rounded-lg overflow-hidden" style={{ border: '1px solid var(--line)' }}>
      <div className="sprocket-row" style={{ background: 'var(--panel)' }} />
      <div
        className="flex items-center justify-between px-4 py-2"
        style={{ background: 'var(--panel)', borderBottom: '1px solid var(--line-soft)' }}
      >
        <span
          className="text-[10.5px] font-semibold tracking-[0.14em] uppercase"
          style={{ fontFamily: 'var(--font-mono)', color: 'var(--film-dim)' }}
        >
          Raw response
        </span>
        {evidenceList.length > 0 && (
          <span className="text-[10.5px]" style={{ color: 'var(--warn)', fontFamily: 'var(--font-mono)' }}>
            ● flagged region highlighted below
          </span>
        )}
      </div>

      <div
        ref={containerRef}
        className="overflow-auto max-h-[420px] px-4 py-3"
        style={{ background: '#080D18' }}
      >
        <pre
          className="text-[11.5px] leading-relaxed whitespace-pre-wrap break-all m-0"
          style={{ fontFamily: 'var(--font-mono)', color: 'var(--film-dim)' }}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </div>

      <div className="sprocket-row" style={{ background: 'var(--panel)' }} />

      <style>{`
        .tag-name { color: #7CB8FF; }
        .attr-name { color: #9AA9C4; }
        .film-mark {
          background: rgba(245, 181, 76, 0.22);
          color: var(--warn);
          outline: 1px solid var(--warn);
          border-radius: 2px;
          padding: 0 1px;
        }
      `}</style>
    </div>
  );
}

import { useState, useEffect } from 'react';
import Nameplate from './components/Nameplate';
import IntakeForm from './components/IntakeForm';
import ResultsPanel from './components/ResultsPanel';
import HistoryPanel, { loadHistory, saveRunToHistory, clearHistory } from './components/HistoryPanel';
import { validateSaml } from './lib/validateSaml';

export default function App() {
  const [tab, setTab] = useState('diagnose');
  const [result, setResult] = useState(null);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState(null);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    setHistory(loadHistory());
  }, []);

  async function handleSubmit(payload) {
    setIsRunning(true);
    setError(null);
    setResult(null);
    try {
      const report = await validateSaml(payload.samlInput, payload);
      setResult(report);
      const updated = saveRunToHistory({ ...report, entityId: payload.entityId, acsUrl: payload.acsUrl });
      setHistory(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsRunning(false);
    }
  }

  function handleSelectHistory(fullReport) {
    setResult(fullReport);
    setError(null);
    setTab('diagnose');
  }

  function handleClearHistory() {
    clearHistory();
    setHistory([]);
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Nameplate tab={tab} onTabChange={setTab} />

      <main className="flex-1 max-w-[1400px] w-full mx-auto grid grid-cols-1 lg:grid-cols-[420px_1fr] gap-0">
        <div className="lg:border-r" style={{ borderColor: 'var(--line)', background: 'var(--panel)' }}>
          <IntakeForm onSubmit={handleSubmit} isRunning={isRunning} />
        </div>

        <div className="min-h-[70vh]">
          {tab === 'diagnose' ? (
            <ResultsPanel result={result} isRunning={isRunning} error={error} />
          ) : (
            <HistoryPanel history={history} onSelect={handleSelectHistory} onClear={handleClearHistory} />
          )}
        </div>
      </main>

      <footer
        className="text-center py-4 text-[11px]"
        style={{ color: 'var(--film-dim)', fontFamily: 'var(--font-mono)', borderTop: '1px solid var(--line)' }}
      >
        No servers involved — decoding, parsing, and signature verification all happen in this tab.
      </footer>
    </div>
  );
}

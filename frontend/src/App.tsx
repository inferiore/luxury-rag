import { useState } from 'react';
import { AskView } from './components/AskView';
import { DocumentsView } from './components/DocumentsView';
import { UploadView } from './components/UploadView';
import { CotizacionesView } from './components/cotizaciones/CotizacionesView';
import { QuotesKeyGate } from './components/cotizaciones/QuotesKeyGate';

type Tab = 'rag' | 'cotizaciones';

function initialTab(): Tab {
  return window.location.hash === '#cotizaciones' ? 'cotizaciones' : 'rag';
}

function App() {
  const [tab, setTab] = useState<Tab>(initialTab);

  function go(next: Tab) {
    setTab(next);
    window.history.replaceState(null, '', next === 'cotizaciones' ? '#cotizaciones' : '#');
  }

  return (
    <div className={`app-shell${tab === 'cotizaciones' ? ' wide' : ''}`}>
      <header className="app-header">
        <h1>Luxury Horizon — Herramientas internas</h1>
        <nav className="tabs" aria-label="Secciones">
          <button
            type="button"
            className={tab === 'rag' ? 'tab active' : 'tab'}
            aria-current={tab === 'rag' ? 'page' : undefined}
            onClick={() => go('rag')}
          >
            Catálogo (RAG)
          </button>
          <button
            type="button"
            className={tab === 'cotizaciones' ? 'tab active' : 'tab'}
            aria-current={tab === 'cotizaciones' ? 'page' : undefined}
            onClick={() => go('cotizaciones')}
          >
            Cotizaciones / Itinerarios
          </button>
        </nav>
      </header>

      <main className="app-main">
        {tab === 'rag' ? (
          <>
            <UploadView />
            <DocumentsView />
            <AskView />
          </>
        ) : (
          <QuotesKeyGate>
            <CotizacionesView />
          </QuotesKeyGate>
        )}
      </main>
    </div>
  );
}

export default App;

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { logout, me } from './api/auth';
import { AskView } from './components/AskView';
import { DocumentsView } from './components/DocumentsView';
import { UploadView } from './components/UploadView';
import { AccountView } from './components/auth/AccountView';
import { LoginView } from './components/auth/LoginView';
import { ResetPasswordView } from './components/auth/ResetPasswordView';
import { ClientesView } from './components/clientes/ClientesView';
import { CotizacionesView } from './components/cotizaciones/CotizacionesView';
import { ToursView } from './components/tours/ToursView';
import { UsuariosView } from './components/usuarios/UsuariosView';
import { ProveedoresView } from './components/proveedores/ProveedoresView';
import { parseResetToken } from './lib/reset-link';
import { isAdmin, useAuthStore } from './store/authStore';

type Tab =
  | 'rag'
  | 'cotizaciones'
  | 'clientes'
  | 'tours'
  | 'proveedores'
  | 'usuarios'
  | 'cuenta';
const TABS: Tab[] = [
  'rag',
  'cotizaciones',
  'clientes',
  'tours',
  'proveedores',
  'usuarios',
  'cuenta',
];
/** Pestañas solo para admin (spec 13 y 19). */
const SOLO_ADMIN: Tab[] = ['usuarios', 'proveedores'];
const TAB_LABELS: Record<Tab, string> = {
  rag: 'Catálogo (RAG)',
  cotizaciones: 'Cotizaciones / Itinerarios',
  clientes: 'Clientes',
  tours: 'Tours',
  proveedores: 'Proveedores',
  usuarios: 'Usuarios',
  cuenta: 'Mi cuenta',
};

function tabFromHash(): Tab {
  const name = window.location.hash.replace(/^#/, '') as Tab;
  return TABS.includes(name) ? name : 'rag';
}

function App() {
  const queryClient = useQueryClient();
  const { status, user, setUser, clear } = useAuthStore();
  const [tab, setTab] = useState<Tab>(tabFromHash);
  const [resetToken, setResetToken] = useState<string | null>(() =>
    parseResetToken(window.location.hash),
  );

  // ¿Hay una sesión abierta? La cookie es httpOnly: se pregunta al backend.
  useEffect(() => {
    me().then(setUser, clear);
  }, [setUser, clear]);

  // El enlace de recuperación puede abrirse con la app ya cargada.
  useEffect(() => {
    const onHashChange = () => {
      const token = parseResetToken(window.location.hash);
      if (token) setResetToken(token);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const logoutMutation = useMutation({
    mutationFn: logout,
    onSettled: () => {
      queryClient.clear();
      clear();
    },
  });

  function go(next: Tab) {
    setTab(next);
    window.history.replaceState(null, '', next === 'rag' ? '#' : `#${next}`);
  }

  const admin = isAdmin(user);
  const visibleTabs = TABS.filter((t) => admin || !SOLO_ADMIN.includes(t));
  const activeTab = visibleTabs.includes(tab) ? tab : 'rag';

  let content;
  if (resetToken) {
    content = (
      <ResetPasswordView
        token={resetToken}
        onDone={() => {
          setResetToken(null);
          window.history.replaceState(null, '', '#');
        }}
      />
    );
  } else if (status === 'loading') {
    content = <p className="status status-loading">Cargando…</p>;
  } else if (status === 'anonymous') {
    content = <LoginView />;
  } else if (activeTab === 'rag') {
    content = (
      <>
        {admin && <UploadView />}
        <DocumentsView />
        <AskView />
      </>
    );
  } else if (activeTab === 'cotizaciones') {
    content = <CotizacionesView />;
  } else if (activeTab === 'clientes') {
    content = <ClientesView />;
  } else if (activeTab === 'tours') {
    content = <ToursView />;
  } else if (activeTab === 'proveedores') {
    content = <ProveedoresView />;
  } else if (activeTab === 'usuarios') {
    content = <UsuariosView />;
  } else {
    content = <AccountView />;
  }

  const wide = status === 'authenticated' && !resetToken && activeTab !== 'cuenta';

  return (
    <div className={`app-shell${wide ? ' wide' : ''}`}>
      <header className="app-header">
        <div className="header-row">
          <h1>Luxury Horizon — Herramientas internas</h1>
          {status === 'authenticated' && user && !resetToken && (
            <div className="user-box">
              <span>
                {user.nombre} <span className="badge badge-info">{user.rol}</span>
              </span>
              <button
                type="button"
                className="secondary"
                disabled={logoutMutation.isPending}
                onClick={() => logoutMutation.mutate()}
              >
                Cerrar sesión
              </button>
            </div>
          )}
        </div>
        {status === 'authenticated' && !resetToken && (
          <nav className="tabs" aria-label="Secciones">
            {visibleTabs.map((t) => (
              <button
                key={t}
                type="button"
                className={activeTab === t ? 'tab active' : 'tab'}
                aria-current={activeTab === t ? 'page' : undefined}
                onClick={() => go(t)}
              >
                {TAB_LABELS[t]}
              </button>
            ))}
          </nav>
        )}
      </header>

      <main className="app-main">{content}</main>
    </div>
  );
}

export default App;

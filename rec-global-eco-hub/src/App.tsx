import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginScreen } from './components/LoginScreen';
import { LiveFleetMap } from './components/map/LiveFleetMap';
import { CartDrawer } from './components/marketplace/CartDrawer';
import { MarketplaceView } from './components/marketplace/MarketplaceView';
import { AdminPanel, type AdminSection } from './components/panels/AdminPanel';
import { ClientPanel } from './components/panels/ClientPanel';
import { AppProvider, useApp } from './context/AppContext';
import type { AppRoute } from './types';

function AppShell() {
  const {
    authReady,
    user,
    isRealAdmin,
    signInWithGoogle,
    signOutUser,
    authBusy,
    hasEntered,
    enterAsGuest,
    lang,
    toggleLang,
    cartCount,
    setCartOpen,
    toasts,
    dismissToast,
  } = useApp();

  const [route, setRoute] = useState<AppRoute>('map');
  const [marketSearch, setMarketSearch] = useState('');
  const [adminSection, setAdminSection] = useState<AdminSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  // Listen to global Google Maps Platform quota exhaustion event dispatched from main.tsx
  useEffect(() => {
    const onQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const navigate = (next: AppRoute) => {
    setRoute(next);
    setMobileMenuOpen(false);
  };

  if (!authReady && !hasEntered) {
    return <div className="min-h-screen w-full bg-[#0B0D10]" aria-hidden="true" />;
  }

  if (!hasEntered && !user) {
    return (
      <>
        <LoginScreen
          onGuestEnter={enterAsGuest}
          onSignIn={() => void signInWithGoogle()}
          onToggleLang={toggleLang}
          authBusy={authBusy}
          lang={lang}
        />
        {toasts.length > 0 && (
          <div
            aria-live="polite"
            className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]"
          >
            {toasts.map((t) => (
              <div
                key={t.id}
                className={`px-4 py-3 rounded-md border text-xs flex items-center justify-between gap-3 shadow-lg ${
                  t.tone === 'error'
                    ? 'bg-[#221215] border-red-700/60 text-red-100'
                    : t.tone === 'success'
                      ? 'bg-[#101F18] border-emerald-700/60 text-emerald-100'
                      : 'bg-[#161B23] border-[#2E3746] text-[#E6EBF1]'
                }`}
              >
                <span>{t.message}</span>
                <button
                  type="button"
                  onClick={() => dismissToast(t.id)}
                  aria-label="Zamknij komunikat"
                  className="text-current opacity-70 hover:opacity-100 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0D10] text-[#E6EBF1] flex flex-col">
      {/* Tier 1/2 Google Maps Platform quota notice (shown only on real quota/auth failure) */}
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Strict 3-zone Top Bar Contract: [Single-line Brand] — [5 single-line nav links] — [1 primary action] */}
      <header className="sticky top-0 z-40 h-14 bg-[#0B0D10]/95 backdrop-blur border-b border-[#252C37] px-4 lg:px-6 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => navigate('map')}
          className="font-display text-base sm:text-lg font-bold tracking-tight text-[#E6EBF1] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Rec Global Eco
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav aria-label="Nawigacja główna" className="hidden md:flex items-center gap-7 text-sm font-medium">
          <button
            type="button"
            onClick={() => navigate('map')}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              route === 'map'
                ? 'text-[#E6EBF1] underline underline-offset-8 decoration-emerald-500 decoration-2'
                : 'text-[#94A0B2] hover:text-[#E6EBF1]'
            }`}
          >
            Mapa live
          </button>
          <button
            type="button"
            onClick={() => {
              setMarketSearch('');
              navigate('marketplace');
            }}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              route === 'marketplace'
                ? 'text-[#E6EBF1] underline underline-offset-8 decoration-emerald-500 decoration-2'
                : 'text-[#94A0B2] hover:text-[#E6EBF1]'
            }`}
          >
            Marketplace
          </button>
          <button
            type="button"
            onClick={() => navigate('client')}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              route === 'client'
                ? 'text-[#E6EBF1] underline underline-offset-8 decoration-emerald-500 decoration-2'
                : 'text-[#94A0B2] hover:text-[#E6EBF1]'
            }`}
          >
            Panel Klienta
          </button>
          {(!user || isRealAdmin) && (
            <button
              type="button"
              onClick={() => {
                setAdminSection('overview');
                navigate('admin');
              }}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                route === 'admin'
                  ? 'text-[#E6EBF1] underline underline-offset-8 decoration-emerald-500 decoration-2'
                  : 'text-[#94A0B2] hover:text-[#E6EBF1]'
              }`}
            >
              Panel Admina
            </button>
          )}
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="text-[#94A0B2] hover:text-[#E6EBF1] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            Koszyk{cartCount > 0 ? ` (${cartCount})` : ''}
          </button>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-2 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={() => void signOutUser()}
              title={user.email || ''}
              className="hidden md:inline-flex items-center px-4 py-1.5 text-xs font-medium text-[#E6EBF1] bg-[#181D25] hover:bg-[#232A36] border border-[#2E3746] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Wyloguj
            </button>
          ) : (
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void signInWithGoogle()}
              className="hidden md:inline-flex items-center px-4 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {authBusy ? 'Logowanie...' : 'Zaloguj się'}
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Otwórz menu nawigacji"
            className="md:hidden p-2 text-[#CBD5E1] hover:text-white rounded-md cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile slide-down menu */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-[#12161C] border-b border-[#252C37] px-4 py-3 flex flex-col gap-1 text-sm">
          <button
            type="button"
            onClick={() => navigate('map')}
            className={`text-left px-3 py-2.5 rounded-md ${
              route === 'map' ? 'bg-[#1F2733] text-white font-medium' : 'text-[#94A0B2]'
            }`}
          >
            Mapa live
          </button>
          <button
            type="button"
            onClick={() => {
              setMarketSearch('');
              navigate('marketplace');
            }}
            className={`text-left px-3 py-2.5 rounded-md ${
              route === 'marketplace' ? 'bg-[#1F2733] text-white font-medium' : 'text-[#94A0B2]'
            }`}
          >
            Marketplace
          </button>
          <button
            type="button"
            onClick={() => navigate('client')}
            className={`text-left px-3 py-2.5 rounded-md ${
              route === 'client' ? 'bg-[#1F2733] text-white font-medium' : 'text-[#94A0B2]'
            }`}
          >
            Panel Klienta
          </button>
          {(!user || isRealAdmin) && (
            <button
              type="button"
              onClick={() => {
                setAdminSection('overview');
                navigate('admin');
              }}
              className={`text-left px-3 py-2.5 rounded-md ${
                route === 'admin' ? 'bg-[#1F2733] text-white font-medium' : 'text-[#94A0B2]'
              }`}
            >
              Panel Admina
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setCartOpen(true);
            }}
            className="text-left px-3 py-2.5 rounded-md text-[#94A0B2]"
          >
            Koszyk{cartCount > 0 ? ` (${cartCount})` : ''}
          </button>
          <div className="pt-2 mt-1 border-t border-[#252C37]">
            {user ? (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  void signOutUser();
                }}
                className="w-full py-2.5 px-3 text-xs font-medium bg-[#181D25] text-[#E6EBF1] border border-[#2E3746] rounded-md"
              >
                Wyloguj ({user.email})
              </button>
            ) : (
              <button
                type="button"
                disabled={authBusy}
                onClick={() => {
                  setMobileMenuOpen(false);
                  void signInWithGoogle();
                }}
                className="w-full py-2.5 px-3 text-xs font-semibold bg-emerald-600 text-white rounded-md"
              >
                Zaloguj się przez Google
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main routed viewport */}
      <main className="flex-1 flex flex-col min-h-0">
        {route === 'map' && (
          <LiveFleetMap
            quotaExceeded={quotaExceeded}
            onNavigateMarketplace={(q) => {
              setMarketSearch(q || '');
              setRoute('marketplace');
            }}
            onNavigateAdminApi={() => {
              setAdminSection('api');
              setRoute('admin');
            }}
          />
        )}
        {route === 'marketplace' && (
          <MarketplaceView key={marketSearch} initialSearch={marketSearch} />
        )}
        {route === 'client' && (
          <ClientPanel
            onGoToMap={() => setRoute('map')}
            onGoToMarketplace={() => setRoute('marketplace')}
          />
        )}
        {route === 'admin' && <AdminPanel key={adminSection} initialSection={adminSection} />}
      </main>

      {/* Quiet minimal footer on non-fullscreen routes */}
      {route !== 'map' && (
        <footer className="border-t border-[#1E242E] px-6 py-5 text-xs text-[#667387]">
          <div className="max-w-[1280px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>© 2026 Rec Global Eco · Ekosystem MTC Grupa</span>
            <span>Mobilne jednostki OZE / LiFePO4 / GAL Enegajzer · Paszporty materiałowe DPP</span>
          </div>
        </footer>
      )}

      {/* Global slide-over cart drawer */}
      <CartDrawer onGoToOrders={() => setRoute('client')} />

      {/* Toast stack */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`px-4 py-3 rounded-md border text-xs flex items-center justify-between gap-3 shadow-lg ${
                t.tone === 'error'
                  ? 'bg-[#221215] border-red-700/60 text-red-100'
                  : t.tone === 'success'
                    ? 'bg-[#101F18] border-emerald-700/60 text-emerald-100'
                    : 'bg-[#161B23] border-[#2E3746] text-[#E6EBF1]'
              }`}
            >
              <span>{t.message}</span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                aria-label="Zamknij komunikat"
                className="text-current opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </ErrorBoundary>
  );
}

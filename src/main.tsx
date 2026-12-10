import { Component, StrictMode, Suspense, lazy, type ComponentType, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { isFirebaseConfigured } from './lib/firebaseEnvironment';
import './index.css';

// Resilient dynamic import wrapper that retries transient dev-server/network fetch hiccups
function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
  retries = 3
) {
  return lazy(async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const mod = await importer();
        if (typeof window !== 'undefined') {
          sessionStorage.removeItem('pamur_chunk_reload_attempted');
        }
        return mod;
      } catch (err) {
        lastError = err;
        if (attempt < retries) {
          await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)));
        }
      }
    }

    // If still failing due to a stale Vite dep hash after server restart, reload once safely
    if (typeof window !== 'undefined') {
      const alreadyReloaded = sessionStorage.getItem('pamur_chunk_reload_attempted');
      if (!alreadyReloaded) {
        sessionStorage.setItem('pamur_chunk_reload_attempted', '1');
        window.location.reload();
        return new Promise<{ default: T }>(() => {});
      }
    }

    throw lastError;
  });
}

// Delay importing Firebase-dependent providers until configuration is complete.
const App = lazyWithRetry(() => import('./App.tsx'));

interface RootErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class RootErrorBoundary extends Component<{ children: ReactNode }, RootErrorBoundaryState> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): RootErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Gagal memuat modul aplikasi'
    };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.info('[RootErrorBoundary Caught]', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen bg-slate-50 flex items-center justify-center p-4 text-slate-900">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 text-center shadow-lg space-y-4">
            <h1 className="text-lg font-bold font-serif text-slate-900">Koneksi Modul Terputus Sementara</h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              Server pengembangan baru saja diperbarui atau koneksi jaringan sempat terputus. Silakan muat ulang halaman untuk melanjutkan.
            </p>
            <button
              type="button"
              onClick={() => {
                sessionStorage.removeItem('pamur_chunk_reload_attempted');
                window.location.reload();
              }}
              className="w-full py-2.5 px-4 bg-red-700 hover:bg-red-800 text-white font-bold rounded-xl text-xs cursor-pointer transition-colors"
            >
              Muat Ulang Portal PAMUR
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}

// Gracefully handle benign background tab visibility transitions, Firestore offline/reconnect notices, and cross-origin CSS inspect warnings
if (typeof window !== 'undefined') {
  const isBenignError = (msg: string) => {
    return (
      msg.includes('Database is closing/hidden') ||
      msg.includes('Cannot access rules') ||
      msg.includes('cssRules') ||
      msg.includes('Error inlining remote css file') ||
      msg.includes('Error while reading CSS rules') ||
      msg.includes('Could not reach Cloud Firestore backend') ||
      msg.includes('operate in offline mode') ||
      msg.includes('code=unavailable') ||
      msg.includes('Failed to get document from server') ||
      msg.includes('The operation could not be completed') ||
      msg.includes('the client is offline') ||
      (msg.includes('Connection failed') && msg.includes('Firestore'))
    );
  };

  window.addEventListener('unhandledrejection', (event) => {
    const msg = event?.reason?.message || String(event?.reason || '');
    if (isBenignError(msg)) {
      event.preventDefault();
      console.info('[Notice Handled]', msg);
    }
  });

  window.addEventListener('error', (event) => {
    const msg = event?.message || (event?.error?.message ?? '') || String(event);
    if (typeof msg === 'string' && isBenignError(msg)) {
      event.preventDefault();
      console.info('[Notice Handled]', msg);
    }
  });

  const originalConsoleError = console.error;
  console.error = (...args: any[]) => {
    const combinedMsg = args.map(a => (a instanceof Error ? (a.stack || a.message) : String(a))).join(' ');
    if (isBenignError(combinedMsg)) {
      console.info('[Notice Handled]', combinedMsg);
      return;
    }
    originalConsoleError.apply(console, args);
  };

  const originalConsoleWarn = console.warn;
  console.warn = (...args: any[]) => {
    const combinedMsg = args.map(a => (a instanceof Error ? (a.stack || a.message) : String(a))).join(' ');
    if (isBenignError(combinedMsg)) {
      console.info('[Notice Handled]', combinedMsg);
      return;
    }
    originalConsoleWarn.apply(console, args);
  };
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isFirebaseConfigured ? (
      <RootErrorBoundary>
        <Suspense fallback={<p role="status" className="p-8 text-slate-700">Memuat portal PAMUR…</p>}>
          <App />
        </Suspense>
      </RootErrorBoundary>
    ) : (
      <main className="min-h-screen bg-slate-50 px-6 py-20 text-slate-800">
        <section className="mx-auto max-w-2xl border border-slate-200 bg-white p-8 shadow-sm sm:p-12" aria-labelledby="setup-title">
          <p className="mb-6 text-sm font-bold uppercase tracking-widest text-red-800">PAMUR · Pratinjau</p>
          <h1 id="setup-title" className="mb-5 font-serif text-4xl font-bold">Portal belum terhubung</h1>
          <p className="text-lg leading-relaxed">Halaman sementara — konfigurasi layanan anggota belum tersedia.</p>
          <p className="mt-4 leading-relaxed text-slate-600">Data anggota, masuk akun, dan pendaftaran belum tersedia. Portal lengkap akan aktif setelah pengelola menyelesaikan konfigurasi.</p>
        </section>
      </main>
    )}
  </StrictMode>,
);

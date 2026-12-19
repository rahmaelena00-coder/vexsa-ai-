import React from 'react';
import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';
import {initializeFirebaseApp} from './lib/firebase';

const isApkPage =
  typeof window !== 'undefined' &&
  (window.location.pathname.replace(/\/+$/, '') || '/') === '/apk';

if (typeof window !== 'undefined') {
  if (isApkPage) {
    document
      .querySelectorAll('link[rel="manifest"]')
      .forEach((el) => el.parentNode?.removeChild(el));
    window.addEventListener(
      'beforeinstallprompt',
      (e) => {
        e.preventDefault();
        e.stopImmediatePropagation();
      },
      true
    );
  } else {
    void initializeFirebaseApp().catch(() => {});
  }
}

interface ErrorBoundaryState {
  error: Error | null;
}

class AppErrorBoundary extends React.Component<
  {children: React.ReactNode},
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {error: null};

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {error};
  }

  render() {
    if (this.state.error) {
      return (
        <div className="w-surface min-h-[100dvh] w-full flex items-center justify-center p-6">
          <div className="w-card w-full max-w-md rounded-3xl border p-6 space-y-4 text-center">
            <img
              src="/pwa-192x192.png"
              alt="Vexsa AI"
              className="w-14 h-14 rounded-2xl mx-auto object-cover select-none ring-1 ring-purple-500/30"
            />
            <h1 className="font-display text-xl font-extrabold text-[#000000] dark:text-[#FFFFFF]">
              Vexsa AI
            </h1>
            <p
              role="alert"
              className="w-surface rounded-2xl border border-[#E5E5E5] dark:border-[#2A2A2A] p-3 text-xs font-semibold break-words text-[#000000] dark:text-[#FFFFFF]"
            >
              {this.state.error.message || 'Unexpected startup error'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-btn-primary w-full min-h-[44px] rounded-full font-bold text-sm cursor-pointer"
            >
              Reload
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

try {
  if (!isApkPage && typeof window !== 'undefined' && 'serviceWorker' in navigator) {
    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        void updateSW(true);
      },
      onRegisterError() {
        // Never block app rendering if service worker registration fails
      },
    });
  }
} catch {
  // Ignore service worker initialization errors in restricted environments
}

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  );
}

import { Component, Suspense, StrictMode, lazy, startTransition, useState, useEffect } from 'react';
import type { ComponentType, ErrorInfo, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { LayoutGroup } from 'motion/react';
import { LOCAL_STORAGE_DATA_KEY } from './utils/platform';
import {
  loadApiGuidePage,
  loadApp,
  loadCharacterSearchPage,
  loadEventsPage,
  loadGuidePage,
  loadLegalPage,
  loadNoticesPage,
  loadStandalonePiPView,
  loadSymbolCalculatorPage,
} from './utils/routePreload';
import './index.css';

const CHUNK_RELOAD_STORAGE_KEY = 'maple_chunk_reload_at';
const CHUNK_RELOAD_COOLDOWN_MS = 15_000;

function isDynamicImportError(error: unknown): boolean {
  const message =
    error instanceof Error ? error.message : String(error || '');
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading chunk \d+ failed/i.test(
    message
  );
}

// 개발 프리뷰 프록시의 일시적 429(요청 제한) 또는 배포 직후 구 청크 해시 만료로 동적 청크 로드가 실패할 경우
// 점진적 재시도 후에도 실패하면 1회에 한해 자동 새로고침으로 복구합니다.
function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
  retries = 3
) {
  return lazy(async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const mod = await factory();
        try {
          sessionStorage.removeItem(CHUNK_RELOAD_STORAGE_KEY);
        } catch (_) {}
        return mod;
      } catch (err) {
        lastError = err;
        if (attempt < retries) {
          await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
        }
      }
    }

    if (isDynamicImportError(lastError)) {
      try {
        const lastReloadAt = Number(sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY) || 0);
        const now = Date.now();
        if (!lastReloadAt || now - lastReloadAt > CHUNK_RELOAD_COOLDOWN_MS) {
          sessionStorage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(now));
          window.location.reload();
          return new Promise<{ default: T }>(() => {});
        }
      } catch (_) {}
    }

    throw lastError;
  });
}

// 라우트별 코드 스플리팅: 현재 페이지에 필요한 모듈만 로드해 초기 동시 요청 폭주를 방지
const App = lazyWithRetry(loadApp);
const StandalonePiPView = lazyWithRetry(loadStandalonePiPView);
const GuidePage = lazyWithRetry(loadGuidePage);
const LegalPage = lazyWithRetry(loadLegalPage);
const CharacterSearchPage = lazyWithRetry(loadCharacterSearchPage);
const SymbolCalculatorPage = lazyWithRetry(loadSymbolCalculatorPage);
const EventsPage = lazyWithRetry(loadEventsPage);
const NoticesPage = lazyWithRetry(loadNoticesPage);
const ApiGuidePage = lazyWithRetry(loadApiGuidePage);

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isChunkError: boolean;
}

class RootErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  // @types/react 미설치 환경에서도 tsc --noEmit이 this.props를 인식하도록 명시 선언
  declare readonly props: Readonly<{ children: ReactNode }>;
  state: ErrorBoundaryState = { hasError: false, errorMessage: '', isChunkError: false };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || String(error || '알 수 없는 오류'),
      isChunkError: isDynamicImportError(error),
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('RootErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
          <div className="max-w-md w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-sm">
            <h1 className="text-lg font-extrabold">화면을 불러오는 중 문제가 발생했습니다</h1>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed break-words">
              {this.state.isChunkError
                ? '일시적인 요청 지연 또는 업데이트 반영으로 화면 모듈을 불러오지 못했습니다. 새로고침해 주세요.'
                : this.state.errorMessage}
            </p>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  try {
                    sessionStorage.removeItem(CHUNK_RELOAD_STORAGE_KEY);
                  } catch (_) {}
                  window.location.reload();
                }}
                className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold cursor-pointer"
              >
                새로고침
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    sessionStorage.clear();
                  } catch (_) {}
                  window.location.href = '/';
                }}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
              >
                임시 캐시 초기화
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const isPiP = window.location.search.includes('pip=') || window.location.hash.includes('pip');

// 독립 웹페이지(/guide, /terms, /privacy) 진입 시 저장된 다크모드 및 색상 프리셋 상태를 즉시 DOM에 동기화
function syncDocumentThemeFromStorage() {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_DATA_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const isDark = !!parsed?.settings?.darkMode;
      const lightTheme = parsed?.settings?.lightTheme === 'cream' ? 'cream' : 'classic';
      const darkTheme = parsed?.settings?.darkTheme === 'classic' ? 'classic' : 'deep';
      document.documentElement.classList.toggle('dark', isDark);
      document.documentElement.dataset.lightTheme = lightTheme;
      document.documentElement.dataset.darkTheme = darkTheme;
      return;
    }
  } catch (_) {}
  document.documentElement.classList.remove('dark');
  document.documentElement.dataset.lightTheme = 'classic';
  document.documentElement.dataset.darkTheme = 'deep';
}

if (!isPiP && window.location.pathname !== '/') {
  syncDocumentThemeFromStorage();
}

if (isPiP) {
  document.documentElement.style.background = 'transparent';
  document.documentElement.style.backgroundColor = 'transparent';
  document.documentElement.classList.add('pip-mode-body');
  document.body.style.background = 'transparent';
  document.body.style.backgroundColor = 'transparent';
  const rootEl = document.getElementById('root');
  if (rootEl) {
    rootEl.style.background = 'transparent';
    rootEl.style.backgroundColor = 'transparent';
  }
}

/**
 * 메케줄 최상위 라우터
 * 1. PiP 미니 뷰 (독립 창)
 * 2. /guide -> 독립 가이드 & 공략 웹페이지
 * 3. /terms -> 서비스 이용약관 독립 웹페이지
 * 4. /privacy -> 개인정보처리방침 독립 웹페이지
 * 5. / -> 메인 스케줄러 애플리케이션
 */
function RootApp() {
  const [currentPath, setCurrentPath] = useState(() => {
    return window.location.pathname.toLowerCase().replace(/\/$/, '') || '/';
  });

  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname.toLowerCase().replace(/\/$/, '') || '/';
      // startTransition으로 감싸 새 라우트 청크 로드 중에도 기존 화면과 헤더를 유지해 전체 깜빡임 방지
      startTransition(() => {
        setCurrentPath(path);
      });
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  useEffect(() => {
    if (!isPiP && currentPath !== '/') {
      syncDocumentThemeFromStorage();
      const handleStorage = (e: StorageEvent) => {
        if (e.key === LOCAL_STORAGE_DATA_KEY) {
          syncDocumentThemeFromStorage();
        }
      };
      window.addEventListener('storage', handleStorage);
      return () => window.removeEventListener('storage', handleStorage);
    }
  }, [currentPath]);

  const loadingFallback = (
    <div className="min-h-screen flex items-center justify-center bg-th-canvas text-slate-500 dark:text-slate-400">
      <div className="flex flex-col items-center gap-3">
        <div className="w-7 h-7 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
        <span className="text-xs font-semibold">화면을 불러오는 중...</span>
      </div>
    </div>
  );

  if (isPiP) {
    return (
      <Suspense fallback={null}>
        <StandalonePiPView />
      </Suspense>
    );
  }

  // 정식 하위 웹페이지 라우팅 (LayoutGroup으로 헤더 메뉴 주황색 막대 모션 연동)
  const renderPage = () => {
    if (currentPath === '/character') return <CharacterSearchPage />;
    if (currentPath === '/symbol') return <SymbolCalculatorPage />;
    if (currentPath === '/events') return <EventsPage />;
    if (currentPath === '/notices') return <NoticesPage />;
    if (currentPath === '/guide') return <GuidePage />;
    if (currentPath === '/api-guide') return <ApiGuidePage />;
    if (currentPath === '/terms') return <LegalPage initialTab="terms" />;
    if (currentPath === '/privacy') return <LegalPage initialTab="privacy" />;
    return <App />;
  };

  return (
    <LayoutGroup>
      <Suspense fallback={loadingFallback}>{renderPage()}</Suspense>
    </LayoutGroup>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RootErrorBoundary>
      <RootApp />
    </RootErrorBoundary>
  </StrictMode>,
);

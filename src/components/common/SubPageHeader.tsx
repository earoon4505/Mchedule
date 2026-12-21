import React, { useState, useEffect } from 'react';
import { Moon, Sun, Minus, Square, X } from 'lucide-react';
import { APP_LOGO_SRC, onLogoError } from '../../utils/image';
import { LOCAL_STORAGE_DATA_KEY, supportsWindowControls, getStoredLayoutWidth, getWebLayoutWidthClass } from '../../utils/platform';
import { SubContentNav, navigateSpa } from './SubContentNav';

interface SubPageLayoutProps {
  currentPath: string;
  children: React.ReactNode;
}

export const SubPageLayout: React.FC<SubPageLayoutProps> = ({ currentPath, children }) => {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof document !== 'undefined') {
      return document.documentElement.classList.contains('dark');
    }
    return false;
  });
  const [layoutWidth, setLayoutWidth] = useState<'1440' | '1600' | 'full'>(() =>
    getStoredLayoutWidth()
  );

  useEffect(() => {
    const isDark = document.documentElement.classList.contains('dark');
    setDarkMode(isDark);
    setLayoutWidth(getStoredLayoutWidth());
  }, [currentPath]);

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === LOCAL_STORAGE_DATA_KEY) {
        setLayoutWidth(getStoredLayoutWidth());
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const headerInnerWidthClass = getWebLayoutWidthClass(layoutWidth);

  const handleToggleDarkMode = () => {
    const nextDark = !darkMode;
    setDarkMode(nextDark);
    document.documentElement.classList.toggle('dark', nextDark);

    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_DATA_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          parsed.settings = { ...(parsed.settings || {}), darkMode: nextDark };
          localStorage.setItem(LOCAL_STORAGE_DATA_KEY, JSON.stringify(parsed));
          return;
        }
      }
      // 첫 방문자도 서브페이지 다크모드 선택이 새로고침 후 유지되도록 최소 페이로드 저장
      localStorage.setItem(
        LOCAL_STORAGE_DATA_KEY,
        JSON.stringify({
          characters: [],
          records: {},
          settings: { darkMode: nextDark },
          activeCharacterId: null,
          lastServerSync: new Date().toISOString(),
        })
      );
    } catch (_) {}
  };

  return (
    <div className="h-[100dvh] w-full flex flex-col overflow-hidden bg-th-canvas text-slate-800 dark:text-slate-100 font-sans selection:bg-orange-500 selection:text-white">
      {/* 상단 공통 헤더 (메인 스케줄러 WindowHeader와 높이/규격/화면 너비 완전 통일) */}
      <header
        onDoubleClick={(e) => {
          if ((e.target as HTMLElement).closest('button, input, select, a, .titlebar-no-drag')) {
            return;
          }
          if (typeof window !== 'undefined' && (window as any).electronAPI) {
            (window as any).electronAPI.maximize();
          }
        }}
        className="h-[calc(3rem+env(safe-area-inset-top,0px))] pt-[env(safe-area-inset-top,0px)] lg:h-12 lg:pt-0 bg-th-panel border-b border-th-border-panel select-none flex-shrink-0 z-30 transition-colors titlebar-drag"
      >
        <div className={`w-full h-full mx-auto flex items-center justify-between px-3 ${headerInnerWidthClass}`}>
        <div className="flex items-center h-full gap-2.5 flex-shrink-0 min-w-0">
          <div className="flex items-center gap-2 flex-shrink-0">
            <img
              src={APP_LOGO_SRC}
              alt="메케줄"
              onError={onLogoError}
              className="w-7 h-7 rounded-lg object-contain flex-shrink-0 pointer-events-none"
            />
            <span className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white tracking-tight pointer-events-none">
              메케줄
            </span>
          </div>

          <SubContentNav currentPath={currentPath} />
        </div>

        <div className="flex-1 min-w-0 h-full titlebar-drag" />

        <div className="flex items-center gap-1.5 flex-shrink-0 titlebar-no-drag">
          <button
            type="button"
            onClick={handleToggleDarkMode}
            className="h-7 w-7 bg-th-pill-soft hover:bg-th-pill-hover text-slate-700 dark:text-slate-200 rounded-lg transition-colors border border-th-border-pill flex items-center justify-center flex-shrink-0 shadow-2xs cursor-pointer"
            title={darkMode ? '라이트 모드로 전환' : '다크 모드로 전환'}
          >
            {darkMode ? (
              <Sun className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
            )}
          </button>

          {supportsWindowControls && (
            <div className="flex items-center gap-1 pl-1 ml-0.5 border-l border-th-border-panel flex-shrink-0">
              <button
                type="button"
                onClick={() => (window as any).electronAPI?.minimize()}
                className="w-6 h-6 rounded flex items-center justify-center text-slate-400 hover:bg-th-pill-soft hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                title="최소화"
              >
                <Minus className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => (window as any).electronAPI?.maximize()}
                className="w-6 h-6 rounded flex items-center justify-center text-slate-400 hover:bg-th-pill-soft hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                title="최대화 / 원래 크기로"
              >
                <Square className="w-2.5 h-2.5" />
              </button>
              <button
                type="button"
                onClick={() => (window as any).electronAPI?.close()}
                className="w-6 h-6 rounded flex items-center justify-center text-slate-400 hover:bg-rose-500 hover:text-white transition-colors"
                title="닫기"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>
        </div>
      </header>

      {/* 스크롤 가능한 서브페이지 본문 (내용이 적은 페이지에서도 푸터 구분선을 화면 하단에 고정) */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar">
        <div className="min-h-full flex flex-col">
          <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
            {children}
          </main>

          <footer className="flex-shrink-0 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 border-t border-th-border-panel text-[11px] text-slate-500 dark:text-slate-400 flex flex-col sm:flex-row items-center sm:items-end justify-between gap-2.5">
            <div className="space-y-1 text-center sm:text-left leading-relaxed">
              <p className="text-slate-600 dark:text-slate-300">
                메케줄은 개인이 제작한 메이플스토리 팬메이드 서비스입니다.
              </p>
              <p>Data based on NEXON Open API · 메케줄(MapleSchedule)</p>
            </div>
            <div className="flex flex-wrap items-center justify-center sm:justify-end gap-x-2.5 gap-y-1 font-medium">
              <a
                href="/guide"
                onClick={(e) => {
                  e.preventDefault();
                  navigateSpa('/guide');
                }}
                className="hover:text-slate-800 dark:hover:text-slate-200 hover:underline"
              >
                이용 가이드
              </a>
              <span>·</span>
              <a
                href="/terms"
                onClick={(e) => {
                  e.preventDefault();
                  navigateSpa('/terms');
                }}
                className="hover:text-slate-800 dark:hover:text-slate-200 hover:underline"
              >
                이용약관
              </a>
              <span>·</span>
              <a
                href="/privacy"
                onClick={(e) => {
                  e.preventDefault();
                  navigateSpa('/privacy');
                }}
                className="hover:text-slate-800 dark:hover:text-slate-200 hover:underline"
              >
                개인정보처리방침
              </a>
              <span>·</span>
              <span className="text-slate-600 dark:text-slate-300">
                문의 :{' '}
                <a
                  href="mailto:mchedule4505@gmail.com"
                  className="font-medium text-orange-600 dark:text-orange-400 hover:underline"
                >
                  mchedule4505@gmail.com
                </a>
              </span>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
};

import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';
import { motion } from 'motion/react';
import { prefetchRoute } from '../../utils/routePreload';

export interface SubContentMenuItem {
  path: string;
  label: string;
  shortLabel?: string;
}

export const SUB_CONTENT_MENU_ITEMS: SubContentMenuItem[] = [
  { path: '/', label: '스케줄러' },
  { path: '/character', label: '캐릭터 정보', shortLabel: '캐릭터' },
  { path: '/symbol', label: '심볼 계산기', shortLabel: '심볼' },
  { path: '/events', label: '이벤트', shortLabel: '이벤트' },
  { path: '/notices', label: '공지사항', shortLabel: '공지' },
];

export function navigateSpa(path: string) {
  const normalizedTarget = path === '/' ? '/' : path.replace(/\/$/, '');
  const current = window.location.pathname.toLowerCase().replace(/\/$/, '') || '/';
  const currentFull = `${current}${window.location.search}`;
  if (currentFull === normalizedTarget) return;
  window.history.pushState({}, '', normalizedTarget);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

interface SubContentNavProps {
  currentPath?: string;
}

export const SubContentNav: React.FC<SubContentNavProps> = ({ currentPath }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const normalizedPath = (
    currentPath ?? (typeof window !== 'undefined' ? window.location.pathname.toLowerCase().replace(/\/$/, '') || '/' : '/')
  );

  const activeItem = SUB_CONTENT_MENU_ITEMS.find((item) => item.path === normalizedPath) || SUB_CONTENT_MENU_ITEMS[0];

  useEffect(() => {
    if (!mobileOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [mobileOpen]);

  return (
    <nav aria-label="메케줄 주요 메뉴" className="flex items-center h-full titlebar-no-drag">
      {/* 구분선 */}
      <span className="h-4 w-px bg-th-border-panel mr-3 sm:mr-3.5 flex-shrink-0" />

      {/* 데스크톱 가로 메뉴 (선택된 항목 하단 주황색 가로 막대 + 부드러운 슬라이드 모션) */}
      <div className="hidden md:flex items-center h-full gap-4 lg:gap-5 flex-shrink-0">
        {SUB_CONTENT_MENU_ITEMS.map((item) => {
          const isActive = normalizedPath === item.path;
          return (
            <a
              key={item.path}
              href={item.path}
              onMouseEnter={() => prefetchRoute(item.path)}
              onFocus={() => prefetchRoute(item.path)}
              onTouchStart={() => prefetchRoute(item.path)}
              onClick={(e) => {
                e.preventDefault();
                navigateSpa(item.path);
              }}
              className={`relative h-full flex items-center text-[13px] lg:text-sm tracking-tight transition-colors whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'font-bold text-orange-600 dark:text-orange-400'
                  : 'font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span>{item.label}</span>
              {isActive && (
                <motion.span
                  layoutId="subNavActiveUnderline"
                  transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                  className="absolute left-0 right-0 bottom-0 h-[2.5px] rounded-t-full bg-orange-500"
                />
              )}
            </a>
          );
        })}
      </div>

      {/* 모바일/좁은 화면 드롭다운 메뉴 */}
      <div ref={dropdownRef} className="relative md:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="h-7 px-2 rounded-lg text-xs font-bold text-slate-800 dark:text-slate-100 hover:bg-th-pill-soft flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
          aria-expanded={mobileOpen}
          aria-label="메뉴 열기"
        >
          <span>{activeItem.shortLabel || activeItem.label}</span>
          <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${mobileOpen ? 'rotate-180' : ''}`} />
        </button>

        {mobileOpen && (
          <div className="absolute left-0 top-full mt-1.5 w-44 rounded-xl bg-th-panel border border-th-border-panel shadow-xl py-1.5 z-50">
            {SUB_CONTENT_MENU_ITEMS.map((item) => {
              const isActive = normalizedPath === item.path;
              return (
                <a
                  key={item.path}
                  href={item.path}
                  onMouseEnter={() => prefetchRoute(item.path)}
                  onFocus={() => prefetchRoute(item.path)}
                  onTouchStart={() => prefetchRoute(item.path)}
                  onClick={(e) => {
                    e.preventDefault();
                    setMobileOpen(false);
                    navigateSpa(item.path);
                  }}
                  className={`block px-3.5 py-2 text-[13px] transition-colors ${
                    isActive
                      ? 'font-bold text-orange-600 dark:text-orange-400'
                      : 'font-semibold text-slate-700 dark:text-slate-200 hover:bg-th-pill-soft'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
            <div className="my-1 border-t border-th-border-panel" />
            <a
              href="/guide"
              onMouseEnter={() => prefetchRoute('/guide')}
              onFocus={() => prefetchRoute('/guide')}
              onTouchStart={() => prefetchRoute('/guide')}
              onClick={(e) => {
                e.preventDefault();
                setMobileOpen(false);
                navigateSpa('/guide');
              }}
              className="block px-3.5 py-2 text-[13px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-th-pill-soft"
            >
              이용 가이드
            </a>
          </div>
        )}
      </div>
    </nav>
  );
};

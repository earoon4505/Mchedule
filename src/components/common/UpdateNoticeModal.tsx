import React, { useEffect } from 'react';
import { ClipboardList, Check, ExternalLink } from 'lucide-react';
import { UPDATE_SUMMARIES, markLatestUpdateVersionAsSeen } from './NoticeModal';
import { navigateSpa } from './SubContentNav';

interface UpdateNoticeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * 신규 업데이트 안내 전용 팝업 모달
 * - 기존 공지사항 모달에서 '업데이트' 탭만 분리하여 별도의 업데이트 팝업으로 제공
 * - 새 업데이트 버전(LATEST_UPDATE_VERSION) 최초 진입 시 1회 자동 노출
 */
export const UpdateNoticeModal: React.FC<UpdateNoticeModalProps> = ({ isOpen, onClose }) => {
  useEffect(() => {
    if (isOpen) {
      markLatestUpdateVersionAsSeen();
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      id="update-notice-modal-backdrop"
      className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        id="update-notice-modal"
        className="bg-th-canvas rounded-2xl max-w-lg w-full h-auto max-h-[82dvh] sm:max-h-[85vh] shadow-2xl border border-th-border-panel overflow-hidden flex flex-col animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 모달 상단 헤더 */}
        <div className="px-5 py-4 border-b border-th-border-panel flex items-center justify-between bg-th-panel flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-orange-500/10 dark:bg-orange-500/20 text-orange-600 dark:text-orange-400 flex items-center justify-center flex-shrink-0">
              <ClipboardList className="w-4 h-4" />
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white leading-tight">업데이트 안내</h2>
          </div>
        </div>

        {/* 최신 업데이트 본문 */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 min-h-0 text-sm leading-relaxed text-slate-700 dark:text-slate-200 no-scrollbar touch-pan-y overscroll-contain">
          {UPDATE_SUMMARIES[0] ? (
            <div className="p-4 rounded-xl bg-th-card border border-orange-300/80 dark:border-orange-500/40 shadow-xs space-y-2.5">
              <div className="flex items-center gap-2 pb-2 border-b border-th-border-card/80 flex-wrap">
                <span className="px-2 py-0.5 rounded-md text-xs font-extrabold border bg-orange-100/90 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 border-orange-200/80 dark:border-orange-900/60">
                  v{UPDATE_SUMMARIES[0].version}
                </span>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {UPDATE_SUMMARIES[0].date}
                </span>
              </div>

              <ul className="space-y-1.5 text-[13px] font-medium text-slate-800 dark:text-slate-100 leading-relaxed">
                {UPDATE_SUMMARIES[0].highlights.map((line, lineIdx) => (
                  <li key={lineIdx} className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500 flex-shrink-0 mt-[8px]" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              표시할 업데이트 내역이 없습니다.
            </div>
          )}
        </div>

        {/* 하단 버튼 영역 */}
        <div className="px-5 py-3.5 border-t border-th-border-panel bg-th-panel flex items-center justify-between gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={() => {
              onClose();
              navigateSpa('/notices');
            }}
            className="px-3 py-2 rounded-xl bg-th-pill-soft hover:bg-th-pill-hover border border-th-border-pill text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <span>공지사항 전체 보기</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>

          <button
            id="btn-confirm-update-notice"
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>확인</span>
          </button>
        </div>
      </div>
    </div>
  );
};

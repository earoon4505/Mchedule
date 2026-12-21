import React, { useEffect, useState } from 'react';
import { Megaphone, Check, AlertTriangle, ClipboardList } from 'lucide-react';

interface NoticeModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'notices' | 'updates';
}

export interface UpdateSummaryItem {
  version: string;
  date: string;
  highlights: React.ReactNode[];
}

/**
 * 공지사항 '업데이트' 탭에 노출되는 버전별 간략 요약 목록
 *
 * [주의 / 에이전트 필수 규칙]
 * - docs/changelogs/vX.X.X.md 패치노트는 기존과 동일하게 자율 작성·갱신합니다.
 * - 단, 아래 공지사항 업데이트 요약 목록은 절대 임의로 작성·수정하여 바로 업로드하지 말고,
 *   매번 초안을 사용자에게 먼저 검수받고 승인('오케이')을 받은 후에만 반영해야 합니다.
 * - 업데이트 내용 정리 시 앱 버전(App 버전 관련) 및 PiP 관련 내용은 작성하지 않고 제외합니다.
 */
export const UPDATE_SUMMARIES: UpdateSummaryItem[] = [
  {
    version: '1.3.1',
    date: '2026.12.21',
    highlights: [
      '설정에 화면 너비(표준 1440px / 넓게 1600px / 전체 폭) 선택 기능이 추가되었습니다.',
    ],
  },
  {
    version: '1.3.0',
    date: '2026.12.20',
    highlights: [
      '캐릭터 정보 페이지가 추가되었습니다.',
      '심볼 계산기 페이지가 추가되었습니다.',
      '이벤트 페이지가 추가되었습니다.',
      '공지사항 페이지가 추가되었습니다.',
      '캐릭터 카드 스케줄 뱃지의 가독성을 개선하였습니다.',
    ],
  },
  {
    version: '1.2.3',
    date: '2026.12.17',
    highlights: [
      <>
        <span className="font-bold text-slate-900 dark:text-white">챌린저스 월드</span> 캐릭터 보스 목록에 시즌 보스{' '}
        <span className="font-bold text-orange-600 dark:text-orange-400">&apos;힐데&apos;</span> 추가
      </>,
      <>
        <span className="font-bold text-slate-900 dark:text-white">챌린저스 월드</span> 캐릭터 보스 완료 기준{' '}
        <span className="font-bold text-blue-600 dark:text-blue-400">최대 13</span>,{' '}
        <span className="font-bold text-blue-600 dark:text-blue-400">기본값 13</span>으로 변경
      </>,
      '보스 카드 마우스 오버 시 내 수치 / 보스 수치 구분 개선',
      '선택된 캐릭터 카드 테두리 강조 개선',
    ],
  },
  {
    version: '1.2.2',
    date: '2026.11.30',
    highlights: [
      '공지사항 내 업데이트 내역 추가',
      '화면 테마 2종 추가',
      "'전체' 탭 섹션 펼침/접힘 상태 자동 저장",
      'API 등록 창 화면 및 발급 가이드 개선',
      "캐릭터 카드 '검은 마법사' 뱃지 표기 개선",
      '진행 현황 표시 기본값 변경',
    ],
  },
  {
    version: '1.2.1',
    date: '2026.10.27',
    highlights: [
      '보스 카드 포스 데미지 배율 계산 정확도 개선',
    ],
  },
  {
    version: '1.2.0',
    date: '2026.10.24',
    highlights: [
      '보스 및 일일·주간·커스텀 컨텐츠 카드 디자인 개편 (3열 배치 통일)',
      '보스 카드 마우스 오버 시 레벨·포스 데미지 배율 표시 추가',
    ],
  },
];

export const LATEST_UPDATE_VERSION = UPDATE_SUMMARIES[0]?.version || '';
export const LAST_SEEN_UPDATE_VERSION_KEY = 'mapleschedule_last_seen_update_version';

/**
 * 사용자가 마지막으로 확인한 업데이트 내역 버전 조회
 */
export function getLastSeenUpdateVersion(): string | null {
  try {
    return localStorage.getItem(LAST_SEEN_UPDATE_VERSION_KEY);
  } catch {
    return null;
  }
}

/**
 * 최신 업데이트 내역 버전을 확인 완료 상태로 저장
 * (버전 문자열 기준이므로 기존 버전의 문구 수정 시에는 재노출되지 않음)
 */
export function markLatestUpdateVersionAsSeen(): void {
  if (!LATEST_UPDATE_VERSION) return;
  try {
    localStorage.setItem(LAST_SEEN_UPDATE_VERSION_KEY, LATEST_UPDATE_VERSION);
  } catch {
    // ignore storage errors
  }
}

/**
 * 공지사항 팝업 모달
 * - API 버튼 왼쪽 확성기 아이콘 클릭 시 표시되는 공지사항 팝업
 * - [주의사항] 탭: 넥슨 Open API 데이터 제한 사항 및 월드리프/닉네임 변경 시 안내
 * - [업데이트] 탭: 세로 타임라인(세로 선 + 중앙 동그라미 + 날짜/버전 + 업데이트 요약) 표시
 */
export const NoticeModal: React.FC<NoticeModalProps> = ({ isOpen, onClose, initialTab = 'notices' }) => {
  const [activeTab, setActiveTab] = useState<'notices' | 'updates'>(initialTab);

  // 모달이 열릴 때 지정된 초기 탭으로 설정 (자동 업데이트 안내 시 'updates' 탭으로 열림)
  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      if (initialTab === 'updates') {
        markLatestUpdateVersionAsSeen();
      }
    }
  }, [isOpen, initialTab]);

  // ESC 키로 모달 닫기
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
      id="notice-modal-backdrop"
      className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        id="notice-modal"
        className="bg-th-canvas rounded-2xl max-w-lg w-full h-auto max-h-[82dvh] sm:h-[500px] sm:max-h-[90vh] shadow-2xl border border-th-border-panel overflow-hidden flex flex-col animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 모달 상단 헤더: 제목 '공지사항' */}
        <div className="px-5 py-4 border-b border-th-border-panel flex items-center bg-th-panel flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-orange-500/10 dark:bg-orange-500/20 text-orange-600 dark:text-orange-400 flex items-center justify-center flex-shrink-0">
              <Megaphone className="w-4 h-4" />
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">공지사항</h2>
          </div>
        </div>

        {/* 상단 탭 메뉴 (주의사항 / 업데이트) */}
        <div className="px-5 pt-2.5 pb-0 bg-th-panel border-b border-th-border-panel flex items-center gap-2 flex-shrink-0">
          <button
            id="btn-notice-tab-notices"
            type="button"
            onClick={() => setActiveTab('notices')}
            className={`pb-2.5 px-3 text-xs font-bold border-b-2 transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'notices'
                ? 'border-orange-500 text-orange-600 dark:text-orange-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>주의사항</span>
          </button>

          <button
            id="btn-notice-tab-updates"
            type="button"
            onClick={() => {
              setActiveTab('updates');
              markLatestUpdateVersionAsSeen();
            }}
            className={`pb-2.5 px-3 text-xs font-bold border-b-2 transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'updates'
                ? 'border-orange-500 text-orange-600 dark:text-orange-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>업데이트</span>
          </button>
        </div>

        {/* 본문 영역 (모바일/데스크톱 스크롤 지원) */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 min-h-0 text-sm leading-relaxed text-slate-700 dark:text-slate-200 no-scrollbar touch-pan-y overscroll-contain">
          {/* 1. 주의사항 탭 (기존 공지사항 내용 유지) */}
          {activeTab === 'notices' && (
            <div className="space-y-3.5 sm:space-y-4 animate-in fade-in duration-150">
              {/* 1번 주의사항 */}
              <div className="p-4 rounded-xl bg-th-card border border-th-border-card flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold text-xs flex-shrink-0 mt-0.5">
                  1
                </div>
                <div className="flex-1 text-slate-800 dark:text-slate-200 text-xs sm:text-sm font-medium leading-relaxed">
                  <div>
                    <span className="font-bold text-slate-900 dark:text-white">닉네임 변경</span>, <span className="font-bold text-slate-900 dark:text-white">월드 리프</span>를 동시에 진행할 경우 중간에 <span className="font-bold text-orange-600 dark:text-orange-400">새로고침</span>을 해주시기 바랍니다.
                  </div>
                  <div className="mt-1">
                    (<span className="font-bold text-orange-600 dark:text-orange-400">새로고침</span>을 하지 않았다면 캐릭터 삭제 후 재등록해 주시기 바랍니다.)
                  </div>
                </div>
              </div>

              {/* 2번 주의사항 */}
              <div className="p-4 rounded-xl bg-th-card border border-th-border-card flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center font-bold text-xs flex-shrink-0 mt-0.5">
                  2
                </div>
                <div className="flex-1 text-slate-800 dark:text-slate-200 text-xs sm:text-sm font-medium leading-relaxed">
                  <span className="font-bold text-slate-900 dark:text-white">월드 리프</span> 이전 기록들은 <span className="font-bold text-slate-900 dark:text-white">월드 리프</span> 이후 갱신되지 않습니다.
                </div>
              </div>

              {/* 3번 주의사항 */}
              <div className="p-4 rounded-xl bg-th-card border border-th-border-card flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold text-xs flex-shrink-0 mt-0.5">
                  3
                </div>
                <div className="flex-1 text-slate-800 dark:text-slate-200 text-xs sm:text-sm font-medium leading-relaxed">
                  <div>
                    <span className="font-bold text-slate-900 dark:text-white">몬스터파크</span> 클리어 기록은 <span className="font-bold text-slate-900 dark:text-white">해당 월드의 캐릭터가 등록</span>되어 있고, <span className="font-bold text-orange-600 dark:text-orange-400">오늘 접속한 이력</span>이 있어야 정상 반영됩니다.
                  </div>
                  <div className="mt-1 text-slate-500 dark:text-slate-400">
                    (오늘 접속하지 않은 캐릭터는 넥슨 API에서 최신 기록이 조회되지 않습니다.)
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. 업데이트 탭 (양 끝까지 이어지는 세로 선 + 카드 중앙 동그라미 마커 + 우측 버전/날짜/요약 카드) */}
          {activeTab === 'updates' && (
            <div className="animate-in fade-in duration-150">
              {UPDATE_SUMMARIES.length > 0 ? (
                <div className="relative pl-7 flex flex-col gap-4 before:content-[''] before:absolute before:left-[7px] before:top-0 before:bottom-0 before:w-0.5 before:rounded-full before:bg-th-border-strong">
                  {UPDATE_SUMMARIES.map((item, idx) => {
                    const isLatest = idx === 0;

                    return (
                      <div key={item.version} className="relative">
                        {/* 세로 선 위 동그라미 마커 (각 카드 정중앙 위치, 최신 버전은 펄스 강조) */}
                        <span className="absolute -left-7 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center z-10">
                          {isLatest && (
                            <span className="absolute w-3.5 h-3.5 rounded-full bg-orange-500/55 animate-[ping_2s_cubic-bezier(0,0,0.2,1)_infinite]" />
                          )}
                          <span
                            className={`relative w-3.5 h-3.5 rounded-full border-2 ring-2 ring-th-canvas shadow-xs ${
                              isLatest
                                ? 'bg-orange-500 border-orange-200 dark:border-orange-900'
                                : 'bg-slate-400 dark:bg-slate-500 border-th-card'
                            }`}
                          />
                        </span>

                        {/* 우측 업데이트 버전 · 날짜 · 내용 카드 */}
                        <div
                          className={`p-4 rounded-xl bg-th-card border space-y-2.5 ${
                            isLatest
                              ? 'border-orange-300/80 dark:border-orange-500/40 shadow-xs'
                              : 'border-th-border-card shadow-2xs'
                          }`}
                        >
                          <div className="flex items-center gap-2 pb-2.5 border-b border-th-border-card/80 flex-wrap">
                            <span
                              className={`px-2 py-0.5 rounded-md text-xs font-extrabold border ${
                                isLatest
                                  ? 'bg-orange-100/90 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 border-orange-200/80 dark:border-orange-900/60'
                                  : 'bg-th-pill-soft text-slate-600 dark:text-slate-300 border-th-border-pill'
                              }`}
                            >
                              v{item.version}
                            </span>
                            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                              {item.date}
                            </span>
                          </div>

                          <ul className="space-y-1.5 text-[13px] font-medium text-slate-800 dark:text-slate-100 leading-relaxed">
                            {item.highlights.map((line, lineIdx) => (
                              <li key={lineIdx} className="flex items-start gap-2">
                                <span className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500 flex-shrink-0 mt-[8px]" />
                                <span>{line}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                /* 검수 대기 중인 초기 상태: 타임라인 디자인 미리보기 구조 유지 */
                <div className="relative pl-6 py-1 before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-0.5 before:bg-th-border-strong">
                  <div className="relative">
                    <span className="absolute -left-6 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-orange-500 border-2 border-orange-200 dark:border-orange-900 ring-4 ring-th-canvas shadow-xs" />
                    <div className="p-4 rounded-xl bg-th-card border border-th-border-card shadow-2xs space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                          업데이트 준비 중
                        </span>
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-extrabold bg-th-pill-soft text-slate-600 dark:text-slate-300 border border-th-border-pill">
                          내역 대기
                        </span>
                      </div>
                      <p className="text-xs font-medium text-slate-600 dark:text-slate-300 leading-relaxed">
                        앞으로 진행되는 주요 업데이트 요약 내용이 이곳에 순차적으로 기록됩니다.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 하단 확인 버튼 */}
        <div className="px-5 py-3.5 border-t border-th-border-panel bg-th-panel flex justify-end flex-shrink-0">
          <button
            id="btn-confirm-notice"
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

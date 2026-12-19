import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { SubPageLayout } from '../components/common/SubPageHeader';
import { UPDATE_SUMMARIES, markLatestUpdateVersionAsSeen } from '../components/common/NoticeModal';

type NoticeTab = 'notices' | 'updates';

export const NoticesPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<NoticeTab>(() => {
    if (typeof window === 'undefined') return 'updates';
    const params = new URLSearchParams(window.location.search);
    return params.get('tab') === 'notices' ? 'notices' : 'updates';
  });

  useEffect(() => {
    document.title = '공지사항 - 메케줄';
    const params = new URLSearchParams(window.location.search);
    if (params.get('tab') === 'notices') {
      setActiveTab('notices');
    } else {
      setActiveTab('updates');
      markLatestUpdateVersionAsSeen();
    }
  }, []);

  return (
    <SubPageLayout currentPath="/notices">
      <div className="space-y-4">
        {/* 상단 페이지 제목 (다른 서브 페이지와 동일한 박스 없는 헤더) */}
        <div className="flex items-center justify-between gap-2 h-8 sm:h-9">
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            공지사항
          </h1>
        </div>

        {/* 본문 카드 (아케인심볼/어센틱심볼과 동일한 밑줄 전환 탭 포함) */}
        <section className="p-5 sm:p-6 rounded-2xl bg-th-card border border-th-border-card shadow-xs space-y-4">
          <div className="flex items-center gap-5 border-b border-th-border-panel">
            {([
              { id: 'updates', label: '업데이트' },
              { id: 'notices', label: '주의사항' },
            ] as const).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    if (tab.id === 'updates') {
                      markLatestUpdateVersionAsSeen();
                    }
                  }}
                  className={`relative pb-2.5 text-sm tracking-tight transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'font-bold text-orange-600 dark:text-orange-400'
                      : 'font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span>{tab.label}</span>
                  {active && (
                    <motion.span
                      layoutId="noticesTabUnderline"
                      transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                      className="absolute left-0 right-0 bottom-0 h-[2.5px] rounded-t-full bg-orange-500"
                    />
                  )}
                </button>
              );
            })}
          </div>
          {activeTab === 'notices' ? (
            <div className="space-y-3.5">
              {/* 1번 주의사항 */}
              <div className="p-4 sm:p-5 rounded-xl bg-th-panel border border-th-border-panel flex items-start gap-3.5">
                <div className="w-7 h-7 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold text-xs flex-shrink-0 mt-0.5">
                  1
                </div>
                <div className="flex-1 text-slate-800 dark:text-slate-200 text-xs sm:text-sm font-medium leading-relaxed">
                  <div>
                    <span className="font-bold text-slate-900 dark:text-white">닉네임 변경</span>,{' '}
                    <span className="font-bold text-slate-900 dark:text-white">월드 리프</span>를 동시에 진행할 경우 중간에{' '}
                    <span className="font-bold text-orange-600 dark:text-orange-400">새로고침</span>을 해주시기 바랍니다.
                  </div>
                  <div className="mt-1">
                    (<span className="font-bold text-orange-600 dark:text-orange-400">새로고침</span>을 하지 않았다면 캐릭터 삭제 후 재등록해 주시기 바랍니다.)
                  </div>
                </div>
              </div>

              {/* 2번 주의사항 */}
              <div className="p-4 sm:p-5 rounded-xl bg-th-panel border border-th-border-panel flex items-start gap-3.5">
                <div className="w-7 h-7 rounded-full bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center font-bold text-xs flex-shrink-0 mt-0.5">
                  2
                </div>
                <div className="flex-1 text-slate-800 dark:text-slate-200 text-xs sm:text-sm font-medium leading-relaxed">
                  <span className="font-bold text-slate-900 dark:text-white">월드 리프</span> 이전 기록들은{' '}
                  <span className="font-bold text-slate-900 dark:text-white">월드 리프</span> 이후 갱신되지 않습니다.
                </div>
              </div>

              {/* 3번 주의사항 */}
              <div className="p-4 sm:p-5 rounded-xl bg-th-panel border border-th-border-panel flex items-start gap-3.5">
                <div className="w-7 h-7 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold text-xs flex-shrink-0 mt-0.5">
                  3
                </div>
                <div className="flex-1 text-slate-800 dark:text-slate-200 text-xs sm:text-sm font-medium leading-relaxed">
                  <div>
                    <span className="font-bold text-slate-900 dark:text-white">몬스터파크</span> 클리어 기록은{' '}
                    <span className="font-bold text-slate-900 dark:text-white">해당 월드의 캐릭터가 등록</span>되어 있고,{' '}
                    <span className="font-bold text-orange-600 dark:text-orange-400">오늘 접속한 이력</span>이 있어야 정상 반영됩니다.
                  </div>
                  <div className="mt-1 text-slate-500 dark:text-slate-400">
                    (오늘 접속하지 않은 캐릭터는 넥슨 API에서 최신 기록이 조회되지 않습니다.)
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div>
              {UPDATE_SUMMARIES.length > 0 ? (
                <div className="relative pl-7 flex flex-col gap-4 before:content-[''] before:absolute before:left-[7px] before:top-0 before:bottom-0 before:w-0.5 before:rounded-full before:bg-th-border-strong">
                  {UPDATE_SUMMARIES.map((item, idx) => {
                    const isLatest = idx === 0;
                    return (
                      <div key={item.version} className="relative">
                        <span className="absolute -left-7 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center z-10">
                          {isLatest && (
                            <span className="absolute w-3.5 h-3.5 rounded-full bg-orange-500/55 animate-[ping_2s_cubic-bezier(0,0,0.2,1)_infinite]" />
                          )}
                          <span
                            className={`relative w-3.5 h-3.5 rounded-full border-2 ring-2 ring-th-card shadow-xs ${
                              isLatest
                                ? 'bg-orange-500 border-orange-200 dark:border-orange-900'
                                : 'bg-slate-400 dark:bg-slate-500 border-th-panel'
                            }`}
                          />
                        </span>

                        <div
                          className={`p-4 sm:p-5 rounded-xl bg-th-panel border space-y-2.5 ${
                            isLatest
                              ? 'border-orange-300/80 dark:border-orange-500/40 shadow-xs'
                              : 'border-th-border-panel shadow-2xs'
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
                <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
                  등록된 업데이트 내역이 없습니다.
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </SubPageLayout>
  );
};

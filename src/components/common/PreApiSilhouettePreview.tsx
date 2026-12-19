import React from 'react';
import {
  Key,
  BookOpen,
  Calendar,
  Crown,
  Flame,
  Sparkles,
  Coins,
  User,
  ChevronUp,
  Settings2,
  Star,
  SlidersHorizontal,
} from 'lucide-react';
import { APP_LOGO_SRC, onLogoError } from '../../utils/image';

interface PreApiActionProps {
  onOpenApiKeyModal?: () => void;
  onOpenApiGuideModal?: () => void;
}

/**
 * API 키 등록 전 좌측 캐릭터 사이드바에 표시되는 반투명 실루엣 프리뷰
 * - 로딩 스켈레톤으로 오해되지 않도록 깜빡임(animate-pulse) 없는 정적 실루엣으로 구성
 * - 실제 CharacterSidebar 카드(아바타·닉네임·레벨·월드·하단 3×2 뱃지)와 동일한 규격 유지
 * - 모바일(lg 미만)에서는 사이드바가 첫 화면이므로 중앙에 간결한 API 등록 안내 카드를 함께 표시
 */
export const CharacterListSilhouette: React.FC<PreApiActionProps> = ({
  onOpenApiKeyModal,
  onOpenApiGuideModal,
}) => {
  const ghostCards = [
    { id: 1, opacityClass: 'opacity-[0.62]', activeHint: true, nameW: 'w-20', metaW: 'w-24', badges: ['일일 보스', '주간 보스', '검은 마법사', '일일 컨텐츠', '주간 컨텐츠', '커스텀'] },
    { id: 2, opacityClass: 'opacity-[0.44]', activeHint: false, nameW: 'w-16', metaW: 'w-20', badges: ['일일 보스', '주간 보스', '검은 마법사', '일일 컨텐츠', '주간 컨텐츠', '커스텀'] },
    { id: 3, opacityClass: 'opacity-[0.28]', activeHint: false, nameW: 'w-22', metaW: 'w-24', badges: ['일일 보스', '주간 보스', '검은 마법사', '일일 컨텐츠', '주간 컨텐츠', '커스텀'] },
  ];

  return (
    <div className="relative min-h-[360px] lg:min-h-0">
      {/* 정적 반투명 캐릭터 카드 실루엣 */}
      <div
        aria-hidden="true"
        className="space-y-2.5 pointer-events-none select-none"
      >
        {ghostCards.map((card) => (
          <div
            key={card.id}
            className={`p-3 rounded-2xl border bg-th-card transition-none ${card.opacityClass} ${
              card.activeHint
                ? 'border-orange-400/70 ring-1 ring-orange-400/40'
                : 'border-th-border-card'
            }`}
          >
            {/* 상단 프로필 헤더 */}
            <div className="flex items-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-th-pill border border-th-border-pill flex items-center justify-center flex-shrink-0">
                <User className="w-6 h-6 text-slate-400/80 dark:text-slate-500/80" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <div className={`h-3.5 ${card.nameW} rounded-md bg-slate-300/75 dark:bg-slate-600/55`} />
                  <div className="h-4 w-10 rounded bg-th-pill border border-th-border-pill flex-shrink-0" />
                </div>
                <div className={`mt-2 h-2.5 ${card.metaW} rounded bg-slate-200/85 dark:bg-slate-700/60`} />
              </div>
            </div>

            {/* 하단 3×2 현황 뱃지 실루엣 */}
            <div className="mt-2.5 grid grid-cols-3 gap-1 text-[10px] tracking-tighter">
              {card.badges.map((label, idx) => {
                const toneClass =
                  idx === 0
                    ? 'bg-sky-100/70 dark:bg-sky-950/50 text-sky-700/70 dark:text-sky-400/60'
                    : idx === 1
                    ? 'bg-purple-100/70 dark:bg-purple-950/50 text-purple-700/70 dark:text-purple-400/60'
                    : idx === 2
                    ? 'bg-th-pill-soft text-slate-400/80 dark:text-slate-500/70'
                    : idx === 3
                    ? 'bg-amber-100/70 dark:bg-amber-950/50 text-amber-700/70 dark:text-amber-400/60'
                    : idx === 4
                    ? 'bg-rose-100/70 dark:bg-rose-950/50 text-rose-700/70 dark:text-rose-400/60'
                    : 'bg-th-pill-soft text-slate-400/80 dark:text-slate-500/70';

                return (
                  <div
                    key={label}
                    className={`flex items-center justify-center font-semibold py-1 px-0.5 rounded ${toneClass}`}
                  >
                    <span className="truncate">{label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* 모바일 전용: 실루엣 위 중앙 API 연동 안내 카드 (데스크톱은 중앙 스케줄러 영역에 표시) */}
      {(onOpenApiKeyModal || onOpenApiGuideModal) && (
        <div className="lg:hidden absolute inset-0 flex items-center justify-center p-2 bg-th-canvas/35 backdrop-blur-[1px]">
          <div className="w-full max-w-[300px] rounded-2xl bg-th-card/95 border border-th-border-card shadow-lg p-5 text-center space-y-3.5">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-orange-50 dark:bg-orange-950/40 border border-orange-200/80 dark:border-orange-900/50 flex items-center justify-center p-2 shadow-2xs">
              <img
                src={APP_LOGO_SRC}
                alt="메케줄"
                onError={onLogoError}
                className="w-full h-full object-contain"
              />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                NEXON Open API를 연동해 보세요
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                API 키를 등록하면 내 캐릭터와
                <br />
                일일·주간 스케줄이 자동으로 채워집니다.
              </p>
            </div>
            <div className="flex flex-col gap-2 pt-0.5">
              {onOpenApiKeyModal && (
                <button
                  type="button"
                  onClick={onOpenApiKeyModal}
                  className="w-full py-2.5 px-4 rounded-xl bg-orange-500 hover:bg-orange-600 active:bg-orange-700 text-white text-xs font-bold shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Key className="w-3.5 h-3.5" />
                  <span>API 키 등록하기</span>
                </button>
              )}
              {onOpenApiGuideModal && (
                <button
                  type="button"
                  onClick={onOpenApiGuideModal}
                  className="w-full py-2 px-4 rounded-xl bg-th-pill-soft hover:bg-th-pill-hover border border-th-border-pill text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5 text-orange-500" />
                  <span>API발급 방법</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * API 키 등록 전 중앙 스케줄러 영역에 표시되는 반투명 실루엣 프리뷰 + 안내 오버레이
 * - 실제 일일 컨텐츠 / 주간 보스 / 주간 컨텐츠 카드 규격을 그대로 미러링
 * - 정적(animate-pulse 미사용) 반투명 배경 위에 중앙 안내 카드만 선명하게 띄워 가독성 확보
 */
export const SchedulerSilhouettePreview: React.FC<PreApiActionProps> = ({
  onOpenApiKeyModal,
  onOpenApiGuideModal,
}) => {
  const dailyCardWidths = ['w-24', 'w-20', 'w-28', 'w-20', 'w-24', 'w-16'];
  const bossCardWidths = ['w-20', 'w-24', 'w-16', 'w-28', 'w-20', 'w-24'];

  return (
    <div className="relative flex-1 flex flex-col min-h-0 overflow-hidden bg-th-canvas">
      {/* 배경: 실제 스케줄러 레이아웃의 정적 반투명 실루엣 */}
      <div
        aria-hidden="true"
        className="flex-1 flex flex-col min-h-0 overflow-hidden pointer-events-none select-none"
      >
        {/* 중앙 카드 섹션 실루엣 */}
        <div className="flex-1 overflow-hidden px-4 sm:px-6 pt-5 sm:pt-6 pb-8 space-y-6">
          {/* 1. 일일 컨텐츠 섹션 실루엣 */}
          <div className="space-y-3.5 opacity-[0.48]">
            <div className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-th-card border border-th-border-card">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200/80 dark:border-amber-800/70 flex items-center justify-center text-amber-500/80">
                  <Calendar className="w-5 h-5" />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-slate-700 dark:text-slate-200">
                    일일 컨텐츠
                  </span>
                  <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-600/80 border border-amber-200/70 dark:border-amber-800/60">
                    - / -
                  </span>
                </div>
              </div>
              <div className="p-1.5 rounded-xl border border-th-border-card bg-th-pill-soft text-slate-400">
                <ChevronUp className="w-4 h-4" />
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center gap-2 px-0.5">
                <Sparkles className="w-4 h-4 text-amber-500/70" />
                <div className="h-3 w-32 rounded bg-slate-300/70 dark:bg-slate-600/50" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-3.5">
                {dailyCardWidths.map((widthClass, idx) => (
                  <div
                    key={idx}
                    className="h-[86px] p-3.5 rounded-2xl bg-th-card border border-th-border-card flex items-center gap-3"
                  >
                    <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-th-border-pill flex-shrink-0" />
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className={`h-3.5 ${widthClass} rounded-md bg-slate-300/75 dark:bg-slate-600/55`} />
                      <div className="h-2.5 w-14 rounded bg-slate-200/80 dark:bg-slate-700/55" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 2. 주간 보스 섹션 실루엣 */}
          <div className="space-y-3.5 opacity-[0.38]">
            <div className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-th-card border border-th-border-card">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200/80 dark:border-purple-900/50 flex items-center justify-center text-purple-600/75">
                  <Crown className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-700 dark:text-slate-200">
                      주간 보스
                    </span>
                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-purple-50 dark:bg-purple-950/40 text-purple-600/80 border border-purple-200/70 dark:border-purple-800/60">
                      - / -
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 mt-1 text-[11px] text-slate-400">
                    <Coins className="w-3.5 h-3.5 text-purple-500/65" />
                    <div className="h-2.5 w-28 rounded bg-slate-200/80 dark:bg-slate-700/55" />
                  </div>
                </div>
              </div>
              <div className="p-1.5 rounded-xl border border-th-border-card bg-th-pill-soft text-slate-400">
                <ChevronUp className="w-4 h-4" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-3.5">
              {bossCardWidths.map((widthClass, idx) => (
                <div
                  key={idx}
                  className="h-[86px] p-3.5 rounded-2xl bg-th-card border border-th-border-card flex items-center gap-3"
                >
                  <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-xl bg-purple-50/70 dark:bg-purple-950/30 border border-th-border-pill flex-shrink-0" />
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className={`h-3.5 ${widthClass} rounded-md bg-slate-300/75 dark:bg-slate-600/55`} />
                    <div className="flex items-center gap-1.5">
                      <div className="h-3.5 w-10 rounded bg-purple-100/70 dark:bg-purple-950/50" />
                      <div className="h-2.5 w-12 rounded bg-slate-200/80 dark:bg-slate-700/55" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 3. 주간 컨텐츠 섹션 실루엣 (하단 페이드용) */}
          <div className="space-y-3.5 opacity-[0.24]">
            <div className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-th-card border border-th-border-card">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-900/50 flex items-center justify-center text-rose-600/75">
                  <Flame className="w-5 h-5" />
                </div>
                <span className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  주간 컨텐츠
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 하단 및 중앙 가독성 확보용 은은한 그라데이션 스크림 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-th-canvas/10 via-th-canvas/45 to-th-canvas/90"
      />

      {/* 중앙 선명한 안내 카드 (API 연동 CTA) */}
      <div className="absolute inset-0 flex items-center justify-center p-6">
        <div className="w-full max-w-sm rounded-3xl bg-th-card/95 backdrop-blur-sm border border-th-border-card shadow-xl px-7 py-7 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-orange-50/90 dark:bg-orange-950/40 border border-orange-200/80 dark:border-orange-900/50 flex items-center justify-center mb-4 shadow-xs p-2.5">
            <img
              src={APP_LOGO_SRC}
              alt="메케줄"
              onError={onLogoError}
              className="w-full h-full object-contain"
            />
          </div>

          <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
            NEXON Open API를 연동해 보세요
          </h3>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            API 키를 등록하면 내 캐릭터와
            <br />
            일일·주간 스케줄이 자동으로 채워집니다.
          </p>

          <div className="mt-5 flex items-center justify-center gap-2">
            <button
              type="button"
              id="btn-pre-api-register"
              onClick={onOpenApiKeyModal}
              className="px-4 py-2.5 bg-orange-500 hover:bg-orange-600 active:bg-orange-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Key className="w-3.5 h-3.5" />
              <span>API 키 등록하기</span>
            </button>
            <button
              type="button"
              id="btn-pre-api-guide"
              onClick={onOpenApiGuideModal}
              className="px-4 py-2.5 bg-th-pill-soft hover:bg-th-pill-hover border border-th-border-pill text-slate-700 dark:text-slate-200 font-bold text-xs rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-orange-500" />
              <span>API발급 방법</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ProgressPanelSilhouetteProps {
  mode?: 'all' | 'common' | 'progress';
}

/**
 * API 키 등록 전 우측 진행 현황 / 계정 컨텐츠 패널에 표시되는 반투명 실루엣 프리뷰
 * - 실제 ProgressPanel 기본 노출 섹션(전체 달성률·일일 컨텐츠·주간 보스·결정석·계정 컨텐츠)과 동일 규격 유지
 * - 정적(animate-pulse 미사용) 반투명 처리로 로딩 중 오해 방지
 */
export const ProgressPanelSilhouette: React.FC<ProgressPanelSilhouetteProps> = ({
  mode = 'all',
}) => {
  const showProgress = mode === 'all' || mode === 'progress';
  const showCommon = mode === 'all' || mode === 'common';

  const commonGhostItems = [
    { id: 'mp', widthClass: 'w-20', toneClass: 'bg-amber-50/70 dark:bg-amber-950/30', opacityClass: 'opacity-[0.55]' },
    { id: 'epic1', widthClass: 'w-24', toneClass: 'bg-rose-50/70 dark:bg-rose-950/30', opacityClass: 'opacity-[0.42]' },
    { id: 'epic2', widthClass: 'w-18', toneClass: 'bg-rose-50/70 dark:bg-rose-950/30', opacityClass: 'opacity-[0.3]' },
  ];

  return (
    <div
      aria-hidden="true"
      className="px-4 pt-4 pb-5 space-y-3.5 pointer-events-none select-none"
    >
      {showProgress && (
        <>
          {/* 0. 상단 진행 현황 타이틀 및 즐겨찾기/편집 버튼 실루엣 */}
          <div className="flex items-center justify-between gap-2 pb-1 opacity-[0.58]">
            <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 tracking-tight truncate">
              진행 현황
            </h3>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <div className="w-7 h-7 rounded-xl bg-th-pill-soft border border-th-border-pill flex items-center justify-center">
                <Star className="w-3.5 h-3.5 text-amber-500/80 fill-amber-500/20" />
              </div>
              <div className="w-7 h-7 rounded-xl bg-th-pill-soft border border-th-border-pill flex items-center justify-center text-slate-500 dark:text-slate-400">
                <SlidersHorizontal className="w-3.5 h-3.5" />
              </div>
            </div>
          </div>

          {/* 1. 전체 달성률 원형 게이지 실루엣 */}
          <div className="p-4 rounded-2xl border bg-th-card border-th-border-card text-center opacity-[0.58]">
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-2">
              전체 달성률
            </p>
            <div className="relative w-28 h-28 mx-auto flex items-center justify-center my-1">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  className="stroke-th-pill"
                  strokeWidth="10"
                  fill="transparent"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  className="stroke-orange-400/50"
                  strokeWidth="10"
                  strokeDasharray="251.2"
                  strokeDashoffset="175"
                  strokeLinecap="round"
                  fill="transparent"
                />
              </svg>
              <div className="absolute flex flex-col items-center">
                <span className="text-2xl font-black font-mono text-slate-400 dark:text-slate-500">
                  -%
                </span>
              </div>
            </div>
          </div>

          {/* 2. 일일 컨텐츠 바 실루엣 */}
          <div className="space-y-1.5 opacity-[0.52]">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-300">
                <Calendar className="w-3.5 h-3.5 text-amber-500" />
                <span>일일 컨텐츠</span>
              </div>
              <span className="font-mono text-xs font-bold text-amber-600/80 dark:text-amber-400/80">
                -/-
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-th-pill overflow-hidden">
              <div className="h-full w-2/5 bg-amber-400/45 rounded-full" />
            </div>
          </div>

          {/* 3. 주간 보스 바 실루엣 */}
          <div className="space-y-1.5 opacity-[0.46]">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-300">
                <Crown className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                <span>주간 보스</span>
              </div>
              <span className="font-mono text-xs font-bold text-purple-600/80 dark:text-purple-400/80">
                -/-
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-th-pill overflow-hidden">
              <div className="h-full w-1/3 bg-purple-500/45 rounded-full" />
            </div>
          </div>

          {/* 4. 주간 보스 결정석 카드 실루엣 */}
          <div className="p-3 bg-purple-50/60 dark:bg-purple-950/20 rounded-2xl border border-purple-200/80 dark:border-purple-900/50 opacity-[0.46]">
            <div className="flex items-center justify-between text-xs font-bold text-purple-900 dark:text-purple-300">
              <div className="flex items-center gap-1.5 min-w-0">
                <Coins className="w-4 h-4 text-purple-600 dark:text-purple-400 flex-shrink-0" />
                <span className="truncate">주간 보스 결정석</span>
              </div>
              <div className="h-3.5 w-16 rounded bg-purple-200/80 dark:bg-purple-900/60 flex-shrink-0" />
            </div>
          </div>

          {/* 5. 검은 마법사 결정석 카드 실루엣 */}
          <div className="p-3 bg-black/85 rounded-2xl border border-red-600/70 opacity-[0.38]">
            <div className="flex items-center justify-between text-xs font-bold text-red-500/90">
              <div className="flex items-center gap-1.5 min-w-0">
                <Coins className="w-4 h-4 text-red-500/90 flex-shrink-0" />
                <span className="truncate">검은 마법사 결정석</span>
              </div>
              <div className="h-3.5 w-14 rounded bg-red-500/30 flex-shrink-0" />
            </div>
          </div>
        </>
      )}

      {showCommon && (
        <div className="space-y-2.5 pt-1">
          <div className="flex items-center justify-between opacity-[0.58]">
            <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200 text-sm">
              <span>계정 컨텐츠</span>
            </div>
            <div className="w-6 h-6 rounded-lg bg-th-pill-soft text-slate-500 flex items-center justify-center border border-th-border-pill">
              <Settings2 className="w-3.5 h-3.5" />
            </div>
          </div>

          <div className="space-y-2">
            {commonGhostItems.map((item) => (
              <div
                key={item.id}
                className={`p-3 rounded-2xl border bg-th-card border-th-border-card flex items-center justify-between ${item.opacityClass}`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1 mr-2">
                  <div className={`w-9 h-9 rounded-xl border border-th-border-pill flex-shrink-0 ${item.toneClass}`} />
                  <div className={`h-3.5 ${item.widthClass} rounded-md bg-slate-300/75 dark:bg-slate-600/55`} />
                </div>
                <div className="w-5 h-5 rounded-md border border-th-border-strong bg-th-card-hover dark:bg-th-pill-soft flex-shrink-0" />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

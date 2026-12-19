import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  Search,
  RotateCcw,
  AlertCircle,
  X,
  Users,
  Trophy,
  Heart,
} from 'lucide-react';
import { SubPageLayout } from '../components/common/SubPageHeader';
import {
  SYMBOL_REGIONS,
  SymbolCategory,
  SymbolRegionDef,
  calculateSymbolProgress,
  formatKoreanMeso,
  getRequiredSymbolsForNextLevel,
} from '../data/symbolData';
import {
  fetchPublicCharacterSymbolsLight,
  getSessionCharacterBundle,
  getSessionCharacterName,
  PublicCharacterBundle,
} from '../services/publicNexonApi';
import { getCharacterAvatarUrl, handleAvatarErrorWithFallback } from '../utils/image';
import { MapleIcon } from '../components/common/MapleIcon';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

type SymbolTabType = 'arcane' | 'authentic' | 'efficiency';

const AUTHENTIC_REGIONS: SymbolRegionDef[] = SYMBOL_REGIONS.filter(
  (r) =>
    r.category === 'authentic' ||
    r.category === 'grand_authentic' ||
    r.category === 'prime_authentic'
);

const BUDGET_PRESETS_EOK = [10, 30, 50, 100];

interface UpgradeStepItem {
  key: string;
  region: SymbolRegionDef;
  fromLevel: number;
  toLevel: number;
  ownedSymbols: number;
  requiredSymbols: number;
  cost: number;
  forceGain: number;
  statGain: number;
}

interface RegionInputState {
  currentLevel: number;
  currentGrowth: number;
  targetLevel: number;
  includeDaily: boolean;
  includeWeekly: boolean;
  extraDaily: number;
}

/**
 * 현재 레벨과 보유 성장치를 기준으로 목표 레벨 기본값을 계산합니다.
 * - 현재 성장치로 즉시 강화 가능한 최대 레벨이 현재 레벨보다 높으면 그 레벨
 * - 그렇지 않으면 다음 레벨(최대 레벨 제한)
 */
function getDefaultTargetLevel(
  category: SymbolCategory,
  currentLevel: number,
  currentGrowth: number,
  maxLevel: number
): number {
  if (currentLevel >= maxLevel) return maxLevel;
  if (currentLevel <= 0) return 1;

  let lv = currentLevel;
  let remaining = Math.max(0, currentGrowth);
  while (lv < maxLevel) {
    const req = getRequiredSymbolsForNextLevel(category, lv);
    if (req <= 0 || remaining < req) break;
    remaining -= req;
    lv += 1;
  }

  return lv > currentLevel ? lv : Math.min(maxLevel, currentLevel + 1);
}

function createInitialState(): Record<string, RegionInputState> {
  const map: Record<string, RegionInputState> = {};
  for (const r of SYMBOL_REGIONS) {
    map[r.id] = {
      currentLevel: 1,
      currentGrowth: 0,
      targetLevel: getDefaultTargetLevel(r.category, 1, 0, r.maxLevel),
      includeDaily: true,
      includeWeekly: r.weeklyYield > 0,
      extraDaily: 0,
    };
  }
  return map;
}

function formatKoreanNumberStr(val?: string): string {
  if (!val) return '-';
  const num = Number(String(val).replace(/,/g, ''));
  if (!Number.isFinite(num) || num <= 0) return String(val);
  const eok = Math.floor(num / 100000000);
  const man = Math.floor((num % 100000000) / 10000);
  if (eok > 0 && man > 0) return `${eok.toLocaleString()}억 ${man.toLocaleString()}만`;
  if (eok > 0) return `${eok.toLocaleString()}억`;
  if (man > 0) return `${man.toLocaleString()}만`;
  return num.toLocaleString();
}

function buildSymbolInputsFromBundle(bundle: PublicCharacterBundle): {
  inputs: Record<string, RegionInputState>;
  suggestedTab: 'arcane' | 'authentic' | null;
} {
  const symbols = Array.isArray(bundle.symbols?.symbol) ? bundle.symbols.symbol : [];
  const next = createInitialState();

  // 일단 모든 지역을 미보유(Lv.0)로 두고 API에 존재하는 심볼만 매핑
  for (const r of SYMBOL_REGIONS) {
    next[r.id].currentLevel = 0;
    next[r.id].currentGrowth = 0;
    next[r.id].targetLevel = 1;
  }

  let matchedArcane = 0;
  let matchedAuthentic = 0;

  for (const sym of symbols) {
    if (!sym?.symbol_name) continue;
    const matchedRegion = SYMBOL_REGIONS.find((r) =>
      r.apiKeywords.some((kw) => sym.symbol_name.includes(kw))
    );
    if (matchedRegion) {
      const currentLevel = Math.min(matchedRegion.maxLevel, Number(sym.symbol_level) || 1);
      const currentGrowth = Math.max(0, Number(sym.symbol_growth_count) || 0);
      next[matchedRegion.id] = {
        ...next[matchedRegion.id],
        currentLevel,
        currentGrowth,
        targetLevel: getDefaultTargetLevel(
          matchedRegion.category,
          currentLevel,
          currentGrowth,
          matchedRegion.maxLevel
        ),
      };
      if (matchedRegion.category === 'arcane') matchedArcane++;
      else matchedAuthentic++;
    }
  }

  return {
    inputs: next,
    suggestedTab: matchedArcane > 0 && matchedAuthentic === 0 ? 'arcane' : null,
  };
}

// 일시적 429/네트워크 지연으로 실제 심볼 아이콘이 지역 아이콘으로 영구 대체되지 않도록 2회 재시도 후 폴백합니다.
const SymbolRegionIcon: React.FC<{
  symbolIcon: string;
  fallbackIcon: string;
  name: string;
}> = ({ symbolIcon, fallbackIcon, name }) => {
  const [retryCount, setRetryCount] = useState(0);
  const [retryPending, setRetryPending] = useState(false);
  const [useFallback, setUseFallback] = useState(false);

  useEffect(() => {
    setRetryCount(0);
    setRetryPending(false);
    setUseFallback(false);
  }, [symbolIcon]);

  useEffect(() => {
    if (!retryPending || useFallback) return;
    const timer = window.setTimeout(() => {
      setRetryPending(false);
      setRetryCount((prev) => prev + 1);
    }, 600 * (retryCount + 1));
    return () => window.clearTimeout(timer);
  }, [retryPending, retryCount, useFallback]);

  const handleError = () => {
    if (retryCount < 2) {
      setRetryPending(true);
      return;
    }
    setUseFallback(true);
  };

  if (useFallback) {
    return <MapleIcon icon={fallbackIcon} name={name} className="w-full h-full object-contain" />;
  }

  const baseSrc = `/icons/${encodeURIComponent(symbolIcon)}`;
  const src = retryCount > 0 ? `${baseSrc}?retry=${retryCount}` : baseSrc;

  return (
    <img
      src={src}
      alt={`${name} 심볼`}
      draggable={false}
      onError={handleError}
      className="w-full h-full object-contain select-none pointer-events-none"
    />
  );
};

export const SymbolCalculatorPage: React.FC = () => {
  // 첫 프레임부터 URL/세션 캐시를 동기적으로 읽어 초기 빈 화면 깜빡임 제거
  const initialContext = useMemo(() => {
    if (typeof window === 'undefined') {
      return {
        targetName: '',
        cached: null as PublicCharacterBundle | null,
        inputs: createInitialState(),
        categoryTab: 'authentic' as 'arcane' | 'authentic',
        shouldFetch: false,
      };
    }
    const params = new URLSearchParams(window.location.search);
    const paramName = params.get('name')?.trim() || '';
    const sessionName = getSessionCharacterName();
    const targetName = paramName || sessionName;
    if (!targetName) {
      return {
        targetName: '',
        cached: null as PublicCharacterBundle | null,
        inputs: createInitialState(),
        categoryTab: 'authentic' as 'arcane' | 'authentic',
        shouldFetch: false,
      };
    }
    const cached = getSessionCharacterBundle(targetName);
    const hasSymbols = Boolean(cached && cached.symbols !== null && cached.symbols !== undefined);
    if (hasSymbols && cached) {
      const built = buildSymbolInputsFromBundle(cached);
      return {
        targetName,
        cached,
        inputs: built.inputs,
        categoryTab: built.suggestedTab ?? 'authentic',
        shouldFetch: false,
      };
    }
    return {
      targetName,
      cached: null as PublicCharacterBundle | null,
      inputs: createInitialState(),
      categoryTab: 'authentic' as 'arcane' | 'authentic',
      // 캐시가 없거나 만료된 경우 자동 호출하지 않고 사용자가 검색했을 때만 API를 조회합니다.
      shouldFetch: false,
    };
  }, []);

  const [categoryTab, setCategoryTab] = useState<SymbolTabType>(initialContext.categoryTab);
  const [budgetEokInput, setBudgetEokInput] = useState<string>('');
  const [inputs, setInputs] = useState<Record<string, RegionInputState>>(initialContext.inputs);
  const [nickname, setNickname] = useState(initialContext.targetName);
  const [loadedBundle, setLoadedBundle] = useState<PublicCharacterBundle | null>(initialContext.cached);
  const [isLoadingChar, setIsLoadingChar] = useState(initialContext.shouldFetch);
  const [charError, setCharError] = useState<string | null>(null);

  const applyBundleSymbols = (bundle: PublicCharacterBundle) => {
    setLoadedBundle(bundle);
    const built = buildSymbolInputsFromBundle(bundle);
    setInputs(built.inputs);
    if (built.suggestedTab) {
      setCategoryTab(built.suggestedTab);
    }
    setCharError(null);
  };

  const handleLoadFromCharacter = async (targetName: string, bypassCache = false) => {
    const trimmed = targetName.trim();
    if (!trimmed) return;
    setIsLoadingChar(true);
    setCharError(null);

    const res = await fetchPublicCharacterSymbolsLight(trimmed, { bypassCache });
    setIsLoadingChar(false);

    if (!res.success || !res.data) {
      setCharError(res.error || '캐릭터 심볼 정보를 불러오지 못했습니다.');
      return;
    }

    applyBundleSymbols(res.data);
  };

  useEffect(() => {
    document.title = '심볼 계산기 - 메케줄';
  }, []);

  const statMap = useMemo(() => {
    const map = new Map<string, string>();
    loadedBundle?.stat?.final_stat?.forEach((s) => {
      if (s.stat_name) map.set(s.stat_name, s.stat_value);
    });
    return map;
  }, [loadedBundle]);

  const combatPowerRaw = statMap.get('전투력');

  const visibleRegions = useMemo(() => {
    return SYMBOL_REGIONS.filter((r) =>
      categoryTab === 'arcane'
        ? r.category === 'arcane'
        : r.category === 'authentic' || r.category === 'grand_authentic' || r.category === 'prime_authentic'
    );
  }, [categoryTab]);

  const resultsByRegion = useMemo(() => {
    const out: Record<string, ReturnType<typeof calculateSymbolProgress>> = {};
    for (const r of visibleRegions) {
      const st = inputs[r.id];
      out[r.id] = calculateSymbolProgress(
        r,
        st.currentLevel,
        st.currentGrowth,
        st.targetLevel,
        st.includeDaily,
        st.includeWeekly,
        st.extraDaily
      );
    }
    return out;
  }, [visibleRegions, inputs]);

  const summary = useMemo(() => {
    let totalSymbols = 0;
    let totalMeso = 0;
    let maxDays = 0;
    let totalForce = 0;
    let totalStat = 0;

    for (const r of visibleRegions) {
      const res = resultsByRegion[r.id];
      if (!res) continue;
      totalSymbols += res.remainingSymbols;
      totalMeso += res.remainingMeso;
      totalForce += res.forceGain;
      totalStat += res.statGain;
      if (res.estimatedDays !== null && res.estimatedDays > maxDays) {
        maxDays = res.estimatedDays;
      }
    }

    let maxDateStr = '완료';
    if (totalSymbols > 0 && maxDays > 0) {
      const dt = new Date();
      dt.setDate(dt.getDate() + maxDays);
      maxDateStr = `${dt.getFullYear()}.${String(dt.getMonth() + 1).padStart(2, '0')}.${String(dt.getDate()).padStart(2, '0')}`;
    }

    return { totalSymbols, totalMeso, maxDays, maxDateStr, totalForce, totalStat };
  }, [visibleRegions, resultsByRegion]);

  // 메소 효율(어센틱 전용): 보유 심볼의 남은 모든 강화 레벨을 비용 저렴한 순으로 정렬
  const allAuthenticSteps = useMemo<UpgradeStepItem[]>(() => {
    const list: UpgradeStepItem[] = [];
    for (const region of AUTHENTIC_REGIONS) {
      const cur = inputs[region.id]?.currentLevel ?? 0;
      if (cur <= 0 || cur >= region.maxLevel) continue;
      // 동일 심볼의 보유 성장치를 낮은 강화 단계부터 순서대로 배분
      let remainingOwned = Math.max(0, inputs[region.id]?.currentGrowth ?? 0);
      for (let lv = cur; lv < region.maxLevel; lv++) {
        const req = getRequiredSymbolsForNextLevel(region.category, lv);
        const ownedForStep = Math.min(remainingOwned, req);
        remainingOwned = Math.max(0, remainingOwned - ownedForStep);
        list.push({
          key: `${region.id}_${lv}_${lv + 1}`,
          region,
          fromLevel: lv,
          toLevel: lv + 1,
          ownedSymbols: ownedForStep,
          requiredSymbols: req,
          cost: region.levelUpMesoCosts[lv - 1] || 0,
          forceGain: 10,
          statGain: region.category === 'grand_authentic' ? 0 : 200,
        });
      }
    }
    list.sort((a, b) => a.cost - b.cost || a.fromLevel - b.fromLevel);
    return list;
  }, [inputs]);

  const budgetMeso = useMemo(() => {
    const trimmed = budgetEokInput.trim();
    if (!trimmed) return null;
    const num = Number(trimmed);
    if (!Number.isFinite(num) || num <= 0) return null;
    return Math.round(num * 100000000);
  }, [budgetEokInput]);

  const sequenceSummary = useMemo(() => {
    let cumulative = 0;
    let totalForce = 0;
    let totalStat = 0;

    const rows = allAuthenticSteps.map((step) => {
      cumulative += step.cost;
      const withinBudget = budgetMeso === null || cumulative <= budgetMeso;
      if (withinBudget) {
        totalForce += step.forceGain;
        totalStat += step.statGain;
      }
      return {
        ...step,
        cumulativeCost: cumulative,
        withinBudget,
      };
    });

    const displayedRows = budgetMeso === null ? rows : rows.filter((r) => r.withinBudget);
    const totalCost = displayedRows.reduce((acc, r) => acc + r.cost, 0);

    return {
      rows: displayedRows,
      totalAvailableSteps: allAuthenticSteps.length,
      totalCost,
      totalForce,
      totalStat,
    };
  }, [allAuthenticSteps, budgetMeso]);

  const updateRegion = (id: string, patch: Partial<RegionInputState>) => {
    setInputs((prev) => ({
      ...prev,
      [id]: { ...prev[id], ...patch },
    }));
  };

  return (
    <SubPageLayout currentPath="/symbol">
      <div className="space-y-6">
        {/* 상단 검색 영역 (캐릭터 검색 페이지와 동일한 외곽 박스 없는 주황색 검색창) */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 h-8 sm:h-9">
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              심볼 계산기
            </h1>

            <button
              type="button"
              onClick={() => {
                setInputs(createInitialState());
                setBudgetEokInput('');
                setCharError(null);
              }}
              className="h-8 px-3 rounded-xl bg-th-card hover:bg-th-pill-hover border border-th-border-card text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>초기화</span>
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleLoadFromCharacter(nickname, true);
            }}
            className="flex flex-col sm:flex-row gap-2.5"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-orange-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="닉네임을 입력하면 내 심볼 레벨과 성장치를 불러옵니다"
                className="w-full h-11 pl-10 pr-9 rounded-xl bg-th-card border-2 border-orange-400 dark:border-orange-500 text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 transition-colors"
              />
              {nickname && (
                <button
                  type="button"
                  onClick={() => setNickname('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={isLoadingChar || !nickname.trim()}
              className="h-11 px-6 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors shadow-xs cursor-pointer flex-shrink-0"
            >
              <Search className="w-4 h-4" />
              <span>검색하기</span>
            </button>
          </form>

          {charError && (
            <div className="px-4 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{charError}</span>
            </div>
          )}
        </div>

        {/* 로딩 */}
        {isLoadingChar && (
          <div className="py-16 flex flex-col items-center justify-center gap-3 bg-th-card rounded-2xl border border-th-border-card">
            <LoadingSpinner />
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              캐릭터 심볼 정보를 불러오는 중입니다...
            </p>
          </div>
        )}

        {/* 본문 통합 대형 카드 박스 (캐릭터 검색 페이지와 동일 구조) */}
        {!isLoadingChar && (
          <section className="rounded-2xl bg-th-card border border-th-border-card shadow-xs overflow-hidden">
            {/* 캐릭터가 조회된 경우 캐릭터 검색 페이지와 동일한 프로필 상단 배너 표시 */}
            {loadedBundle && (
              <div className="p-5 sm:p-6 flex flex-col sm:flex-row items-center sm:items-stretch gap-5">
                <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl bg-th-pill-soft border border-th-border-pill flex items-center justify-center overflow-hidden flex-shrink-0">
                  <img
                    src={getCharacterAvatarUrl(loadedBundle.basic.character_image)}
                    alt={loadedBundle.basic.character_name}
                    draggable={false}
                    referrerPolicy="no-referrer"
                    onError={(e) => handleAvatarErrorWithFallback(e, loadedBundle.basic.character_image)}
                    className="w-full h-full object-contain scale-[2.65]"
                  />
                </div>

                <div className="flex-1 min-w-0 w-full flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6">
                  {/* 좌측: 닉네임·레벨(동일 폰트), 서버·직업·길드, 유니온·무릉·인기도 */}
                  <div className="min-w-0 flex flex-col justify-between gap-2.5">
                    <div className="space-y-3">
                      <div className="flex items-baseline gap-2.5 flex-wrap">
                        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                          {loadedBundle.basic.character_name}
                        </h2>
                        <span className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                          Lv.{loadedBundle.basic.character_level}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap text-sm font-medium text-slate-600 dark:text-slate-300">
                        <span>
                          {[
                            loadedBundle.basic.world_name,
                            loadedBundle.basic.character_class,
                            loadedBundle.basic.character_guild_name,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 flex-wrap text-xs pt-0.5">
                      {loadedBundle.union?.union_level ? (
                        <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                          <Users className="w-3.5 h-3.5" />
                          유니온 {loadedBundle.union.union_level.toLocaleString()}
                        </span>
                      ) : null}
                      {loadedBundle.dojang?.dojang_best_floor ? (
                        <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                          <Trophy className="w-3.5 h-3.5" />
                          무릉 {loadedBundle.dojang.dojang_best_floor}층
                        </span>
                      ) : null}
                      {loadedBundle.popularity !== null && (
                        <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                          <Heart className="w-3.5 h-3.5" />
                          인기도 {loadedBundle.popularity.toLocaleString()}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 중앙 영역: 전투력(확대) + 아래 아케인포스·어센틱포스 세로 줄맞춤 */}
                  {(combatPowerRaw || statMap.has('아케인포스') || statMap.has('어센틱포스')) && (
                    <div className="flex-1 flex items-center sm:justify-center sm:px-4">
                      <div className="flex flex-col items-start gap-3">
                        {combatPowerRaw && (
                          <div className="flex items-baseline gap-2.5 flex-wrap">
                            <span className="w-[72px] whitespace-nowrap flex-shrink-0 text-xs sm:text-[13px] font-bold text-slate-400 dark:text-slate-500">
                              전투력
                            </span>
                            <span className="text-2xl sm:text-3xl font-extrabold text-orange-600 dark:text-orange-400 tracking-tight">
                              {formatKoreanNumberStr(combatPowerRaw)}
                            </span>
                          </div>
                        )}
                        <div className="flex flex-col items-start gap-1">
                          <div className="flex items-baseline gap-2.5 text-xs sm:text-[13px]">
                            <span className="w-[72px] whitespace-nowrap flex-shrink-0 font-bold text-slate-400 dark:text-slate-500">
                              아케인포스
                            </span>
                            <strong className="font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                              {Number(statMap.get('아케인포스') || 0).toLocaleString()}
                            </strong>
                          </div>
                          <div className="flex items-baseline gap-2.5 text-xs sm:text-[13px]">
                            <span className="w-[72px] whitespace-nowrap flex-shrink-0 font-bold text-slate-400 dark:text-slate-500">
                              어센틱포스
                            </span>
                            <strong className="font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                              {Number(statMap.get('어센틱포스') || 0).toLocaleString()}
                            </strong>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 내부 심볼 계산기 본문 */}
            <div className={loadedBundle ? 'px-5 pb-5 sm:px-6 sm:pb-6 pt-0 space-y-4' : 'p-5 sm:p-6 space-y-4'}>
              {/* 아케인심볼 / 어센틱심볼 / 메소 효율 전환 탭 (외곽 박스 제거 + 부드러운 하단 슬라이드 모션) */}
              <div className="flex items-center gap-5 border-b border-th-border-panel">
                {([
                  { id: 'arcane', label: '아케인심볼' },
                  { id: 'authentic', label: '어센틱심볼' },
                  { id: 'efficiency', label: '메소 효율' },
                ] as const).map((tab) => {
                  const active = categoryTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setCategoryTab(tab.id)}
                      className={`relative pb-2.5 text-sm tracking-tight transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'font-bold text-orange-600 dark:text-orange-400'
                          : 'font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <span>{tab.label}</span>
                      {active && (
                        <motion.span
                          layoutId="symbolCategoryTabUnderline"
                          transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                          className="absolute left-0 right-0 bottom-0 h-[2.5px] rounded-t-full bg-orange-500"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {categoryTab !== 'efficiency' ? (
                <>
              {/* 종합 요약 3박스 (전체 목표 완료 예상 제거) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-xl bg-th-panel border border-th-border-panel space-y-1">
                  <span className="block text-[13px] font-extrabold tracking-tight text-slate-800 dark:text-slate-100">
                    총 필요 심볼
                  </span>
                  <p
                    className={`text-lg font-extrabold ${
                      summary.totalSymbols === 0
                        ? 'text-slate-400 dark:text-slate-500'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {summary.totalSymbols.toLocaleString()}개
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-th-panel border border-th-border-panel space-y-1">
                  <span className="block text-[13px] font-extrabold tracking-tight text-slate-800 dark:text-slate-100">
                    총 필요 메소
                  </span>
                  <p className="text-lg font-extrabold text-amber-700 dark:text-amber-400">
                    {formatKoreanMeso(summary.totalMeso)}
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-th-panel border border-th-border-panel space-y-1">
                  <span className="block text-[13px] font-extrabold tracking-tight text-slate-800 dark:text-slate-100">
                    총 상승 포스 / 주스탯
                  </span>
                  <p className="text-lg font-extrabold text-emerald-700 dark:text-emerald-400">
                    +{summary.totalForce}
                    {summary.totalStat > 0 ? ` / +${summary.totalStat.toLocaleString()}` : ''}
                  </p>
                </div>
              </div>

              {/* 지역별 1줄 리스트 */}
              <div className="rounded-xl bg-th-panel border border-th-border-panel overflow-hidden divide-y divide-th-border-card">
                {/* 데스크톱 컬럼 헤더 (가운데 정렬 · 크기 확대 · 굵게 · 열 간격 확장) */}
                <div className="hidden md:grid md:grid-cols-[minmax(145px,1.25fr)_minmax(112px,1fr)_minmax(112px,1fr)_minmax(108px,1.05fr)_minmax(96px,0.95fr)_minmax(136px,1.15fr)] md:gap-4 lg:gap-6 items-center px-4 py-3 bg-th-card/60 text-xs sm:text-[13px] font-extrabold tracking-tight text-slate-700 dark:text-slate-200 text-center">
                  <span>심볼</span>
                  <span>현재 레벨</span>
                  <span>목표 레벨</span>
                  <span>보유/필요</span>
                  <span>부족한 심볼</span>
                  <span>강화 비용</span>
                </div>

                {visibleRegions.map((region) => {
                  const st = inputs[region.id];
                  const res = resultsByRegion[region.id];
                  const isDone = res.remainingSymbols === 0 && res.remainingMeso === 0;
                  const isEnough = res.requiredSymbols > 0 && res.ownedSymbols >= res.requiredSymbols;
                  const ownedColorClass =
                    res.requiredSymbols === 0
                      ? 'text-slate-400 dark:text-slate-500'
                      : isEnough
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-sky-700 dark:text-sky-400';
                  const requiredColorClass =
                    res.requiredSymbols === 0
                      ? 'text-slate-400 dark:text-slate-500'
                      : 'text-slate-700 dark:text-slate-300';
                  // 부족한 심볼: 오류 느낌의 원색 red 대신 로즈 톤으로 경고성만 부드럽게 강조
                  const shortageColorClass =
                    isDone || res.remainingSymbols === 0
                      ? 'text-slate-400 dark:text-slate-500'
                      : 'text-rose-600 dark:text-rose-400';

                  return (
                    <div
                      key={region.id}
                      className="px-4 py-3 flex flex-col gap-2.5 md:grid md:grid-cols-[minmax(145px,1.25fr)_minmax(112px,1fr)_minmax(112px,1fr)_minmax(108px,1.05fr)_minmax(96px,0.95fr)_minmax(136px,1.15fr)] md:gap-4 lg:gap-6 md:items-center hover:bg-th-card/40 transition-colors"
                    >
                      {/* 심볼 아이콘 + 지역명 */}
                      <div className="flex items-center gap-3 min-w-0 md:pl-1">
                        <div className="w-9 h-9 flex items-center justify-center flex-shrink-0">
                          <SymbolRegionIcon
                            symbolIcon={region.symbolIcon}
                            fallbackIcon={region.icon}
                            name={region.name}
                          />
                        </div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">{region.name}</h3>
                      </div>

                      {/* 현재 레벨 / 목표 레벨 선택칸 (가독성 강화 · 열 가운데 배치) */}
                      <div className="grid grid-cols-2 gap-2 md:contents text-xs">
                        <div className="md:flex md:justify-center">
                          <label className="block md:hidden text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                            현재 레벨
                          </label>
                          <select
                            aria-label={`${region.name} 현재 레벨`}
                            value={st.currentLevel}
                            onChange={(e) => {
                              const lv = Number(e.target.value);
                              updateRegion(region.id, {
                                currentLevel: lv,
                                targetLevel: Math.max(lv, st.targetLevel),
                                currentGrowth: lv >= region.maxLevel ? 0 : st.currentGrowth,
                              });
                            }}
                            className="w-full md:max-w-[116px] h-9 px-2.5 rounded-lg bg-th-card border border-th-border-strong/70 hover:border-orange-400 focus:outline-none focus:border-orange-500 font-extrabold text-xs tracking-tight text-slate-900 dark:text-white cursor-pointer transition-colors"
                          >
                            <option value={0}>미보유</option>
                            {Array.from({ length: region.maxLevel }, (_, idx) => idx + 1).map((lv) => (
                              <option key={lv} value={lv}>
                                Lv.{lv} {lv === region.maxLevel ? '(MAX)' : ''}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="md:flex md:justify-center">
                          <label className="block md:hidden text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                            목표 레벨
                          </label>
                          <select
                            aria-label={`${region.name} 목표 레벨`}
                            value={st.targetLevel}
                            onChange={(e) => updateRegion(region.id, { targetLevel: Number(e.target.value) })}
                            className="w-full md:max-w-[116px] h-9 px-2.5 rounded-lg bg-th-card border border-th-border-strong/70 hover:border-orange-400 focus:outline-none focus:border-orange-500 font-extrabold text-xs tracking-tight text-slate-900 dark:text-white cursor-pointer transition-colors"
                          >
                            {Array.from({ length: region.maxLevel }, (_, idx) => idx + 1)
                              .filter((lv) => lv >= Math.max(1, st.currentLevel))
                              .map((lv) => (
                                <option key={lv} value={lv}>
                                  Lv.{lv} {lv === region.maxLevel ? '(MAX)' : ''}
                                </option>
                              ))}
                          </select>
                        </div>
                      </div>

                      {/* 모바일 보유/필요 · 부족한 심볼 · 강화 비용 */}
                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-th-border-card md:hidden text-xs tabular-nums">
                        <div>
                          <span className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-0.5">
                            보유/필요
                          </span>
                          <span className="font-extrabold whitespace-nowrap">
                            <span className={ownedColorClass}>{res.ownedSymbols.toLocaleString()}</span>
                            <span className="text-slate-400 dark:text-slate-500 mx-0.5">/</span>
                            <span className={requiredColorClass}>{res.requiredSymbols.toLocaleString()}</span>
                          </span>
                        </div>
                        <div className="text-center">
                          <span className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-0.5">
                            부족한 심볼
                          </span>
                          <span className={`font-extrabold whitespace-nowrap ${shortageColorClass}`}>
                            {res.remainingSymbols.toLocaleString()}개
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-0.5">
                            강화 비용
                          </span>
                          <span
                            className={`font-extrabold whitespace-nowrap ${
                              isDone ? 'text-slate-400 dark:text-slate-500' : 'text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {formatKoreanMeso(res.remainingMeso)}
                          </span>
                        </div>
                      </div>

                      {/* 데스크톱 보유/필요 (가운데 정렬) */}
                      <div className="hidden md:block text-center text-sm font-extrabold tabular-nums whitespace-nowrap">
                        <span className={ownedColorClass}>{res.ownedSymbols.toLocaleString()}</span>
                        <span className="text-slate-400 dark:text-slate-500 mx-0.5">/</span>
                        <span className={requiredColorClass}>{res.requiredSymbols.toLocaleString()}</span>
                      </div>

                      {/* 데스크톱 부족한 심볼 & 강화 비용 (가운데 정렬) */}
                      <div
                        className={`hidden md:block text-center text-sm font-extrabold tabular-nums whitespace-nowrap ${shortageColorClass}`}
                      >
                        {res.remainingSymbols.toLocaleString()}개
                      </div>
                      <div
                        className={`hidden md:block text-center text-sm font-extrabold tabular-nums whitespace-nowrap ${
                          isDone ? 'text-slate-400 dark:text-slate-500' : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {formatKoreanMeso(res.remainingMeso)}
                      </div>
                    </div>
                  );
                })}
              </div>
                </>
              ) : (
                <div className="space-y-4">
                  {/* 예산 필터 (전체 강화 순서) */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <label
                      htmlFor="symbol-efficiency-budget"
                      className="text-xs font-extrabold text-slate-700 dark:text-slate-200 whitespace-nowrap"
                    >
                      예산 (억)
                    </label>
                    <input
                      id="symbol-efficiency-budget"
                      type="number"
                      min={1}
                      step="any"
                      inputMode="decimal"
                      value={budgetEokInput}
                      onChange={(e) => setBudgetEokInput(e.target.value)}
                      placeholder="전체"
                      className="w-24 h-8 px-2.5 rounded-lg bg-th-panel border border-th-border-strong/70 focus:outline-none focus:border-orange-500 text-xs font-extrabold text-slate-900 dark:text-white tabular-nums"
                    />
                    <div className="flex items-center gap-1 flex-wrap">
                      {BUDGET_PRESETS_EOK.map((eok) => {
                        const active = Number(budgetEokInput) === eok;
                        return (
                          <button
                            key={eok}
                            type="button"
                            onClick={() => setBudgetEokInput(active ? '' : String(eok))}
                            className={`h-8 px-2.5 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer ${
                              active
                                ? 'bg-orange-500 text-white'
                                : 'bg-th-panel hover:bg-th-pill-hover text-slate-700 dark:text-slate-200 border border-th-border-card'
                            }`}
                          >
                            {eok}억
                          </button>
                        );
                      })}
                    </div>
                  </div>

                      {/* 전체 강화 순서 요약 3박스 */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="p-4 rounded-xl bg-th-panel border border-th-border-panel space-y-1">
                          <span className="block text-[13px] font-extrabold tracking-tight text-slate-800 dark:text-slate-100">
                            {budgetMeso !== null ? '예산 내 강화 횟수' : '전체 강화 횟수'}
                          </span>
                          <p className="text-lg font-extrabold text-orange-600 dark:text-orange-400">
                            {sequenceSummary.rows.length}회
                            {budgetMeso !== null && sequenceSummary.totalAvailableSteps > 0 && (
                              <span className="text-xs font-bold text-slate-400 dark:text-slate-500 ml-1.5">
                                / {sequenceSummary.totalAvailableSteps}회
                              </span>
                            )}
                          </p>
                        </div>
                        <div className="p-4 rounded-xl bg-th-panel border border-th-border-panel space-y-1">
                          <span className="block text-[13px] font-extrabold tracking-tight text-slate-800 dark:text-slate-100">
                            총 소요 메소
                          </span>
                          <p className="text-lg font-extrabold text-amber-700 dark:text-amber-400">
                            {formatKoreanMeso(sequenceSummary.totalCost)}
                          </p>
                        </div>
                        <div className="p-4 rounded-xl bg-th-panel border border-th-border-panel space-y-1">
                          <span className="block text-[13px] font-extrabold tracking-tight text-slate-800 dark:text-slate-100">
                            예상 상승 포스 / 주스탯
                          </span>
                          <p className="text-lg font-extrabold text-emerald-700 dark:text-emerald-400">
                            +{sequenceSummary.totalForce}
                            {sequenceSummary.totalStat > 0
                              ? ` / +${sequenceSummary.totalStat.toLocaleString()}`
                              : ''}
                          </p>
                        </div>
                      </div>

                      {sequenceSummary.rows.length === 0 ? (
                        <div className="p-10 rounded-xl bg-th-panel border border-th-border-panel text-center text-xs font-medium text-slate-500 dark:text-slate-400">
                          {budgetMeso !== null && allAuthenticSteps.length > 0
                            ? '입력하신 예산으로 진행 가능한 어센틱심볼 강화가 없습니다.'
                            : '강화 가능한 어센틱심볼이 없습니다.'}
                        </div>
                      ) : (
                        <div className="rounded-xl bg-th-panel border border-th-border-panel overflow-hidden divide-y divide-th-border-card">
                          <div className="hidden md:grid md:grid-cols-[72px_minmax(150px,1.25fr)_minmax(108px,0.95fr)_minmax(112px,1fr)_minmax(132px,1.1fr)_minmax(140px,1.15fr)] md:gap-4 lg:gap-5 items-center px-4 py-3 bg-th-card/60 text-xs sm:text-[13px] font-extrabold tracking-tight text-slate-700 dark:text-slate-200 text-center">
                            <span>순서</span>
                            <span>심볼</span>
                            <span>강화 레벨</span>
                            <span>보유/필요</span>
                            <span>강화 비용</span>
                            <span>누적 비용</span>
                          </div>

                          {sequenceSummary.rows.map((row, idx) => {
                            const orderNum = idx + 1;
                            const isEnough = row.requiredSymbols > 0 && row.ownedSymbols >= row.requiredSymbols;
                            const ownedColorClass = isEnough
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-sky-700 dark:text-sky-400';
                            return (
                              <div
                                key={row.key}
                                className="px-4 py-2.5 flex flex-col gap-2 md:grid md:grid-cols-[72px_minmax(150px,1.25fr)_minmax(108px,0.95fr)_minmax(112px,1fr)_minmax(132px,1.1fr)_minmax(140px,1.15fr)] md:gap-4 lg:gap-5 md:items-center hover:bg-th-card/40 transition-colors"
                              >
                                <div className="hidden md:flex md:justify-center">
                                  <span
                                    className={`inline-flex items-center justify-center min-w-[36px] h-7 px-2 rounded-lg text-xs font-extrabold tabular-nums ${
                                      orderNum === 1
                                        ? 'bg-orange-500 text-white'
                                        : orderNum <= 3
                                        ? 'bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300'
                                        : 'bg-th-card text-slate-600 dark:text-slate-300 border border-th-border-card'
                                    }`}
                                  >
                                    {orderNum}
                                  </span>
                                </div>

                                <div className="flex items-center justify-between gap-2 min-w-0">
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="w-8 h-8 flex items-center justify-center flex-shrink-0">
                                      <SymbolRegionIcon
                                        symbolIcon={row.region.symbolIcon}
                                        fallbackIcon={row.region.icon}
                                        name={row.region.name}
                                      />
                                    </div>
                                    <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                      {row.region.name}
                                    </span>
                                  </div>

                                  <span
                                    className={`md:hidden inline-flex items-center justify-center min-w-[34px] h-6 px-2 rounded-lg text-[11px] font-extrabold tabular-nums ${
                                      orderNum === 1
                                        ? 'bg-orange-500 text-white'
                                        : orderNum <= 3
                                        ? 'bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300'
                                        : 'bg-th-card text-slate-600 dark:text-slate-300 border border-th-border-card'
                                    }`}
                                  >
                                    {orderNum}번
                                  </span>
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-th-border-card md:hidden text-xs tabular-nums">
                                  <div>
                                    <span className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-0.5">
                                      강화 레벨
                                    </span>
                                    <span className="font-extrabold text-slate-900 dark:text-white whitespace-nowrap">
                                      Lv.{row.fromLevel} → {row.toLevel}
                                    </span>
                                  </div>
                                  <div className="text-right sm:text-center">
                                    <span className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-0.5">
                                      보유/필요
                                    </span>
                                    <span className="font-extrabold whitespace-nowrap">
                                      <span className={ownedColorClass}>{row.ownedSymbols.toLocaleString()}</span>
                                      <span className="text-slate-400 dark:text-slate-500 mx-0.5">/</span>
                                      <span className="text-slate-700 dark:text-slate-300">
                                        {row.requiredSymbols.toLocaleString()}
                                      </span>
                                    </span>
                                  </div>
                                  <div className="sm:text-center">
                                    <span className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-0.5">
                                      강화 비용
                                    </span>
                                    <span className="font-extrabold text-amber-700 dark:text-amber-400 whitespace-nowrap">
                                      {formatKoreanMeso(row.cost)}
                                    </span>
                                  </div>
                                  <div className="text-right">
                                    <span className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-0.5">
                                      누적 비용
                                    </span>
                                    <span className="font-extrabold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                      {formatKoreanMeso(row.cumulativeCost)}
                                    </span>
                                  </div>
                                </div>

                                <div className="hidden md:block text-center text-sm font-extrabold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                                  Lv.{row.fromLevel} → {row.toLevel}
                                </div>
                                <div className="hidden md:block text-center text-sm font-extrabold tabular-nums whitespace-nowrap">
                                  <span className={ownedColorClass}>{row.ownedSymbols.toLocaleString()}</span>
                                  <span className="text-slate-400 dark:text-slate-500 mx-0.5">/</span>
                                  <span className="text-slate-700 dark:text-slate-300">
                                    {row.requiredSymbols.toLocaleString()}
                                  </span>
                                </div>
                                <div className="hidden md:block text-center text-sm font-extrabold text-amber-700 dark:text-amber-400 tabular-nums whitespace-nowrap">
                                  {formatKoreanMeso(row.cost)}
                                </div>
                                <div className="hidden md:block text-center text-sm font-bold text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                                  {formatKoreanMeso(row.cumulativeCost)}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                </div>
              )}
            </div>
          </section>
        )}
      </div>
    </SubPageLayout>
  );
};

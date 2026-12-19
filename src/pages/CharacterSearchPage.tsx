import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion } from 'motion/react';
import {
  Search,
  Shield,
  Sparkles,
  AlertCircle,
  Trophy,
  Users,
  Heart,
  X,
  Key,
} from 'lucide-react';
import { SubPageLayout } from '../components/common/SubPageHeader';
import {
  fetchPublicCharacterAbility,
  fetchPublicCharacterCashBundle,
  fetchPublicCharacterCore,
  fetchPublicCharacterHexaBundle,
  getSessionCharacterBundle,
  getSessionCharacterName,
  updateCachedCharacterBundle,
  NexonAbilityLine,
  NexonAbilityPreset,
  NexonBeautyFaceInfo,
  NexonBeautyHairInfo,
  NexonBeautySkinInfo,
  NexonCashItemEquipment,
  NexonHexaStatCoreSlot,
  NexonItemAddOption,
  NexonItemEquipment,
  PublicCharacterBundle,
} from '../services/publicNexonApi';
import { getCharacterAvatarUrl, getProxyImageUrl, handleAvatarErrorWithFallback } from '../utils/image';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

type DetailTab = 'equipment' | 'cash' | 'symbols' | 'hexa' | 'stats';

function getGradeStyles(grade?: string) {
  switch (grade) {
    case '레전드리':
      return {
        border: 'border-emerald-400/80 dark:border-emerald-500/70',
        badge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
        text: 'text-emerald-600 dark:text-emerald-400',
      };
    case '유니크':
      return {
        border: 'border-amber-400/80 dark:border-amber-500/70',
        badge: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
        text: 'text-amber-600 dark:text-amber-400',
      };
    case '에픽':
      return {
        border: 'border-purple-400/80 dark:border-purple-500/70',
        badge: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30',
        text: 'text-purple-600 dark:text-purple-400',
      };
    case '레어':
      return {
        border: 'border-sky-400/80 dark:border-sky-500/70',
        badge: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
        text: 'text-sky-600 dark:text-sky-400',
      };
    default:
      return {
        border: 'border-th-border-card',
        badge: 'bg-th-pill-soft text-slate-500 dark:text-slate-400 border-th-border-pill',
        text: 'text-slate-500 dark:text-slate-400',
      };
  }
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

const OPTION_LABELS: Array<{ key: keyof NexonItemAddOption; label: string; suffix?: string }> = [
  { key: 'str', label: 'STR' },
  { key: 'dex', label: 'DEX' },
  { key: 'int', label: 'INT' },
  { key: 'luk', label: 'LUK' },
  { key: 'max_hp', label: '최대 HP' },
  { key: 'attack_power', label: '공격력' },
  { key: 'magic_power', label: '마력' },
  { key: 'boss_damage', label: '보스 데미지', suffix: '%' },
  { key: 'damage', label: '데미지', suffix: '%' },
  { key: 'all_stat', label: '올스탯', suffix: '%' },
];

function scoreBossAbilityPreset(preset?: NexonAbilityPreset | null): number {
  if (!preset?.ability_info?.length) return -9999;

  const gradeBonus = (g?: string) => {
    switch (g) {
      case '레전드리': return 400;
      case '유니크': return 150;
      case '에픽': return 40;
      case '레어': return 10;
      default: return 0;
    }
  };

  let score = gradeBonus(preset.ability_preset_grade);
  for (const line of preset.ability_info) {
    const val = line.ability_value || '';
    const numMatch = val.match(/(\d+(?:\.\d+)?)/);
    const num = numMatch ? Number(numMatch[1]) : 0;

    score += gradeBonus(line.ability_grade) * 0.2;

    if (val.includes('드롭') || val.includes('메소')) {
      score -= 30;
    } else if (val.includes('패시브 스킬')) {
      score += 550 + num * 50;
    } else if (val.includes('보스 몬스터')) {
      score += 520 + num * 12;
    } else if (val.includes('재사용 대기시간')) {
      score += 500 + num * 12;
    } else if (val.includes('공격 속도')) {
      score += 480;
    } else if (val.includes('버프')) {
      score += 380 + num * 6;
    } else if (val.includes('상태 이상')) {
      score += 360 + num * 15;
    } else if (val.includes('크리티컬 확률')) {
      score += 330 + num * 6;
    } else if (val.includes('공격력') || val.includes('마력')) {
      score += 180 + num * 4;
    } else if (
      val.includes('모든 능력치') ||
      val.includes('STR') ||
      val.includes('DEX') ||
      val.includes('INT') ||
      val.includes('LUK') ||
      val.includes('HP')
    ) {
      score += 90 + num;
    }
  }
  return score;
}

export const CharacterSearchPage: React.FC = () => {
  // 첫 프레임부터 URL/세션 캐시를 동기적으로 읽어 빈 화면 깜빡임 제거
  const initialContext = useMemo(() => {
    if (typeof window === 'undefined') {
      return { targetName: '', cached: null as PublicCharacterBundle | null, shouldFetch: false };
    }
    const params = new URLSearchParams(window.location.search);
    const paramName = params.get('name')?.trim() || '';
    const sessionName = getSessionCharacterName();
    const targetName = paramName || sessionName;
    if (!targetName) {
      return { targetName: '', cached: null as PublicCharacterBundle | null, shouldFetch: false };
    }
    const cached = getSessionCharacterBundle(targetName);
    const hasCoreData = Boolean(cached && cached.equipment !== null && cached.equipment !== undefined);
    // 심볼 계산기에서 방금 조회한 유효 캐시(부분 데이터)가 있을 때만 캐릭터 정보와 연동을 유지하기 위해 나머지 데이터를 이어서 조회합니다.
    // 단순 페이지 진입이나 캐시 만료 시에는 자동 호출하지 않고 사용자가 검색했을 때만 API를 호출합니다.
    const hasPartialFromSymbolSearch = Boolean(cached && !hasCoreData);
    return {
      targetName,
      cached: hasCoreData ? cached : null,
      shouldFetch: hasPartialFromSymbolSearch,
    };
  }, []);

  const [query, setQuery] = useState(initialContext.targetName);
  const [isLoading, setIsLoading] = useState(initialContext.shouldFetch);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsApiKey, setNeedsApiKey] = useState(false);
  const [bundle, setBundle] = useState<PublicCharacterBundle | null>(initialContext.cached);
  const [activeTab, setActiveTab] = useState<DetailTab>('equipment');
  const [selectedAbilityPreset, setSelectedAbilityPreset] = useState<1 | 2 | 3>(1);
  const [selectedItem, setSelectedItem] = useState<NexonItemEquipment | null>(null);
  const [selectedCashItem, setSelectedCashItem] = useState<NexonCashItemEquipment | null>(null);
  const [selectedCashPreset, setSelectedCashPreset] = useState<'base' | 1 | 2 | 3>('base');
  const [showAdditionalLook, setShowAdditionalLook] = useState(false);
  const [tabLoading, setTabLoading] = useState<{ cash?: boolean; hexa?: boolean; ability?: boolean }>({});
  const [tabError, setTabError] = useState<{ cash?: string; hexa?: string; ability?: string }>({});
  const activeOcidRef = useRef<string | null>(initialContext.cached?.ocid ?? null);

  useEffect(() => {
    activeOcidRef.current = bundle?.ocid ?? null;
  }, [bundle?.ocid]);

  const runSearch = async (targetName: string, bypassCache = false) => {
    const trimmed = targetName.trim();
    if (!trimmed) return;
    setIsLoading(true);
    setErrorMsg(null);
    setNeedsApiKey(false);
    setSelectedItem(null);
    setSelectedCashItem(null);
    setShowAdditionalLook(false);
    setTabLoading({});
    setTabError({});

    const res = await fetchPublicCharacterCore(trimmed, { bypassCache });
    setIsLoading(false);

    if (!res.success || !res.data) {
      setBundle(null);
      setErrorMsg(res.error || '캐릭터 정보를 불러오지 못했습니다.');
      setNeedsApiKey(!!res.needsApiKey);
      return;
    }

    setBundle(res.data);

    const nextUrl = `/character?name=${encodeURIComponent(res.data.basic.character_name)}`;
    if (window.location.pathname + window.location.search !== nextUrl) {
      window.history.replaceState({}, '', nextUrl);
    }
  };

  useEffect(() => {
    document.title = '캐릭터 정보 - 메케줄';
    if (initialContext.shouldFetch && initialContext.targetName) {
      runSearch(initialContext.targetName);
    }
  }, []);

  // 탭 최초 진입 시에만 해당 영역의 API를 지연 로드하고 캐시에 병합 (초기 호출 15회 -> 8회)
  useEffect(() => {
    if (!bundle?.ocid) return;
    const targetOcid = bundle.ocid;

    if (
      activeTab === 'cash' &&
      (bundle.cashEquipment === undefined || bundle.beauty === undefined) &&
      !tabLoading.cash &&
      !tabError.cash
    ) {
      setTabLoading((prev) => ({ ...prev, cash: true }));
      fetchPublicCharacterCashBundle(targetOcid).then((data) => {
        if (activeOcidRef.current !== targetOcid) return;
        setTabLoading((prev) => ({ ...prev, cash: false }));
        if (data.error) {
          setTabError((prev) => ({ ...prev, cash: data.error }));
          return;
        }
        setBundle((prev) => {
          if (!prev || prev.ocid !== targetOcid) return prev;
          const next = { ...prev, cashEquipment: data.cashEquipment, beauty: data.beauty };
          updateCachedCharacterBundle(next);
          return next;
        });
      });
    } else if (
      activeTab === 'hexa' &&
      (bundle.hexaMatrix === undefined || bundle.hexaStat === undefined || bundle.hexaSkills === undefined) &&
      !tabLoading.hexa &&
      !tabError.hexa
    ) {
      setTabLoading((prev) => ({ ...prev, hexa: true }));
      fetchPublicCharacterHexaBundle(targetOcid).then((data) => {
        if (activeOcidRef.current !== targetOcid) return;
        setTabLoading((prev) => ({ ...prev, hexa: false }));
        if (data.error) {
          setTabError((prev) => ({ ...prev, hexa: data.error }));
          return;
        }
        setBundle((prev) => {
          if (!prev || prev.ocid !== targetOcid) return prev;
          const next = {
            ...prev,
            hexaMatrix: data.hexaMatrix,
            hexaStat: data.hexaStat,
            hexaSkills: data.hexaSkills,
          };
          updateCachedCharacterBundle(next);
          return next;
        });
      });
    } else if (activeTab === 'stats' && bundle.ability === undefined && !tabLoading.ability && !tabError.ability) {
      setTabLoading((prev) => ({ ...prev, ability: true }));
      fetchPublicCharacterAbility(targetOcid).then((data) => {
        if (activeOcidRef.current !== targetOcid) return;
        setTabLoading((prev) => ({ ...prev, ability: false }));
        if (data.error) {
          setTabError((prev) => ({ ...prev, ability: data.error }));
          return;
        }
        setBundle((prev) => {
          if (!prev || prev.ocid !== targetOcid) return prev;
          const next = { ...prev, ability: data.ability };
          updateCachedCharacterBundle(next);
          return next;
        });
      });
    }
  }, [activeTab, bundle?.ocid]);

  const statMap = useMemo(() => {
    const map = new Map<string, string>();
    bundle?.stat?.final_stat?.forEach((s) => {
      if (s.stat_name) map.set(s.stat_name, s.stat_value);
    });
    return map;
  }, [bundle]);

  const combatPowerRaw = statMap.get('전투력');

  const abilityPresets = useMemo(() => {
    const ab = bundle?.ability;
    const list: Array<{ no: 1 | 2 | 3; grade?: string; info: NexonAbilityLine[]; score: number }> = [];
    const entries: Array<[1 | 2 | 3, NexonAbilityPreset | null | undefined]> = [
      [1, ab?.ability_preset_1],
      [2, ab?.ability_preset_2],
      [3, ab?.ability_preset_3],
    ];
    for (const [no, p] of entries) {
      if (p?.ability_info?.length) {
        list.push({
          no,
          grade: p.ability_preset_grade,
          info: p.ability_info,
          score: scoreBossAbilityPreset(p),
        });
      }
    }
    return list;
  }, [bundle]);

  const bestAbilityPresetNo = useMemo<1 | 2 | 3>(() => {
    if (abilityPresets.length === 0) return 1;
    const activeNo = bundle?.ability?.preset_no;
    let best = abilityPresets[0];
    for (const item of abilityPresets) {
      if (item.score > best.score || (item.score === best.score && item.no === activeNo)) {
        best = item;
      }
    }
    return best.no;
  }, [abilityPresets, bundle]);

  useEffect(() => {
    setSelectedAbilityPreset(bestAbilityPresetNo);
  }, [bestAbilityPresetNo, bundle?.ocid]);

  const displayedAbility = useMemo(() => {
    const matched = abilityPresets.find((p) => p.no === selectedAbilityPreset);
    if (matched) {
      return { grade: matched.grade, info: matched.info };
    }
    return {
      grade: bundle?.ability?.ability_grade,
      info: bundle?.ability?.ability_info || [],
    };
  }, [abilityPresets, selectedAbilityPreset, bundle]);

  const equipmentList = bundle?.equipment?.item_equipment || [];
  const symbolList = bundle?.symbols?.symbol || [];

  // 캐시 장비 프리셋 자동 선택 (현재 착용 프리셋에 항목이 있으면 우선 선택, 없으면 기본)
  useEffect(() => {
    const ce = bundle?.cashEquipment;
    if (!ce) {
      setSelectedCashPreset('base');
      return;
    }
    const activePreset = ce.preset_no;
    if (activePreset === 1 && ce.cash_item_equipment_preset_1?.length) {
      setSelectedCashPreset(1);
    } else if (activePreset === 2 && ce.cash_item_equipment_preset_2?.length) {
      setSelectedCashPreset(2);
    } else if (activePreset === 3 && ce.cash_item_equipment_preset_3?.length) {
      setSelectedCashPreset(3);
    } else {
      setSelectedCashPreset('base');
    }
  }, [bundle?.ocid, bundle?.cashEquipment]);

  const hasAdditionalLook = useMemo(() => {
    const b = bundle?.beauty;
    const ce = bundle?.cashEquipment;
    return Boolean(
      b?.additional_character_hair?.hair_name ||
      b?.additional_character_face?.face_name ||
      b?.additional_character_skin?.skin_name ||
      ce?.additional_cash_item_equipment_base?.length ||
      ce?.additional_cash_item_equipment_preset_1?.length ||
      ce?.additional_cash_item_equipment_preset_2?.length ||
      ce?.additional_cash_item_equipment_preset_3?.length
    );
  }, [bundle?.beauty, bundle?.cashEquipment]);

  const lookLabels = useMemo(() => {
    const cls =
      bundle?.basic?.character_class ||
      bundle?.cashEquipment?.character_class ||
      bundle?.beauty?.character_class ||
      '';
    if (cls.includes('제로')) {
      return { base: '알파', additional: '베타' };
    }
    if (cls.includes('엔젤릭버스터')) {
      return { base: '기본', additional: '드레스업' };
    }
    return { base: '기본 외형', additional: '추가 외형' };
  }, [bundle?.basic?.character_class, bundle?.cashEquipment?.character_class, bundle?.beauty?.character_class]);

  const displayedBeauty = useMemo<{
    hair: NexonBeautyHairInfo | null | undefined;
    face: NexonBeautyFaceInfo | null | undefined;
    skin: NexonBeautySkinInfo | null | undefined;
    skinNameFallback?: string | null;
  }>(() => {
    const b = bundle?.beauty;
    if (showAdditionalLook && hasAdditionalLook) {
      return {
        hair: b?.additional_character_hair,
        face: b?.additional_character_face,
        skin: b?.additional_character_skin,
      };
    }
    return {
      hair: b?.character_hair,
      face: b?.character_face,
      skin: b?.character_skin,
      skinNameFallback: b?.character_skin_name,
    };
  }, [bundle?.beauty, showAdditionalLook, hasAdditionalLook]);

  const displayedCashItems = useMemo<NexonCashItemEquipment[]>(() => {
    const ce = bundle?.cashEquipment;
    if (!ce) return [];
    const useAdd = showAdditionalLook && hasAdditionalLook;
    if (selectedCashPreset === 1) {
      return (useAdd ? ce.additional_cash_item_equipment_preset_1 : ce.cash_item_equipment_preset_1) || [];
    }
    if (selectedCashPreset === 2) {
      return (useAdd ? ce.additional_cash_item_equipment_preset_2 : ce.cash_item_equipment_preset_2) || [];
    }
    if (selectedCashPreset === 3) {
      return (useAdd ? ce.additional_cash_item_equipment_preset_3 : ce.cash_item_equipment_preset_3) || [];
    }
    return (useAdd ? ce.additional_cash_item_equipment_base : ce.cash_item_equipment_base) || [];
  }, [bundle?.cashEquipment, selectedCashPreset, showAdditionalLook, hasAdditionalLook]);

  const hexaStatCores = useMemo(() => {
    const hs = bundle?.hexaStat;
    if (!hs) return [] as Array<{ label: string; slot: NexonHexaStatCoreSlot }>;
    const items: Array<{ label: string; slot: NexonHexaStatCoreSlot }> = [];
    hs.character_hexa_stat_core?.forEach((slot) => {
      if (slot.main_stat_name) items.push({ label: 'HEXA 스탯 I', slot });
    });
    hs.character_hexa_stat_core_2?.forEach((slot) => {
      if (slot.main_stat_name) items.push({ label: 'HEXA 스탯 II', slot });
    });
    hs.character_hexa_stat_core_3?.forEach((slot) => {
      if (slot.main_stat_name) items.push({ label: 'HEXA 스탯 III', slot });
    });
    hs.character_hexa_stat_core_4?.forEach((slot) => {
      if (slot.main_stat_name) items.push({ label: 'HEXA 스탯 IV', slot });
    });
    return items;
  }, [bundle?.hexaStat]);

  const hexaCores = useMemo(() => {
    const list = bundle?.hexaMatrix?.character_hexa_core_equipment || [];
    const typeOrder: Record<string, number> = {
      '스킬 코어': 1,
      '마스터리 코어': 2,
      '강화 코어': 3,
      '공용 코어': 4,
    };
    return [...list].sort((a, b) => {
      const oa = typeOrder[a.hexa_core_type || ''] || 99;
      const ob = typeOrder[b.hexa_core_type || ''] || 99;
      if (oa !== ob) return oa - ob;
      return b.hexa_core_level - a.hexa_core_level;
    });
  }, [bundle?.hexaMatrix]);

  const hexaSkillIconMap = useMemo(() => {
    const exact = new Map<string, string>();
    const compact = new Map<string, string>();
    const entries: Array<{ key: string; icon: string }> = [];

    (bundle?.hexaSkills || []).forEach((sk) => {
      if (!sk?.skill_name || !sk?.skill_icon) return;
      const norm = sk.skill_name.trim().toLowerCase();
      const comp = norm.replace(/\s+/g, '');
      if (!exact.has(norm)) exact.set(norm, sk.skill_icon);
      if (!compact.has(comp)) compact.set(comp, sk.skill_icon);
      entries.push({ key: comp, icon: sk.skill_icon });
    });

    return { exact, compact, entries };
  }, [bundle?.hexaSkills]);

  const resolveHexaCoreIcon = (core: { hexa_core_name: string; linked_skill?: Array<{ hexa_skill_id?: string } | string> }): string | null => {
    const candidates: string[] = [];
    if (Array.isArray(core.linked_skill)) {
      for (const ls of core.linked_skill) {
        const name = typeof ls === 'string' ? ls : ls?.hexa_skill_id;
        if (name && name.trim()) candidates.push(name.trim());
      }
    }
    if (core.hexa_core_name?.trim()) {
      candidates.push(core.hexa_core_name.trim());
      // "강화" / "마스터리" 접미어 제거한 기본 스킬명 후보 추가
      const stripped = core.hexa_core_name.replace(/\s*(강화|마스터리|스킬|코어|VI)$/g, '').trim();
      if (stripped && stripped !== core.hexa_core_name.trim()) {
        candidates.push(stripped);
      }
    }

    for (const c of candidates) {
      const lower = c.toLowerCase();
      const exactHit = hexaSkillIconMap.exact.get(lower);
      if (exactHit) return exactHit;
      const comp = lower.replace(/\s+/g, '');
      const compHit = hexaSkillIconMap.compact.get(comp);
      if (compHit) return compHit;
    }

    // 부분 일치 폴백 (예: 코어명이 스킬명을 포함하거나 반대인 경우)
    for (const c of candidates) {
      const comp = c.toLowerCase().replace(/\s+/g, '');
      if (comp.length < 2) continue;
      const found = hexaSkillIconMap.entries.find(
        (e) => e.key.includes(comp) || comp.includes(e.key)
      );
      if (found) return found.icon;
    }

    return null;
  };

  const formatBeautyColor = (base?: string, mix?: string | null, rate?: string) => {
    if (!base) return '-';
    if (mix && rate && Number(rate) > 0) {
      const baseRate = 100 - Number(rate);
      return `${base} ${baseRate}% + ${mix} ${rate}%`;
    }
    return base;
  };

  return (
    <SubPageLayout currentPath="/character">
      <div className="space-y-6">
        {/* 상단 검색 영역 (외곽 박스 및 부가 설명 제거, 주황색 검색창 테두리) */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 h-8 sm:h-9">
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              캐릭터 정보
            </h1>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              runSearch(query, true);
            }}
            className="flex flex-col sm:flex-row gap-2.5"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-orange-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="메이플스토리 캐릭터 닉네임을 입력하세요"
                className="w-full h-11 pl-10 pr-9 rounded-xl bg-th-card border-2 border-orange-400 dark:border-orange-500 text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 transition-colors"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={isLoading || !query.trim()}
              className="h-11 px-6 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors shadow-xs cursor-pointer flex-shrink-0"
            >
              <Search className="w-4 h-4" />
              <span>검색하기</span>
            </button>
          </form>
        </div>

        {/* 로딩 */}
        {isLoading && (
          <div className="py-16 flex flex-col items-center justify-center gap-3 bg-th-card rounded-2xl border border-th-border-card">
            <LoadingSpinner />
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              캐릭터 정보와 장착 장비를 불러오는 중입니다...
            </p>
          </div>
        )}

        {/* 오류 / 서버 키 미설정 안내 */}
        {!isLoading && errorMsg && (
          <div className="p-6 rounded-2xl bg-th-card border border-rose-200 dark:border-rose-900/60 flex flex-col items-center text-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-500 flex items-center justify-center">
              {needsApiKey ? <Key className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
            </div>
            <div className="space-y-1 max-w-md">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                {needsApiKey ? '서버 공개 조회 키 설정이 필요합니다' : '캐릭터를 조회하지 못했습니다'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{errorMsg}</p>
            </div>
          </div>
        )}

        {/* 초기 미검색 안내 상태: 실제 검색 결과와 동일한 프로필·5탭 틀을 유지하고 각 영역 설명 표시 */}
        {!isLoading && !errorMsg && !bundle && (
          <div className="space-y-4">
            <section className="rounded-2xl bg-th-card border border-th-border-card shadow-xs overflow-hidden">
              {/* 프로필 영역 틀 */}
              <div className="p-5 sm:p-6 flex flex-col sm:flex-row items-center sm:items-stretch gap-5">
                <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl bg-th-pill-soft border border-dashed border-th-border-strong/70 flex flex-col items-center justify-center gap-1.5 text-slate-400 dark:text-slate-500 flex-shrink-0">
                  <Search className="w-6 h-6 opacity-70" />
                  <span className="text-[11px] font-semibold">캐릭터 이미지</span>
                </div>

                <div className="flex-1 min-w-0 w-full flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6">
                  {/* 좌측: 닉네임·레벨, 서버·직업·길드, 유니온·무릉·인기도 자리 */}
                  <div className="min-w-0 flex flex-col justify-between gap-2.5 text-center sm:text-left">
                    <div className="space-y-3">
                      <div className="flex items-baseline justify-center sm:justify-start gap-2.5 flex-wrap">
                        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
                          캐릭터를 검색해 보세요
                        </h2>
                        <span className="text-xl sm:text-2xl font-extrabold text-slate-300 dark:text-slate-600 tracking-tight">
                          Lv.-
                        </span>
                      </div>

                      <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap text-sm font-medium text-slate-500 dark:text-slate-400">
                        <span>월드 · 직업 · 길드 정보가 여기에 표시됩니다</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-center sm:justify-start gap-3 flex-wrap text-xs pt-0.5 text-slate-400 dark:text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" />
                        유니온 레벨
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Trophy className="w-3.5 h-3.5" />
                        무릉 최고 층
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Heart className="w-3.5 h-3.5" />
                        인기도
                      </span>
                    </div>
                  </div>

                  {/* 중앙 영역: 전투력 + 아케인/어센틱포스 세로 줄맞춤 자리 */}
                  <div className="flex-1 flex items-center sm:justify-center sm:px-4">
                    <div className="flex flex-col items-start gap-3">
                      <div className="flex items-baseline gap-2.5 flex-wrap">
                        <span className="w-[72px] whitespace-nowrap flex-shrink-0 text-xs sm:text-[13px] font-bold text-slate-400 dark:text-slate-500">
                          전투력
                        </span>
                        <span className="text-2xl sm:text-3xl font-extrabold text-slate-300 dark:text-slate-600 tracking-tight">
                          -
                        </span>
                      </div>
                      <div className="flex flex-col items-start gap-1">
                        <div className="flex items-baseline gap-2.5 text-xs sm:text-[13px]">
                          <span className="w-[72px] whitespace-nowrap flex-shrink-0 font-bold text-slate-400 dark:text-slate-500">
                            아케인포스
                          </span>
                          <strong className="font-bold text-slate-300 dark:text-slate-600 tabular-nums">
                            -
                          </strong>
                        </div>
                        <div className="flex items-baseline gap-2.5 text-xs sm:text-[13px]">
                          <span className="w-[72px] whitespace-nowrap flex-shrink-0 font-bold text-slate-400 dark:text-slate-500">
                            어센틱포스
                          </span>
                          <strong className="font-bold text-slate-300 dark:text-slate-600 tabular-nums">
                            -
                          </strong>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 검색 전에도 클릭 가능한 5개 상세 탭 안내 */}
              <div className="px-5 pb-5 sm:px-6 sm:pb-6 pt-0 space-y-4">
                <div className="flex items-center gap-5 border-b border-th-border-panel overflow-x-auto no-scrollbar">
                  {[
                    { id: 'equipment' as DetailTab, label: '장착 아이템' },
                    { id: 'cash' as DetailTab, label: '캐시' },
                    { id: 'symbols' as DetailTab, label: '심볼' },
                    { id: 'hexa' as DetailTab, label: 'HEXA' },
                    { id: 'stats' as DetailTab, label: '종합 스탯 · 어빌리티' },
                  ].map((tab) => {
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`relative pb-2.5 text-sm tracking-tight transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'font-bold text-orange-600 dark:text-orange-400'
                            : 'font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <span>{tab.label}</span>
                        {active && (
                          <motion.span
                            layoutId="characterPreviewTabUnderline"
                            transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                            className="absolute left-0 right-0 bottom-0 h-[2.5px] rounded-t-full bg-orange-500"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                {activeTab === 'equipment' && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="p-4 rounded-xl bg-th-panel border border-th-border-panel space-y-1.5">
                      <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                        <Shield className="w-4 h-4 text-orange-500 flex-shrink-0" />
                        <span>장비 목록 · 등급</span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        장착 중인 무기·방어구·장신구의 스타포스 수치와 잠재능력·에디셔널 등급을 테두리와 배지로 구분해 한눈에 보여줍니다.
                      </p>
                    </div>
                    <div className="p-4 rounded-xl bg-th-panel border border-th-border-panel space-y-1.5">
                      <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                        <Sparkles className="w-4 h-4 text-sky-500 flex-shrink-0" />
                        <span>상세 옵션 확인</span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        각 장비 카드를 클릭하면 기본·추가옵션·강화·스타포스 합산 스탯과 잠재능력, 소울 정보까지 상세 모달로 확인할 수 있습니다.
                      </p>
                    </div>
                    <div className="p-4 rounded-xl bg-th-panel border border-th-border-panel space-y-1.5">
                      <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                        <Trophy className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                        <span>칭호 정보</span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        캐릭터가 착용 중인 칭호 이름과 아이콘, 옵션 만료 여부를 장착 아이템 목록과 함께 정리해서 표시합니다.
                      </p>
                    </div>
                  </div>
                )}

                {activeTab === 'cash' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="p-4 rounded-xl bg-th-panel border border-th-border-panel space-y-1.5">
                      <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">헤어 · 성형 · 피부 외형</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        현재 적용된 헤어·성형·피부 이름과 믹스염색·컬러 비율을 확인할 수 있으며, 추가 외형이 있는 경우 전환 버튼으로 함께 볼 수 있습니다.
                      </p>
                    </div>
                    <div className="p-4 rounded-xl bg-th-panel border border-th-border-panel space-y-1.5">
                      <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">캐시 장비 프리셋</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        기본 코디와 1~3번 프리셋의 장착 캐시 아이템 목록을 탭으로 전환해 확인하고, 클릭 시 라벨·옵션·컬러링 프리즘 정보를 확인할 수 있습니다.
                      </p>
                    </div>
                  </div>
                )}

                {activeTab === 'symbols' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="p-4 rounded-xl bg-th-panel border border-th-border-panel space-y-1.5">
                      <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">보유 심볼 레벨 · 성장치</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        장착 중인 아케인·어센틱·그랜드·프라임 어센틱 심볼의 현재 레벨과 누적 성장치를 한눈에 정리해서 보여줍니다.
                      </p>
                    </div>
                    <div className="p-4 rounded-xl bg-th-panel border border-th-border-panel space-y-1.5">
                      <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">심볼 계산기 자동 연동</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        검색한 캐릭터의 심볼 정보는 상단 메뉴의 심볼 계산기·메소 효율 탭으로 바로 연동되어, 추가 입력 없이 남은 비용과 강화 순서를 계산할 수 있습니다.
                      </p>
                    </div>
                  </div>
                )}

                {activeTab === 'hexa' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="p-4 rounded-xl bg-th-panel border border-th-border-panel space-y-1.5">
                      <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">HEXA 스탯</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        활성화된 HEXA 스탯 코어의 메인·서브 스탯 종류와 강화 레벨을 슬롯별로 깔끔하게 정리해 표시합니다.
                      </p>
                    </div>
                    <div className="p-4 rounded-xl bg-th-panel border border-th-border-panel space-y-1.5">
                      <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">HEXA 코어 레벨</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        스킬 코어, 마스터리 코어, 강화 코어, 공용 코어의 이름과 현재 강화 레벨을 유형별로 구분해 확인할 수 있습니다.
                      </p>
                    </div>
                  </div>
                )}

                {activeTab === 'stats' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="p-4 rounded-xl bg-th-panel border border-th-border-panel space-y-1.5">
                      <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">주요 전투 스탯</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        보스 몬스터 공격 시 데미지, 방어율 무시, 크리티컬 데미지, 아이템 드롭률, 메소 획득량 등 핵심 전투 지표를 한곳에 모아 보여줍니다.
                      </p>
                    </div>
                    <div className="p-4 rounded-xl bg-th-panel border border-th-border-panel space-y-1.5">
                      <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">어빌리티 프리셋</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        현재 적용된 어빌리티 등급·옵션과 함께 1~3번 프리셋 구성을 버튼으로 전환하며 비교할 수 있습니다.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* 짧은 이용 및 데이터 갱신 안내 */}
            <div className="p-4 sm:p-5 rounded-2xl bg-th-card border border-th-border-card text-xs text-slate-500 dark:text-slate-400 leading-relaxed space-y-1">
              <p className="font-bold text-slate-700 dark:text-slate-200">조회 전 참고사항</p>
              <p>
                • 별도의 개인 넥슨 API 키 없이 닉네임 검색만으로 바로 조회할 수 있으며, 검색한 캐릭터는 심볼 계산기와 자동 연동됩니다.
              </p>
              <p>
                • 인게임 변경 사항은 채널 이동 또는 접속 종료 후 약 5~10분 뒤 반영되며, 장기간 미접속 상태인 캐릭터는 넥슨 Open API에서 조회되지 않을 수 있습니다.
              </p>
            </div>
          </div>
        )}

        {/* 검색 결과 본문: 큰 단일 프로필 박스 안에 프로필 + 탭 + 아이템/심볼/스탯 목록 통합 */}
        {!isLoading && bundle && (
          <section className="rounded-2xl bg-th-card border border-th-border-card shadow-xs overflow-hidden">
            {/* 캐릭터 프로필 상단 */}
            <div className="p-5 sm:p-6 flex flex-col sm:flex-row items-center sm:items-stretch gap-5">
              {/* 전신이 꽉 차도록 확대한 캐릭터 프로필 박스 */}
              <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl bg-th-pill-soft border border-th-border-pill flex items-center justify-center overflow-hidden flex-shrink-0">
                <img
                  src={getCharacterAvatarUrl(bundle.basic.character_image)}
                  alt={bundle.basic.character_name}
                  draggable={false}
                  referrerPolicy="no-referrer"
                  onError={(e) => handleAvatarErrorWithFallback(e, bundle.basic.character_image)}
                  className="w-full h-full object-contain scale-[2.65]"
                />
              </div>

              <div className="flex-1 min-w-0 w-full flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6">
                {/* 좌측: 닉네임·레벨(동일 폰트), 서버·직업·길드, 유니온·무릉·인기도 */}
                <div className="min-w-0 flex flex-col justify-between gap-2.5">
                  <div className="space-y-3">
                    <div className="flex items-baseline gap-2.5 flex-wrap">
                      <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                        {bundle.basic.character_name}
                      </h2>
                      <span className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                        Lv.{bundle.basic.character_level}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap text-sm font-medium text-slate-600 dark:text-slate-300">
                      <span>
                        {[
                          bundle.basic.world_name,
                          bundle.basic.character_class,
                          bundle.basic.character_guild_name,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 flex-wrap text-xs pt-0.5">
                    {bundle.union?.union_level ? (
                      <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                        <Users className="w-3.5 h-3.5" />
                        유니온 {bundle.union.union_level.toLocaleString()}
                      </span>
                    ) : null}
                    {bundle.dojang?.dojang_best_floor ? (
                      <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                        <Trophy className="w-3.5 h-3.5" />
                        무릉 {bundle.dojang.dojang_best_floor}층
                      </span>
                    ) : null}
                    {bundle.popularity !== null && (
                      <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                        <Heart className="w-3.5 h-3.5" />
                        인기도 {bundle.popularity.toLocaleString()}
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

            {/* 프로필 박스 내부 상세 탭 및 목록 */}
            <div className="px-5 pb-5 sm:px-6 sm:pb-6 pt-0 space-y-4">
              {/* 상세 서브 탭 (외곽 박스 제거 + 부드러운 하단 슬라이드 모션) */}
              <div className="flex items-center gap-5 border-b border-th-border-panel overflow-x-auto no-scrollbar">
                {[
                  { id: 'equipment' as DetailTab, label: '장착 아이템' },
                  { id: 'cash' as DetailTab, label: '캐시' },
                  { id: 'symbols' as DetailTab, label: '심볼' },
                  { id: 'hexa' as DetailTab, label: 'HEXA' },
                  { id: 'stats' as DetailTab, label: '종합 스탯 · 어빌리티' },
                ].map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`relative pb-2.5 text-sm tracking-tight transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'font-bold text-orange-600 dark:text-orange-400'
                          : 'font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <span>{tab.label}</span>
                      {active && (
                        <motion.span
                          layoutId="characterDetailTabUnderline"
                          transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                          className="absolute left-0 right-0 bottom-0 h-[2.5px] rounded-t-full bg-orange-500"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* 탭 1: 장착 아이템 */}
              {activeTab === 'equipment' && (
                <div>
                  {equipmentList.length === 0 ? (
                    <div className="p-10 rounded-xl bg-th-panel border border-th-border-panel text-center text-xs text-slate-500">
                      장착 중인 장비 정보가 없습니다.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {equipmentList.map((item, idx) => {
                        const potStyle = getGradeStyles(item.potential_option_grade);
                        const starCount = Number(item.starforce || 0);
                        return (
                          <button
                            key={`${item.item_equipment_slot}_${idx}`}
                            type="button"
                            onClick={() => setSelectedItem(item)}
                            className={`p-3.5 rounded-xl bg-th-panel border ${potStyle.border} hover:bg-th-card-hover text-left transition-all flex items-start gap-3 cursor-pointer`}
                          >
                            <div className="w-12 h-12 rounded-xl bg-th-card border border-th-border-card flex items-center justify-center flex-shrink-0 p-1.5">
                              {item.item_icon ? (
                                <img
                                  src={getProxyImageUrl(item.item_icon)}
                                  alt={item.item_name}
                                  className="w-full h-full object-contain"
                                />
                              ) : (
                                <Shield className="w-5 h-5 text-slate-400" />
                              )}
                            </div>

                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500">
                                  {item.item_equipment_slot}
                                </span>
                                {starCount > 0 && (
                                  <span className="text-[10px] font-extrabold text-amber-500">
                                    ★{starCount}
                                  </span>
                                )}
                              </div>

                              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {item.item_name}
                                {Number(item.scroll_upgrade || 0) > 0 ? ` (+${item.scroll_upgrade})` : ''}
                              </p>

                              {(item.potential_option_1 || item.potential_option_2 || item.potential_option_3) && (
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                  {[item.potential_option_1, item.potential_option_2, item.potential_option_3]
                                    .filter(Boolean)
                                    .join(' / ')}
                                </p>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* 탭 1-2: 캐시 장비 · 헤어 · 성형 · 피부 */}
              {activeTab === 'cash' && tabLoading.cash && (
                <div className="py-14 flex flex-col items-center justify-center gap-3 rounded-xl bg-th-panel border border-th-border-panel">
                  <LoadingSpinner />
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">캐시 · 외형 정보를 불러오는 중입니다...</p>
                </div>
              )}
              {activeTab === 'cash' && !tabLoading.cash && tabError.cash && (
                <div className="p-6 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 text-center text-xs text-rose-700 dark:text-rose-300">
                  {tabError.cash}
                </div>
              )}
              {activeTab === 'cash' && !tabLoading.cash && !tabError.cash && (
                <div className="space-y-5">
                  {hasAdditionalLook && (
                    <div className="flex items-center gap-1 bg-th-panel p-1 rounded-xl border border-th-border-panel w-fit">
                      {([
                        { id: false, label: lookLabels.base },
                        { id: true, label: lookLabels.additional },
                      ] as const).map((opt) => {
                        const active = showAdditionalLook === opt.id;
                        return (
                          <button
                            key={String(opt.id)}
                            type="button"
                            onClick={() => setShowAdditionalLook(opt.id)}
                            className={`relative px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                              active
                                ? 'text-white'
                                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="cashLookModePill"
                                transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                                className="absolute inset-0 rounded-lg bg-orange-500 shadow-2xs"
                              />
                            )}
                            <span className="relative z-10">{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* 헤어 · 성형 · 피부 */}
                  <div className="space-y-2.5">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">헤어 · 성형 · 피부</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="p-4 rounded-xl bg-th-panel border border-th-border-panel space-y-1">
                        <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">헤어</span>
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {displayedBeauty.hair?.hair_name || '-'}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {formatBeautyColor(
                            displayedBeauty.hair?.base_color,
                            displayedBeauty.hair?.mix_color,
                            displayedBeauty.hair?.mix_rate
                          )}
                        </p>
                      </div>

                      <div className="p-4 rounded-xl bg-th-panel border border-th-border-panel space-y-1">
                        <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">성형</span>
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {displayedBeauty.face?.face_name || '-'}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {formatBeautyColor(
                            displayedBeauty.face?.base_color,
                            displayedBeauty.face?.mix_color,
                            displayedBeauty.face?.mix_rate
                          )}
                        </p>
                      </div>

                      <div className="p-4 rounded-xl bg-th-panel border border-th-border-panel space-y-1">
                        <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">피부</span>
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {displayedBeauty.skin?.skin_name || displayedBeauty.skinNameFallback || '-'}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {displayedBeauty.skin?.color_style
                            ? displayedBeauty.skin.color_style
                            : displayedBeauty.skin?.hue != null
                              ? `색조 ${displayedBeauty.skin.hue} · 채도 ${displayedBeauty.skin.saturation ?? 0} · 명도 ${displayedBeauty.skin.brightness ?? 0}`
                              : '기본 피부톤'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* 장착 캐시 장비 */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">장착 캐시 장비</h3>
                      <div className="flex items-center gap-1 bg-th-panel p-0.5 rounded-lg border border-th-border-panel">
                        {([
                          { id: 'base', label: '기본' },
                          { id: 1, label: '프리셋 1' },
                          { id: 2, label: '프리셋 2' },
                          { id: 3, label: '프리셋 3' },
                        ] as const).map((p) => {
                          const isSel = selectedCashPreset === p.id;
                          return (
                            <button
                              key={String(p.id)}
                              type="button"
                              onClick={() => setSelectedCashPreset(p.id)}
                              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                                isSel
                                  ? 'bg-orange-500 text-white shadow-2xs'
                                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                              }`}
                            >
                              {p.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {displayedCashItems.length === 0 ? (
                      <div className="p-10 rounded-xl bg-th-panel border border-th-border-panel text-center text-xs text-slate-500">
                        해당 프리셋에 장착된 캐시 장비 정보가 없습니다.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {displayedCashItems.map((item, idx) => (
                          <button
                            key={`${item.cash_item_equipment_slot || item.cash_item_name}_${idx}`}
                            type="button"
                            onClick={() => setSelectedCashItem(item)}
                            className="p-3.5 rounded-xl bg-th-panel border border-th-border-panel hover:border-orange-300 dark:hover:border-orange-700/80 hover:bg-th-card-hover text-left transition-all flex items-start gap-3 cursor-pointer"
                          >
                            <div className="w-12 h-12 rounded-xl bg-th-card border border-th-border-card flex items-center justify-center flex-shrink-0 p-1.5">
                              {item.cash_item_icon ? (
                                <img
                                  src={getProxyImageUrl(item.cash_item_icon)}
                                  alt={item.cash_item_name}
                                  className="w-full h-full object-contain"
                                />
                              ) : (
                                <Sparkles className="w-5 h-5 text-slate-400" />
                              )}
                            </div>

                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500">
                                  {item.cash_item_equipment_part || item.cash_item_equipment_slot || '캐시'}
                                </span>
                                {item.cash_item_label && (
                                  <span className="text-[10px] font-bold text-orange-600 dark:text-orange-400 truncate max-w-[100px]">
                                    {item.cash_item_label}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {item.cash_item_name}
                              </p>
                              {(() => {
                                const prism = item.cash_item_coloring_prism;
                                const hasPrism =
                                  prism &&
                                  (prism.color_range ||
                                    prism.hue != null ||
                                    prism.saturation != null ||
                                    prism.value != null);
                                if (hasPrism) {
                                  return (
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                      {`색조 ${prism.hue ?? 0} · 채도 ${prism.saturation ?? 0} · 명도 ${prism.value ?? 0}`}
                                    </p>
                                  );
                                }
                                if (item.cash_item_option && item.cash_item_option.length > 0) {
                                  return (
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                      {item.cash_item_option
                                        .map((o) => `${o.option_type} +${o.option_value}`)
                                        .join(' / ')}
                                    </p>
                                  );
                                }
                                return null;
                              })()}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 탭 2: 장착 심볼 */}
              {activeTab === 'symbols' && (
                <div>
                  {symbolList.length === 0 ? (
                    <div className="p-10 rounded-xl bg-th-panel border border-th-border-panel text-center text-xs text-slate-500">
                      장착 중인 아케인·어센틱 심볼 정보가 없습니다.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {symbolList.map((sym, idx) => (
                          <div
                            key={`${sym.symbol_name}_${idx}`}
                            className="p-4 rounded-xl bg-th-panel border border-th-border-panel"
                          >
                            <div className="flex items-center gap-3">
                              <div className="w-11 h-11 rounded-xl bg-th-card border border-th-border-card p-1.5 flex items-center justify-center flex-shrink-0">
                                <img
                                  src={getProxyImageUrl(sym.symbol_icon)}
                                  alt={sym.symbol_name}
                                  className="w-full h-full object-contain"
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <h3 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                    {sym.symbol_name}
                                  </h3>
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-orange-50 dark:bg-orange-950/50 text-orange-600 dark:text-orange-400">
                                    Lv.{sym.symbol_level}
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                  포스 +{sym.symbol_force || '0'}
                                  {Number(sym.symbol_str) > 0 ? ` · STR +${sym.symbol_str}` : ''}
                                  {Number(sym.symbol_dex) > 0 ? ` · DEX +${sym.symbol_dex}` : ''}
                                  {Number(sym.symbol_int) > 0 ? ` · INT +${sym.symbol_int}` : ''}
                                  {Number(sym.symbol_luk) > 0 ? ` · LUK +${sym.symbol_luk}` : ''}
                                  {Number(sym.symbol_hp) > 0 ? ` · HP +${sym.symbol_hp}` : ''}
                                  {(() => {
                                    const isGrand = sym.symbol_name?.includes('그랜드 어센틱');
                                    if (!isGrand) return null;
                                    const dropNum = parseFloat(String(sym.symbol_drop_rate || '0').replace('%', ''));
                                    const expNum = parseFloat(String(sym.symbol_exp_rate || '0').replace('%', ''));
                                    return (
                                      <>
                                        {Number.isFinite(dropNum) && dropNum > 0 ? ` · 드롭 +${dropNum}%` : ''}
                                        {Number.isFinite(expNum) && expNum > 0 ? ` · 경험치 +${expNum}%` : ''}
                                      </>
                                    );
                                  })()}
                                </p>
                              </div>
                            </div>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              )}

              {/* 탭 2-2: HEXA 스탯 · HEXA 코어 */}
              {activeTab === 'hexa' && tabLoading.hexa && (
                <div className="py-14 flex flex-col items-center justify-center gap-3 rounded-xl bg-th-panel border border-th-border-panel">
                  <LoadingSpinner />
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">HEXA 정보를 불러오는 중입니다...</p>
                </div>
              )}
              {activeTab === 'hexa' && !tabLoading.hexa && tabError.hexa && (
                <div className="p-6 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 text-center text-xs text-rose-700 dark:text-rose-300">
                  {tabError.hexa}
                </div>
              )}
              {activeTab === 'hexa' && !tabLoading.hexa && !tabError.hexa && (
                <div className="space-y-6">
                  {/* HEXA 스탯 */}
                  <div className="space-y-3">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">HEXA 스탯</h3>

                    {hexaStatCores.length === 0 ? (
                      <div className="p-8 rounded-xl bg-th-panel border border-th-border-panel text-center text-xs text-slate-500">
                        활성화된 HEXA 스탯 정보가 없습니다.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {hexaStatCores.map(({ label, slot }, idx) => (
                            <div
                              key={`${label}_${slot.slot_id || idx}`}
                              className="p-4 rounded-xl bg-th-panel border border-th-border-panel space-y-2.5"
                            >
                              <div className="flex items-center justify-between gap-2 pb-2 border-b border-th-border-card/80">
                                <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                                  {label}
                                </span>
                                {slot.stat_grade != null && (
                                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                                    Lv.{slot.stat_grade}
                                  </span>
                                )}
                              </div>
                              <div className="space-y-1.5 text-xs">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-bold text-orange-600 dark:text-orange-400 truncate">
                                    메인 · {slot.main_stat_name}
                                  </span>
                                  <span className="font-extrabold text-orange-600 dark:text-orange-400 flex-shrink-0">
                                    Lv.{slot.main_stat_level ?? 0}
                                  </span>
                                </div>
                                {slot.sub_stat_name_1 && (
                                  <div className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-300">
                                    <span className="truncate">추가 · {slot.sub_stat_name_1}</span>
                                    <span className="font-bold flex-shrink-0">Lv.{slot.sub_stat_level_1 ?? 0}</span>
                                  </div>
                                )}
                                {slot.sub_stat_name_2 && (
                                  <div className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-300">
                                    <span className="truncate">추가 · {slot.sub_stat_name_2}</span>
                                    <span className="font-bold flex-shrink-0">Lv.{slot.sub_stat_level_2 ?? 0}</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>

                  {/* HEXA 코어 */}
                  <div className="space-y-3">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">HEXA 코어</h3>
                    {hexaCores.length === 0 ? (
                      <div className="p-8 rounded-xl bg-th-panel border border-th-border-panel text-center text-xs text-slate-500">
                        활성화된 HEXA 코어 정보가 없습니다.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {hexaCores.map((core, idx) => {
                          const lvl = Number(core.hexa_core_level || 0);
                          const isMax = lvl >= 30;
                          const typeColor =
                            core.hexa_core_type === '스킬 코어'
                              ? 'text-purple-600 dark:text-purple-400'
                              : core.hexa_core_type === '마스터리 코어'
                                ? 'text-sky-600 dark:text-sky-400'
                                : core.hexa_core_type === '강화 코어'
                                  ? 'text-orange-600 dark:text-orange-400'
                                  : 'text-emerald-600 dark:text-emerald-400';
                          const skillIcon = resolveHexaCoreIcon(core);
                          return (
                            <div
                              key={`${core.hexa_core_name}_${idx}`}
                              className="p-4 rounded-xl bg-th-panel border border-th-border-panel space-y-2.5"
                            >
                              <div className="flex items-center gap-3">
                                <div className="w-11 h-11 rounded-xl bg-th-card border border-th-border-card p-1 flex items-center justify-center flex-shrink-0">
                                  {skillIcon ? (
                                    <img
                                      src={getProxyImageUrl(skillIcon)}
                                      alt={core.hexa_core_name}
                                      className="w-full h-full object-contain rounded-lg"
                                    />
                                  ) : (
                                    <Sparkles className={`w-4 h-4 ${typeColor}`} />
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <span className={`text-[10px] font-bold ${typeColor}`}>
                                        {core.hexa_core_type || 'HEXA 코어'}
                                      </span>
                                      <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate mt-0.5">
                                        {core.hexa_core_name}
                                      </h4>
                                    </div>
                                    <span
                                      className={`text-xs font-extrabold flex-shrink-0 ${
                                        isMax
                                          ? 'text-emerald-600 dark:text-emerald-400'
                                          : 'text-slate-900 dark:text-white'
                                      }`}
                                    >
                                      {isMax ? 'MAX' : `Lv.${lvl}`}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 탭 3: 종합 스탯 & 어빌리티 */}
              {activeTab === 'stats' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2 space-y-3">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">주요 전투 스탯</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {[
                        { label: '전투력', value: formatKoreanNumberStr(combatPowerRaw) },
                        { label: '최대 스탯공격력', value: formatKoreanNumberStr(statMap.get('최대 스탯공격력')) },
                        { label: '보스 몬스터 데미지', value: `${statMap.get('보스 몬스터 데미지') || 0}%` },
                        { label: '방어율 무시', value: `${statMap.get('방어율 무시') || 0}%` },
                        { label: '크리티컬 데미지', value: `${statMap.get('크리티컬 데미지') || 0}%` },
                        { label: '크리티컬 확률', value: `${statMap.get('크리티컬 확률') || 0}%` },
                        { label: '데미지', value: `${statMap.get('데미지') || 0}%` },
                        { label: '아케인포스', value: statMap.get('아케인포스') || '0' },
                        { label: '어센틱포스', value: statMap.get('어센틱포스') || '0' },
                        { label: '아이템 드롭률', value: `${statMap.get('아이템 드롭률') || 0}%` },
                        { label: '메소 획득량', value: `${statMap.get('메소 획득량') || 0}%` },
                        { label: '버프 지속시간', value: `${statMap.get('버프 지속시간') || 0}%` },
                      ].map((row) => (
                        <div
                          key={row.label}
                          className="p-3 rounded-xl bg-th-panel border border-th-border-panel flex flex-col gap-0.5"
                        >
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">{row.label}</span>
                          <span className="text-sm font-extrabold text-slate-900 dark:text-white">{row.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">어빌리티</h3>
                        {displayedAbility.grade && (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              getGradeStyles(displayedAbility.grade).badge
                            }`}
                          >
                            {displayedAbility.grade}
                          </span>
                        )}
                      </div>

                      {abilityPresets.length > 0 && (
                        <div className="flex items-center gap-1 bg-th-panel p-0.5 rounded-lg border border-th-border-panel">
                          {abilityPresets.map((p) => {
                            const isSel = selectedAbilityPreset === p.no;
                            const isBest = p.no === bestAbilityPresetNo;
                            return (
                              <button
                                key={p.no}
                                type="button"
                                onClick={() => setSelectedAbilityPreset(p.no)}
                                title={isBest ? `프리셋 ${p.no} (보스 세팅 기준 자동 선택)` : `프리셋 ${p.no}`}
                                className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                                  isSel
                                    ? 'bg-orange-500 text-white shadow-2xs'
                                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                }`}
                              >
                                {p.no}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                    <div className="space-y-2">
                      {tabLoading.ability ? (
                        <div className="py-8 flex flex-col items-center justify-center gap-2 rounded-xl bg-th-panel border border-th-border-panel">
                          <LoadingSpinner />
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">어빌리티를 불러오는 중...</span>
                        </div>
                      ) : tabError.ability ? (
                        <p className="text-xs text-rose-600 dark:text-rose-400">{tabError.ability}</p>
                      ) : displayedAbility.info.length ? (
                        displayedAbility.info.map((ab) => (
                          <div
                            key={ab.ability_no}
                            className="p-3 rounded-xl bg-th-panel border border-th-border-panel text-xs"
                          >
                            <span className={`font-bold mr-1.5 ${getGradeStyles(ab.ability_grade).text}`}>
                              [{ab.ability_grade}]
                            </span>
                            <span className="text-slate-700 dark:text-slate-200">{ab.ability_value}</span>
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-slate-400">어빌리티 정보가 없습니다.</p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}
      </div>

      {/* 장착 아이템 상세 인스펙트 모달 */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedItem(null)}
        >
          <div
            className="w-full max-w-[300px] rounded-2xl bg-th-panel border border-th-border-panel shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 pb-3 flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-th-card border border-th-border-card p-1.5 flex items-center justify-center flex-shrink-0">
                  {selectedItem.item_icon && (
                    <img
                      src={getProxyImageUrl(selectedItem.item_icon)}
                      alt={selectedItem.item_name}
                      className="w-full h-full object-contain"
                    />
                  )}
                </div>
                <div className="min-w-0">
                  {Number(selectedItem.starforce || 0) > 0 && (
                    <div className="text-xs font-extrabold text-amber-500">★ {selectedItem.starforce}성</div>
                  )}
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                    {selectedItem.item_name}
                    {Number(selectedItem.scroll_upgrade || 0) > 0 ? ` (+${selectedItem.scroll_upgrade})` : ''}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{selectedItem.item_equipment_slot}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-th-pill-soft cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4 pb-4 pt-1 space-y-3.5 max-h-[70vh] overflow-y-auto text-xs">
              {/* 옵션 합계 요약 (한 줄씩 나열) */}
              <div className="p-3 rounded-xl bg-th-card border border-th-border-card space-y-2">
                <div className="text-[11px] font-bold text-slate-400">장비 스탯</div>
                <div className="flex flex-col gap-1.5">
                  {OPTION_LABELS.map(({ key, label, suffix }) => {
                    const totalVal = Number(selectedItem.item_total_option?.[key] || 0);
                    const addVal = Number(selectedItem.item_add_option?.[key] || 0);
                    if (!totalVal) return null;
                    return (
                      <div key={key} className="flex items-center justify-between">
                        <span className="text-slate-500 dark:text-slate-400">{label}</span>
                        <span className="font-bold text-slate-800 dark:text-slate-100">
                          +{totalVal}
                          {suffix || ''}
                          {addVal > 0 && (
                            <span className="text-emerald-500 font-semibold ml-1">(+{addVal}{suffix || ''})</span>
                          )}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 잠재능력 */}
              {selectedItem.potential_option_grade && (
                <div
                  className={`p-3 rounded-xl bg-th-card border ${
                    getGradeStyles(selectedItem.potential_option_grade).border
                  } space-y-1`}
                >
                  <div className={`text-[11px] font-bold ${getGradeStyles(selectedItem.potential_option_grade).text}`}>
                    잠재옵션 ({selectedItem.potential_option_grade})
                  </div>
                  {[
                    selectedItem.potential_option_1,
                    selectedItem.potential_option_2,
                    selectedItem.potential_option_3,
                  ]
                    .filter(Boolean)
                    .map((opt, i) => (
                      <div key={i} className="text-slate-700 dark:text-slate-200 font-medium">
                        • {opt}
                      </div>
                    ))}
                </div>
              )}

              {/* 에디셔널 잠재능력 */}
              {selectedItem.additional_potential_option_grade && (
                <div
                  className={`p-3 rounded-xl bg-th-card border ${
                    getGradeStyles(selectedItem.additional_potential_option_grade).border
                  } space-y-1`}
                >
                  <div
                    className={`text-[11px] font-bold ${
                      getGradeStyles(selectedItem.additional_potential_option_grade).text
                    }`}
                  >
                    에디셔널 잠재옵션 ({selectedItem.additional_potential_option_grade})
                  </div>
                  {[
                    selectedItem.additional_potential_option_1,
                    selectedItem.additional_potential_option_2,
                    selectedItem.additional_potential_option_3,
                  ]
                    .filter(Boolean)
                    .map((opt, i) => (
                      <div key={i} className="text-slate-700 dark:text-slate-200 font-medium">
                        • {opt}
                      </div>
                    ))}
                </div>
              )}

              {/* 소울 */}
              {selectedItem.soul_name && (
                <div className="p-3 rounded-xl bg-th-card border border-th-border-card space-y-0.5">
                  <div className="text-[11px] font-bold text-amber-500">{selectedItem.soul_name}</div>
                  {selectedItem.soul_option && (
                    <div className="text-slate-700 dark:text-slate-200">{selectedItem.soul_option}</div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* 장착 캐시 아이템 상세 인스펙트 모달 */}
      {selectedCashItem && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedCashItem(null)}
        >
          <div
            className="w-full max-w-[300px] rounded-2xl bg-th-panel border border-th-border-panel shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 pb-3 flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-th-card border border-th-border-card p-1.5 flex items-center justify-center flex-shrink-0">
                  {selectedCashItem.cash_item_icon && (
                    <img
                      src={getProxyImageUrl(selectedCashItem.cash_item_icon)}
                      alt={selectedCashItem.cash_item_name}
                      className="w-full h-full object-contain"
                    />
                  )}
                </div>
                <div className="min-w-0">
                  {selectedCashItem.cash_item_label && (
                    <div className="text-[11px] font-bold text-orange-600 dark:text-orange-400">
                      {selectedCashItem.cash_item_label}
                    </div>
                  )}
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                    {selectedCashItem.cash_item_name}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {selectedCashItem.cash_item_equipment_part || selectedCashItem.cash_item_equipment_slot || '캐시 장비'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCashItem(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-th-pill-soft cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4 pb-4 pt-1 space-y-3 max-h-[65vh] overflow-y-auto text-xs">
              {selectedCashItem.cash_item_option && selectedCashItem.cash_item_option.length > 0 && (
                <div className="p-3 rounded-xl bg-th-card border border-th-border-card space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-400">장착 옵션</div>
                  {selectedCashItem.cash_item_option.map((opt, i) => (
                    <div key={i} className="flex items-center justify-between">
                      <span className="text-slate-500 dark:text-slate-400">{opt.option_type}</span>
                      <span className="font-bold text-slate-800 dark:text-slate-100">+{opt.option_value}</span>
                    </div>
                  ))}
                </div>
              )}

              {(() => {
                const prism = selectedCashItem.cash_item_coloring_prism;
                if (
                  !prism ||
                  (!prism.color_range &&
                    prism.hue == null &&
                    prism.saturation == null &&
                    prism.value == null)
                ) {
                  return null;
                }
                return (
                  <div className="p-3 rounded-xl bg-th-card border border-th-border-card space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-400">
                      <span>색상 정보</span>
                      {prism.color_range && (
                        <span className="text-orange-500 dark:text-orange-400">
                          {prism.color_range}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 text-slate-700 dark:text-slate-200 font-medium">
                      <span>색조 {prism.hue ?? 0}</span>
                      <span>채도 {prism.saturation ?? 0}</span>
                      <span>명도 {prism.value ?? 0}</span>
                    </div>
                  </div>
                );
              })()}

              {selectedCashItem.cash_item_description && (
                <div className="p-3 rounded-xl bg-th-card border border-th-border-card text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {selectedCashItem.cash_item_description}
                </div>
              )}

              {selectedCashItem.date_expire && (
                <div className="text-[11px] text-slate-400">
                  유효기간: {selectedCashItem.date_expire}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </SubPageLayout>
  );
};

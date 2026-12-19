/**
 * 메이플스토리 아케인심볼 / 어센틱심볼 / 그랜드 어센틱심볼 성장 및 비용 데이터 테이블
 * - 아케인심볼: Lv.1 ~ Lv.20 (필요 심볼: n^2 + 11, 30% 인하 적용 메소 테이블)
 * - 어센틱심볼: Lv.1 ~ Lv.11 (필요 심볼: 9n^2 + 20n, 지역별 심볼세 테이블)
 * - 그랜드 어센틱심볼(탈라하트·기어드락): Lv.1 ~ Lv.11 (필요 심볼: 9n^2 + 20n, 지역별 심볼세 테이블)
 * - 프라임 어센틱심볼(울티마 폴리스): Lv.1 ~ Lv.11 (필요 심볼: 9n^2 + 20n, 사용자 제공 심볼세 테이블)
 */

export type SymbolCategory = 'arcane' | 'authentic' | 'grand_authentic' | 'prime_authentic';

export interface SymbolRegionDef {
  id: string;
  name: string;
  apiKeywords: string[];
  category: SymbolCategory;
  minLevel: number;
  maxLevel: number;
  dailyYield: number;
  weeklyYield: number; // 주간 퀘스트 합산 (아케인: 주간퀘스트, 어센틱: 0)
  weeklyLabel?: string;
  icon: string;
  /** public/icons/ 내 고정 심볼 아이콘 파일명 (미조회·미장착 시에도 항상 동일 표시) */
  symbolIcon: string;
  /** n레벨 -> n+1레벨 업그레이드 필요 메소 배열 (index 0 = Lv.1 -> Lv.2) */
  levelUpMesoCosts: number[];
}

export function getRequiredSymbolsForNextLevel(category: SymbolCategory, currentLevel: number): number {
  if (category === 'arcane') {
    if (currentLevel >= 20 || currentLevel < 1) return 0;
    return currentLevel * currentLevel + 11;
  }
  if (currentLevel >= 11 || currentLevel < 1) return 0;
  return 9 * currentLevel * currentLevel + 20 * currentLevel;
}

// 아케인심볼 Lv.1->2 ~ Lv.19->20 (총 19단계, 30% 인하 적용)
// KMS 공식: floor(floor((n^2 + 11) * (base + 0.1 * n)) * 0.7) * 10000
// 지역별 base: 여로 8, 츄츄 10, 레헬른 12, 아르카나 14, 모라스 16, 에스페라 18
// 부동소수점 오차 방지를 위해 정수 연산 사용 (6종 총합: 1,622,560,000 메소)
function buildArcaneCosts(baseFactor: number): number[] {
  const costs: number[] = [];
  for (let n = 1; n <= 19; n++) {
    const req = n * n + 11;
    const preReduction = Math.floor((req * (baseFactor * 10 + n)) / 10);
    const postReduction = Math.floor((preReduction * 7) / 10);
    costs.push(postReduction * 10000);
  }
  return costs;
}

const ARCANE_MESO_COSTS: Record<string, number[]> = {
  arc_vanishing: buildArcaneCosts(8),  // 총 176,660,000 메소
  arc_chuchu: buildArcaneCosts(10),    // 총 214,160,000 메소
  arc_lachelein: buildArcaneCosts(12), // 총 251,690,000 메소
  arc_arcana: buildArcaneCosts(14),    // 총 289,180,000 메소
  arc_morass: buildArcaneCosts(16),    // 총 326,680,000 메소
  arc_esfera: buildArcaneCosts(18),    // 총 364,190,000 메소
};

// 일반 어센틱심볼 공식: floor((9n^2 + 20n) * (basePerSymbol - 60000*(n-1)) / 100000) * 100000
function buildAuthenticCosts(basePerSymbol: number): number[] {
  const costs: number[] = [];
  for (let n = 1; n <= 10; n++) {
    const req = 9 * n * n + 20 * n;
    const unitCost = basePerSymbol - 60000 * (n - 1);
    const total = Math.floor((req * unitCost) / 100000) * 100000;
    costs.push(total);
  }
  return costs;
}

// 탈라하트 그랜드 어센틱심볼 1->2 ~ 10->11 테이블 (합계 16,072,800,000)
const TALLAHART_MESO_COSTS = [
  113600000,
  293300000,
  535800000,
  837700000,
  1196000000,
  1607200000,
  2068300000,
  2576000000,
  3126900000,
  3718000000,
];

// 기어드락 그랜드 어센틱심볼 1->2 ~ 10->11 테이블 (base 4,820,000, 합계 20,181,300,000)
const GEARDROCK_MESO_COSTS = buildAuthenticCosts(4820000);

// 울티마 폴리스 프라임 어센틱심볼 1->2 ~ 10->11 테이블 (base 5,720,000, 합계 24,289,800,000)
// 탈라하트(3,920,000) → 기어드락(4,820,000) → 울티마 폴리스(5,720,000) +900,000 규칙 적용
const ULTIMA_POLIS_MESO_COSTS = buildAuthenticCosts(5720000);

export const SYMBOL_REGIONS: SymbolRegionDef[] = [
  // 1. 아케인심볼 6종
  {
    id: 'arc_vanishing',
    name: '소멸의 여로',
    apiKeywords: ['소멸의 여로'],
    category: 'arcane',
    minLevel: 200,
    maxLevel: 20,
    dailyYield: 20,
    weeklyYield: 45,
    weeklyLabel: '에르다 스펙트럼 (주 45개)',
    icon: '소멸의여로.png',
    symbolIcon: '아케인심볼 소멸의 여로.png',
    levelUpMesoCosts: ARCANE_MESO_COSTS.arc_vanishing,
  },
  {
    id: 'arc_chuchu',
    name: '츄츄 아일랜드',
    apiKeywords: ['츄츄 아일랜드'],
    category: 'arcane',
    minLevel: 210,
    maxLevel: 20,
    dailyYield: 20,
    weeklyYield: 45,
    weeklyLabel: '배고픈 무토 (주 45개)',
    icon: '츄츄아일랜드.png',
    symbolIcon: '아케인심볼 츄츄 아일랜드.png',
    levelUpMesoCosts: ARCANE_MESO_COSTS.arc_chuchu,
  },
  {
    id: 'arc_lachelein',
    name: '레헬른',
    apiKeywords: ['레헬른'],
    category: 'arcane',
    minLevel: 220,
    maxLevel: 20,
    dailyYield: 20,
    weeklyYield: 45,
    weeklyLabel: '미드나잇 체이서 (주 45개)',
    icon: '레헬른.png',
    symbolIcon: '아케인심볼 레헬른.png',
    levelUpMesoCosts: ARCANE_MESO_COSTS.arc_lachelein,
  },
  {
    id: 'arc_arcana',
    name: '아르카나',
    apiKeywords: ['아르카나'],
    category: 'arcane',
    minLevel: 225,
    maxLevel: 20,
    dailyYield: 20,
    weeklyYield: 45,
    weeklyLabel: '스피릿 세이비어 (주 45개)',
    icon: '아르카나.png',
    symbolIcon: '아케인심볼 아르카나.png',
    levelUpMesoCosts: ARCANE_MESO_COSTS.arc_arcana,
  },
  {
    id: 'arc_morass',
    name: '모라스',
    apiKeywords: ['모라스'],
    category: 'arcane',
    minLevel: 230,
    maxLevel: 20,
    dailyYield: 20,
    weeklyYield: 45,
    weeklyLabel: '엔하임 디펜스 (주 45개)',
    icon: '모라스.png',
    symbolIcon: '아케인심볼 모라스.png',
    levelUpMesoCosts: ARCANE_MESO_COSTS.arc_morass,
  },
  {
    id: 'arc_esfera',
    name: '에스페라',
    apiKeywords: ['에스페라'],
    category: 'arcane',
    minLevel: 235,
    maxLevel: 20,
    dailyYield: 20,
    weeklyYield: 45,
    weeklyLabel: '프로텍트 에스페라 (주 45개)',
    icon: '에스페라.png',
    symbolIcon: '아케인심볼 에스페라.png',
    levelUpMesoCosts: ARCANE_MESO_COSTS.arc_esfera,
  },

  // 2. 어센틱심볼 6종
  {
    id: 'auth_cernium',
    name: '세르니움',
    apiKeywords: ['세르니움'],
    category: 'authentic',
    minLevel: 260,
    maxLevel: 11,
    dailyYield: 30,
    weeklyYield: 0,
    icon: '세르니움.png',
    symbolIcon: '어센틱심볼 세르니움.png',
    levelUpMesoCosts: buildAuthenticCosts(1260000),
  },
  {
    id: 'auth_arcs',
    name: '호텔 아르크스',
    apiKeywords: ['아르크스'],
    category: 'authentic',
    minLevel: 265,
    maxLevel: 11,
    dailyYield: 15,
    weeklyYield: 0,
    icon: '아르크스.png',
    symbolIcon: '어센틱심볼 아르크스.png',
    levelUpMesoCosts: buildAuthenticCosts(1440000),
  },
  {
    id: 'auth_odium',
    name: '오디움',
    apiKeywords: ['오디움'],
    category: 'authentic',
    minLevel: 270,
    maxLevel: 11,
    dailyYield: 15,
    weeklyYield: 0,
    icon: '오디움.png',
    symbolIcon: '어센틱심볼 오디움.png',
    levelUpMesoCosts: buildAuthenticCosts(1620000),
  },
  {
    id: 'auth_shangrila',
    name: '도원경',
    apiKeywords: ['도원경'],
    category: 'authentic',
    minLevel: 275,
    maxLevel: 11,
    dailyYield: 15,
    weeklyYield: 0,
    icon: '도원경.png',
    symbolIcon: '어센틱심볼 도원경.png',
    levelUpMesoCosts: buildAuthenticCosts(1800000),
  },
  {
    id: 'auth_arteria',
    name: '아르테리아',
    apiKeywords: ['아르테리아'],
    category: 'authentic',
    minLevel: 280,
    maxLevel: 11,
    dailyYield: 15,
    weeklyYield: 0,
    icon: '아르테리아.png',
    symbolIcon: '어센틱심볼 아르테리아.png',
    levelUpMesoCosts: buildAuthenticCosts(1980000),
  },
  {
    id: 'auth_carcion',
    name: '카르시온',
    apiKeywords: ['카르시온'],
    category: 'authentic',
    minLevel: 285,
    maxLevel: 11,
    dailyYield: 15,
    weeklyYield: 0,
    icon: '카르시온.png',
    symbolIcon: '어센틱심볼 카르시온.png',
    levelUpMesoCosts: buildAuthenticCosts(2160000),
  },

  // 3. 그랜드 어센틱심볼 2종
  {
    id: 'grand_tallahart',
    name: '탈라하트',
    apiKeywords: ['탈라하트'],
    category: 'grand_authentic',
    minLevel: 290,
    maxLevel: 11,
    dailyYield: 15,
    weeklyYield: 0,
    icon: '탈라하트.png',
    symbolIcon: '그랜드 어센틱심볼 탈라하트.png',
    levelUpMesoCosts: TALLAHART_MESO_COSTS,
  },
  {
    id: 'grand_geardrock',
    name: '기어드락',
    apiKeywords: ['기어드락'],
    category: 'grand_authentic',
    minLevel: 295,
    maxLevel: 11,
    dailyYield: 15,
    weeklyYield: 0,
    icon: '기어드락.png',
    symbolIcon: '그랜드 어센틱심볼 기어드락.png',
    levelUpMesoCosts: GEARDROCK_MESO_COSTS,
  },

  // 4. 프라임 어센틱심볼 1종
  {
    id: 'prime_ultimapolis',
    name: '울티마 폴리스',
    apiKeywords: ['울티마 폴리스', '울티마폴리스'],
    category: 'prime_authentic',
    minLevel: 300,
    maxLevel: 11,
    dailyYield: 15,
    weeklyYield: 0,
    // 별도 지역 배경 아이콘이 없으므로 폴백도 존재하는 심볼 아이콘 파일을 지정
    icon: '프라임 어센틱심볼 울티마 폴리스.png',
    symbolIcon: '프라임 어센틱심볼 울티마 폴리스.png',
    levelUpMesoCosts: ULTIMA_POLIS_MESO_COSTS,
  },
];

export interface SymbolCalcResult {
  ownedSymbols: number;
  requiredSymbols: number;
  remainingSymbols: number;
  remainingMeso: number;
  estimatedDays: number | null;
  estimatedDateStr: string | null;
  forceGain: number;
  statGain: number; // 아케인/일반 어센틱 기준 주스탯 증가량 (그랜드 어센틱은 포스 위주)
}

export function calculateSymbolProgress(
  region: SymbolRegionDef,
  currentLevel: number,
  currentGrowth: number,
  targetLevel: number,
  includeDaily: boolean,
  includeWeekly: boolean,
  extraDailySymbols = 0
): SymbolCalcResult {
  const clampedCur = Math.max(0, Math.min(region.maxLevel, currentLevel));
  const clampedTarget = Math.max(clampedCur, Math.min(region.maxLevel, targetLevel));

  const ownedSymbols = Math.max(0, currentGrowth);

  if (clampedCur >= clampedTarget || clampedTarget === 0) {
    return {
      ownedSymbols,
      requiredSymbols: 0,
      remainingSymbols: 0,
      remainingMeso: 0,
      estimatedDays: 0,
      estimatedDateStr: '달성 완료',
      forceGain: 0,
      statGain: 0,
    };
  }

  let totalNeeded = 0;
  let totalMeso = 0;

  // 미보유(Lv.0) 상태라면 Lv.1 획득(심볼 1개)부터 시작
  const effectiveStart = clampedCur === 0 ? 1 : clampedCur;
  if (clampedCur === 0) {
    totalNeeded += 1;
  }

  for (let lv = effectiveStart; lv < clampedTarget; lv++) {
    totalNeeded += getRequiredSymbolsForNextLevel(region.category, lv);
    totalMeso += region.levelUpMesoCosts[lv - 1] || 0;
  }

  const remainingSymbols = Math.max(0, totalNeeded - ownedSymbols);

  const perDay =
    (includeDaily ? region.dailyYield : 0) +
    (includeWeekly ? region.weeklyYield / 7 : 0) +
    Math.max(0, extraDailySymbols);

  let estimatedDays: number | null = null;
  let estimatedDateStr: string | null = null;
  if (remainingSymbols === 0) {
    estimatedDays = 0;
    estimatedDateStr = '즉시 강화 가능';
  } else if (perDay > 0) {
    estimatedDays = Math.ceil(remainingSymbols / perDay);
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + estimatedDays);
    const y = targetDate.getFullYear();
    const m = String(targetDate.getMonth() + 1).padStart(2, '0');
    const d = String(targetDate.getDate()).padStart(2, '0');
    estimatedDateStr = `${y}.${m}.${d}`;
  }

  const levelDiff = clampedTarget - clampedCur;
  let forceGain = 0;
  let statGain = 0;
  if (region.category === 'arcane') {
    // Lv.0->1 시 +30포스 / +300주스탯, 이후 레벨당 +10포스 / +100주스탯
    forceGain = (clampedCur === 0 ? 20 : 0) + levelDiff * 10;
    statGain = (clampedCur === 0 ? 200 : 0) + levelDiff * 100;
  } else if (region.category === 'authentic' || region.category === 'prime_authentic') {
    // 어센틱/프라임 어센틱: 레벨당 +10포스, Lv.1 500 + 이후 레벨당 +200주스탯 (Lv.11 총 +2,500)
    forceGain = levelDiff * 10;
    statGain = (clampedCur === 0 ? 300 : 0) + levelDiff * 200;
  } else {
    // 그랜드 어센틱: 레벨당 어센틱포스 +10
    forceGain = levelDiff * 10;
    statGain = 0;
  }

  return {
    ownedSymbols,
    requiredSymbols: totalNeeded,
    remainingSymbols,
    remainingMeso: totalMeso,
    estimatedDays,
    estimatedDateStr,
    forceGain,
    statGain,
  };
}

export function formatKoreanMeso(meso: number): string {
  if (!meso || meso <= 0) return '0 메소';
  const eok = Math.floor(meso / 100000000);
  const man = Math.floor((meso % 100000000) / 10000);
  if (eok > 0 && man > 0) {
    return `${eok.toLocaleString()}억 ${man.toLocaleString()}만 메소`;
  }
  if (eok > 0) {
    return `${eok.toLocaleString()}억 메소`;
  }
  if (man > 0) {
    return `${man.toLocaleString()}만 메소`;
  }
  return `${meso.toLocaleString()} 메소`;
}

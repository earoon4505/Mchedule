import { NexonCharacterBasic } from '../types';
import { isWeb, LOCAL_STORAGE_WEB_KEYS_KEY } from '../utils/platform';

export interface PublicApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  errorCode?: string;
  needsApiKey?: boolean;
  isMaintenance?: boolean;
}

export interface NexonFinalStatItem {
  stat_name: string;
  stat_value: string;
}

export interface NexonCharacterStatResponse {
  date?: string;
  character_class?: string;
  final_stat?: NexonFinalStatItem[];
  remain_ap?: number;
}

export interface NexonItemAddOption {
  str?: string;
  dex?: string;
  int?: string;
  luk?: string;
  max_hp?: string;
  max_mp?: string;
  attack_power?: string;
  magic_power?: string;
  armor?: string;
  speed?: string;
  jump?: string;
  boss_damage?: string;
  damage?: string;
  all_stat?: string;
  equipment_level_decrease?: number;
}

export interface NexonItemEquipment {
  item_equipment_part: string;
  item_equipment_slot: string;
  item_name: string;
  item_icon: string;
  item_description?: string;
  item_shape_name?: string;
  item_shape_icon?: string;
  item_gender?: string;
  item_total_option?: NexonItemAddOption;
  item_base_option?: NexonItemAddOption & { base_equipment_level?: number };
  item_add_option?: NexonItemAddOption;
  item_etc_option?: NexonItemAddOption;
  item_starforce_option?: NexonItemAddOption;
  potential_option_grade?: string;
  additional_potential_option_grade?: string;
  potential_option_1?: string;
  potential_option_2?: string;
  potential_option_3?: string;
  additional_potential_option_1?: string;
  additional_potential_option_2?: string;
  additional_potential_option_3?: string;
  starforce?: string;
  starforce_scroll_flag?: string;
  scroll_upgrade?: string;
  scroll_resilience_count?: string;
  scroll_upgradeable_count?: string;
  cuttable_count?: string;
  golden_hammer_flag?: string;
  soul_name?: string;
  soul_option?: string;
  item_exceptional_option?: NexonItemAddOption;
}

export interface NexonItemEquipmentResponse {
  date?: string;
  character_gender?: string;
  character_class?: string;
  preset_no?: number;
  item_equipment?: NexonItemEquipment[];
  title?: {
    title_name?: string;
    title_icon?: string;
    title_description?: string;
    date_expire?: string;
    date_option_expire?: string;
  };
}

export interface NexonSymbolItem {
  symbol_name: string;
  symbol_icon: string;
  symbol_description?: string;
  symbol_force?: string;
  symbol_level: number;
  symbol_str?: string;
  symbol_dex?: string;
  symbol_int?: string;
  symbol_luk?: string;
  symbol_hp?: string;
  symbol_drop_rate?: string;
  symbol_meso_rate?: string;
  symbol_exp_rate?: string;
  symbol_growth_count: number;
  symbol_require_growth_count: number;
}

export interface NexonSymbolResponse {
  date?: string;
  character_class?: string;
  symbol?: NexonSymbolItem[];
}

export interface NexonUnionResponse {
  date?: string;
  union_level?: number;
  union_grade?: string;
  union_artifact_level?: number;
  union_artifact_exp?: number;
  union_artifact_point?: number;
}

export interface NexonDojangResponse {
  date?: string;
  character_class?: string;
  world_name?: string;
  dojang_best_floor?: number;
  date_dojang_record?: string;
  dojang_best_time?: number;
}

export interface NexonAbilityLine {
  ability_no: string;
  ability_grade: string;
  ability_value: string;
}

export interface NexonAbilityPreset {
  ability_preset_grade?: string;
  ability_info?: NexonAbilityLine[];
}

export interface NexonAbilityResponse {
  ability_grade?: string;
  ability_info?: NexonAbilityLine[];
  preset_no?: number;
  ability_preset_1?: NexonAbilityPreset | null;
  ability_preset_2?: NexonAbilityPreset | null;
  ability_preset_3?: NexonAbilityPreset | null;
}

export interface NexonCashItemOption {
  option_type?: string;
  option_value?: string;
}

export interface NexonCashItemColoringPrism {
  color_range?: string;
  hue?: number;
  saturation?: number;
  value?: number;
}

export interface NexonCashItemEquipment {
  cash_item_equipment_part?: string;
  cash_item_equipment_slot?: string;
  cash_item_name: string;
  cash_item_icon?: string;
  cash_item_description?: string;
  cash_item_option?: NexonCashItemOption[];
  date_expire?: string | null;
  date_option_expire?: string | null;
  cash_item_label?: string | null;
  cash_item_coloring_prism?: NexonCashItemColoringPrism | null;
  item_gender?: string | null;
  skills?: string[];
}

export interface NexonCashItemEquipmentResponse {
  date?: string;
  character_gender?: string;
  character_class?: string;
  character_look_mode?: string;
  preset_no?: number;
  cash_item_equipment_base?: NexonCashItemEquipment[];
  cash_item_equipment_preset_1?: NexonCashItemEquipment[];
  cash_item_equipment_preset_2?: NexonCashItemEquipment[];
  cash_item_equipment_preset_3?: NexonCashItemEquipment[];
  additional_cash_item_equipment_base?: NexonCashItemEquipment[];
  additional_cash_item_equipment_preset_1?: NexonCashItemEquipment[];
  additional_cash_item_equipment_preset_2?: NexonCashItemEquipment[];
  additional_cash_item_equipment_preset_3?: NexonCashItemEquipment[];
}

export interface NexonBeautyHairInfo {
  hair_name?: string;
  base_color?: string;
  mix_color?: string | null;
  mix_rate?: string;
  freestyle_flag?: string;
}

export interface NexonBeautyFaceInfo {
  face_name?: string;
  base_color?: string;
  mix_color?: string | null;
  mix_rate?: string;
  freestyle_flag?: string;
}

export interface NexonBeautySkinInfo {
  skin_name?: string;
  color_style?: string | null;
  hue?: number | null;
  saturation?: number | null;
  brightness?: number | null;
}

export interface NexonBeautyEquipmentResponse {
  date?: string;
  character_gender?: string;
  character_class?: string;
  character_hair?: NexonBeautyHairInfo | null;
  character_face?: NexonBeautyFaceInfo | null;
  character_skin?: NexonBeautySkinInfo | null;
  character_skin_name?: string | null;
  additional_character_hair?: NexonBeautyHairInfo | null;
  additional_character_face?: NexonBeautyFaceInfo | null;
  additional_character_skin?: NexonBeautySkinInfo | null;
}

export interface NexonHexaCoreLinkedSkill {
  hexa_skill_id?: string;
}

export interface NexonHexaCoreItem {
  hexa_core_name: string;
  hexa_core_level: number;
  hexa_core_type?: string;
  linked_skill?: Array<NexonHexaCoreLinkedSkill | string>;
}

export interface NexonHexaMatrixResponse {
  date?: string;
  character_hexa_core_equipment?: NexonHexaCoreItem[];
}

export interface NexonHexaStatCoreSlot {
  slot_id?: string;
  main_stat_name?: string;
  sub_stat_name_1?: string;
  sub_stat_name_2?: string;
  main_stat_level?: number;
  sub_stat_level_1?: number;
  sub_stat_level_2?: number;
  stat_grade?: number;
}

export interface NexonHexaStatResponse {
  date?: string;
  character_class?: string;
  character_hexa_stat_core?: NexonHexaStatCoreSlot[];
  character_hexa_stat_core_2?: NexonHexaStatCoreSlot[];
  character_hexa_stat_core_3?: NexonHexaStatCoreSlot[];
  character_hexa_stat_core_4?: NexonHexaStatCoreSlot[];
  preset_hexa_stat_core?: NexonHexaStatCoreSlot[];
  preset_hexa_stat_core_2?: NexonHexaStatCoreSlot[];
  preset_hexa_stat_core_3?: NexonHexaStatCoreSlot[];
  preset_hexa_stat_core_4?: NexonHexaStatCoreSlot[];
}

export interface NexonCharacterSkillItem {
  skill_name: string;
  skill_description?: string;
  skill_level?: number;
  skill_effect?: string;
  skill_icon?: string;
}

export interface NexonCharacterSkillResponse {
  date?: string;
  character_class?: string;
  character_skill_grade?: string;
  character_skill?: NexonCharacterSkillItem[];
}

export interface NexonEventNoticeItem {
  title: string;
  url: string;
  notice_id: number;
  date: string;
  date_event_start?: string;
  date_event_end?: string;
  thumbnail_url?: string;
}

export interface NexonEventNoticeDetail extends NexonEventNoticeItem {
  contents?: string;
}

export interface PublicCharacterBundle {
  ocid: string;
  basic: NexonCharacterBasic;
  stat: NexonCharacterStatResponse | null;
  equipment: NexonItemEquipmentResponse | null;
  cashEquipment?: NexonCashItemEquipmentResponse | null;
  beauty?: NexonBeautyEquipmentResponse | null;
  symbols: NexonSymbolResponse | null;
  hexaMatrix?: NexonHexaMatrixResponse | null;
  hexaStat?: NexonHexaStatResponse | null;
  hexaSkills?: NexonCharacterSkillItem[] | null;
  union: NexonUnionResponse | null;
  dojang: NexonDojangResponse | null;
  popularity: number | null;
  ability?: NexonAbilityResponse | null;
}

const SESSION_CHAR_NAME_KEY = 'mapleschedule_session_public_char_name_v1';
const SESSION_CHAR_BUNDLE_KEY = 'mapleschedule_session_public_bundle_v1';

// 최근 검색 캐릭터 다중 캐시 (LRU 최대 12명, 3분 TTL)
const BUNDLE_CACHE_TTL_MS = 3 * 60 * 1000;
const MAX_BUNDLE_CACHE_SIZE = 12;
const bundleCacheMap = new Map<string, { ts: number; data: PublicCharacterBundle }>();
let memoryCachedBundle: PublicCharacterBundle | null = null;

// 동일 요청 중복 실행 방지 (React StrictMode 이중 마운트 및 연속 클릭 시 Rate Limit 예방)
const inFlightProxyMap = new Map<string, Promise<PublicApiResponse<any>>>();
const inFlightBundleMap = new Map<string, Promise<PublicApiResponse<PublicCharacterBundle>>>();
let inFlightEventsPromise: Promise<PublicApiResponse<NexonEventNoticeItem[]>> | null = null;
const eventDetailCacheMap = new Map<number, { ts: number; data: NexonEventNoticeDetail }>();
const EVENT_DETAIL_CACHE_TTL_MS = 30 * 60 * 1000;

function normalizeCharKey(name?: string): string {
  return (name || '').trim().toLowerCase();
}

function setMemoryBundleCache(bundle: PublicCharacterBundle): void {
  const key = normalizeCharKey(bundle?.basic?.character_name);
  if (!key) return;
  if (bundleCacheMap.has(key)) {
    bundleCacheMap.delete(key);
  } else if (bundleCacheMap.size >= MAX_BUNDLE_CACHE_SIZE) {
    const oldestKey = bundleCacheMap.keys().next().value;
    if (oldestKey) bundleCacheMap.delete(oldestKey);
  }
  bundleCacheMap.set(key, { ts: Date.now(), data: bundle });
}

function getFreshMemoryBundle(expectedName?: string): PublicCharacterBundle | null {
  const key = normalizeCharKey(expectedName);
  if (key) {
    const entry = bundleCacheMap.get(key);
    if (entry && Date.now() - entry.ts <= BUNDLE_CACHE_TTL_MS) {
      return entry.data;
    }
    if (entry) bundleCacheMap.delete(key);
    return null;
  }
  return memoryCachedBundle;
}

export function saveSessionCharacterName(name: string): void {
  const trimmed = name.trim();
  if (!trimmed || typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(SESSION_CHAR_NAME_KEY, trimmed);
  } catch (_) {}
}

export function getSessionCharacterName(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (sessionStorage.getItem(SESSION_CHAR_NAME_KEY) || '').trim();
  } catch (_) {
    return '';
  }
}

export function saveSessionCharacterBundle(bundle: PublicCharacterBundle): void {
  memoryCachedBundle = bundle;
  setMemoryBundleCache(bundle);
  if (bundle?.basic?.character_name) {
    saveSessionCharacterName(bundle.basic.character_name);
  }
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(SESSION_CHAR_BUNDLE_KEY, JSON.stringify({ ts: Date.now(), data: bundle }));
  } catch (_) {
    // sessionStorage 용량 초과 시 이름만 유지하고 메모리 캐시 사용
  }
}

/**
 * 기존 캐시에 지연 로드된 탭 데이터(캐시/HEXA/어빌리티 등)를 병합해 재요청을 방지합니다.
 */
export function updateCachedCharacterBundle(bundle: PublicCharacterBundle): void {
  saveSessionCharacterBundle(bundle);
}

export function getSessionCharacterBundle(expectedName?: string): PublicCharacterBundle | null {
  const expectedLower = normalizeCharKey(expectedName);

  const memHit = getFreshMemoryBundle(expectedLower || undefined);
  if (memHit?.basic?.character_name) {
    if (!expectedLower || normalizeCharKey(memHit.basic.character_name) === expectedLower) {
      return memHit;
    }
  }

  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(SESSION_CHAR_BUNDLE_KEY);
    if (!raw) return null;
    const parsedRaw = JSON.parse(raw);
    // 신규 포맷({ ts, data })과 구버전 포맷(bundle 직접 저장) 모두 호환
    const isWrapped = parsedRaw && typeof parsedRaw === 'object' && 'data' in parsedRaw && 'ts' in parsedRaw;
    if (isWrapped && Date.now() - Number(parsedRaw.ts || 0) > BUNDLE_CACHE_TTL_MS) {
      return null;
    }
    const parsed = (isWrapped ? parsedRaw.data : parsedRaw) as PublicCharacterBundle;
    if (parsed?.basic?.character_name) {
      memoryCachedBundle = parsed;
      setMemoryBundleCache(parsed);
      if (!expectedLower || normalizeCharKey(parsed.basic.character_name) === expectedLower) {
        return parsed;
      }
    }
  } catch (_) {}

  return null;
}

function getFallbackUserApiKey(): string {
  if (!isWeb || typeof window === 'undefined') return '';
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_WEB_KEYS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0 && typeof parsed[0]?.apiKey === 'string') {
        return parsed[0].apiKey.trim();
      }
    }
  } catch (_) {}
  return '';
}

async function callPublicProxy<T>(endpoint: string, params: Record<string, string> = {}): Promise<PublicApiResponse<T>> {
  const sp = new URLSearchParams({ endpoint });
  const sortedEntries = Object.entries(params)
    .filter(([, v]) => v && v.trim().length > 0)
    .sort(([a], [b]) => a.localeCompare(b));
  for (const [k, v] of sortedEntries) {
    sp.set(k, v.trim());
  }

  const headers: Record<string, string> = {};
  const fallbackKey = getFallbackUserApiKey();
  if (fallbackKey) {
    headers['x-nxopen-api-key'] = fallbackKey;
  }

  const requestKey = `${sp.toString()}__${fallbackKey ? fallbackKey.slice(-6) : 'srv'}`;
  const existingInFlight = inFlightProxyMap.get(requestKey);
  if (existingInFlight) {
    return existingInFlight as Promise<PublicApiResponse<T>>;
  }

  const execute = async (): Promise<PublicApiResponse<T>> => {
    try {
      const attemptFetch = async () => {
        const res = await fetch(`/api/public/nexon?${sp.toString()}`, { headers });
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          return {
            ok: false as const,
            rateLimited: false,
            result: {
              success: false,
              needsApiKey: true,
              error: '공개 API 프록시 서버에 연결할 수 없습니다. Vercel 배포 환경 또는 로컬 서버에서 실행해 주세요.',
            } as PublicApiResponse<T>,
          };
        }

        const json = await res.json();
        if (!res.ok || !json.success) {
          const errMsg = json?.error || `조회 실패 (${res.status})`;
          const errCode = json?.errorCode;
          const rateLimited =
            res.status === 429 ||
            errCode === 'OPENAPI00007' ||
            /rate\s*exceeded|too\s*many\s*requests/i.test(String(errMsg));
          return {
            ok: false as const,
            rateLimited,
            result: {
              success: false,
              error: rateLimited
                ? '요청이 잠시 몰려 호출 한도를 초과했습니다. 잠시 후 다시 시도해 주세요.'
                : errMsg,
              errorCode: errCode,
              needsApiKey: !!json?.needsApiKey,
              isMaintenance: !!json?.isMaintenance,
            } as PublicApiResponse<T>,
          };
        }

        return {
          ok: true as const,
          rateLimited: false,
          result: {
            success: true,
            data: json.data as T,
          } as PublicApiResponse<T>,
        };
      };

      const first = await attemptFetch();
      if (!first.ok && first.rateLimited) {
        await new Promise((r) => setTimeout(r, 1100));
        const retry = await attemptFetch();
        return retry.result;
      }
      return first.result;
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || '네트워크 통신 중 오류가 발생했습니다.',
      };
    } finally {
      inFlightProxyMap.delete(requestKey);
    }
  };

  const promise = execute();
  inFlightProxyMap.set(requestKey, promise);
  return promise;
}

const pauseBetweenBatches = () => new Promise((r) => setTimeout(r, 180));

/**
 * 캐릭터 검색 초기 화면에 필요한 핵심 데이터만 경량 조회합니다 (15회 -> 8회).
 * - 캐시/뷰티, HEXA, 어빌리티는 각 탭을 처음 열 때 지연 로드합니다.
 */
export async function fetchPublicCharacterCore(
  characterName: string,
  options?: { bypassCache?: boolean }
): Promise<PublicApiResponse<PublicCharacterBundle>> {
  const trimmed = characterName.trim();
  if (!trimmed) {
    return { success: false, error: '캐릭터 닉네임을 입력해 주세요.' };
  }

  const key = `core:${normalizeCharKey(trimmed)}`;
  if (!options?.bypassCache) {
    const cached = getSessionCharacterBundle(trimmed);
    // 장비 정보가 이미 포함된 캐시가 있으면 재호출 없이 즉시 반환
    if (cached && cached.equipment !== null && cached.equipment !== undefined) {
      return { success: true, data: cached };
    }
  }

  const inFlight = inFlightBundleMap.get(key);
  if (inFlight) return inFlight;

  const task = (async (): Promise<PublicApiResponse<PublicCharacterBundle>> => {
    try {
      const idRes = await callPublicProxy<{ ocid: string }>('id', { character_name: trimmed });
      if (!idRes.success || !idRes.data?.ocid) {
        return {
          success: false,
          error: idRes.error || '해당 닉네임의 캐릭터를 찾을 수 없습니다.',
          errorCode: idRes.errorCode,
          needsApiKey: idRes.needsApiKey,
          isMaintenance: idRes.isMaintenance,
        };
      }

      const ocid = idRes.data.ocid;

      // 1차 배치: 프로필·스탯·장착 아이템·심볼
      const [basicRes, statRes, equipRes, symbolRes] = await Promise.all([
        callPublicProxy<NexonCharacterBasic>('character/basic', { ocid }),
        callPublicProxy<NexonCharacterStatResponse>('character/stat', { ocid }),
        callPublicProxy<NexonItemEquipmentResponse>('character/item-equipment', { ocid }),
        callPublicProxy<NexonSymbolResponse>('character/symbol-equipment', { ocid }),
      ]);

      if (!basicRes.success || !basicRes.data) {
        return {
          success: false,
          error: basicRes.error || '캐릭터 기본 정보를 불러오지 못했습니다.',
          needsApiKey: basicRes.needsApiKey,
          isMaintenance: basicRes.isMaintenance,
        };
      }

      await pauseBetweenBatches();
      // 2차 배치: 프로필 하단 보조 지표(유니온·무릉·인기도)
      const [unionRes, dojangRes, popRes] = await Promise.all([
        callPublicProxy<NexonUnionResponse>('user/union', { ocid }),
        callPublicProxy<NexonDojangResponse>('character/dojang', { ocid }),
        callPublicProxy<{ popularity?: number }>('character/popularity', { ocid }),
      ]);

      const bundleData: PublicCharacterBundle = {
        ocid,
        basic: basicRes.data,
        stat: statRes.success ? statRes.data || null : null,
        equipment: equipRes.success ? equipRes.data || null : null,
        symbols: symbolRes.success ? symbolRes.data || null : null,
        union: unionRes.success ? unionRes.data || null : null,
        dojang: dojangRes.success ? dojangRes.data || null : null,
        popularity: popRes.success && typeof popRes.data?.popularity === 'number' ? popRes.data.popularity : null,
        // 아래 확장 필드는 undefined로 두어 해당 탭 진입 시 1회만 지연 로드되도록 구분
        cashEquipment: undefined,
        beauty: undefined,
        hexaMatrix: undefined,
        hexaStat: undefined,
        hexaSkills: undefined,
        ability: undefined,
      };

      saveSessionCharacterBundle(bundleData);
      return { success: true, data: bundleData };
    } finally {
      inFlightBundleMap.delete(key);
    }
  })();

  inFlightBundleMap.set(key, task);
  return task;
}

/**
 * 캐시 탭 최초 진입 시 캐시 장비 및 뷰티(헤어/성형/피부) 데이터만 지연 로드합니다 (2회).
 */
export async function fetchPublicCharacterCashBundle(ocid: string): Promise<{
  cashEquipment: NexonCashItemEquipmentResponse | null;
  beauty: NexonBeautyEquipmentResponse | null;
  error?: string;
}> {
  const [cashEquipRes, beautyRes] = await Promise.all([
    callPublicProxy<NexonCashItemEquipmentResponse>('character/cashitem-equipment', { ocid }),
    callPublicProxy<NexonBeautyEquipmentResponse>('character/beauty-equipment', { ocid }),
  ]);

  return {
    cashEquipment: cashEquipRes.success ? cashEquipRes.data || null : null,
    beauty: beautyRes.success ? beautyRes.data || null : null,
    error: !cashEquipRes.success && !beautyRes.success ? (cashEquipRes.error || beautyRes.error) : undefined,
  };
}

/**
 * HEXA 탭 최초 진입 시 HEXA 매트릭스·스탯·스킬 데이터만 지연 로드합니다 (4회).
 */
export async function fetchPublicCharacterHexaBundle(ocid: string): Promise<{
  hexaMatrix: NexonHexaMatrixResponse | null;
  hexaStat: NexonHexaStatResponse | null;
  hexaSkills: NexonCharacterSkillItem[];
  error?: string;
}> {
  const [hexaMatrixRes, hexaStatRes, skill6Res, skill5Res] = await Promise.all([
    callPublicProxy<NexonHexaMatrixResponse>('character/hexamatrix', { ocid }),
    callPublicProxy<NexonHexaStatResponse>('character/hexamatrix-stat', { ocid }),
    callPublicProxy<NexonCharacterSkillResponse>('character/skill', { ocid, character_skill_grade: '6' }),
    callPublicProxy<NexonCharacterSkillResponse>('character/skill', { ocid, character_skill_grade: '5' }),
  ]);

  const mergedSkills: NexonCharacterSkillItem[] = [];
  const seenSkillNames = new Set<string>();
  const appendSkills = (list?: NexonCharacterSkillItem[]) => {
    if (!Array.isArray(list)) return;
    for (const sk of list) {
      if (!sk?.skill_name) continue;
      const key = sk.skill_name.trim().toLowerCase();
      if (seenSkillNames.has(key)) continue;
      seenSkillNames.add(key);
      mergedSkills.push(sk);
    }
  };
  if (skill6Res.success) appendSkills(skill6Res.data?.character_skill);
  if (skill5Res.success) appendSkills(skill5Res.data?.character_skill);

  return {
    hexaMatrix: hexaMatrixRes.success ? hexaMatrixRes.data || null : null,
    hexaStat: hexaStatRes.success ? hexaStatRes.data || null : null,
    hexaSkills: mergedSkills,
    error: !hexaMatrixRes.success && !hexaStatRes.success ? (hexaMatrixRes.error || hexaStatRes.error) : undefined,
  };
}

/**
 * 종합 스탯·어빌리티 탭 최초 진입 시 어빌리티 데이터만 지연 로드합니다 (1회).
 */
export async function fetchPublicCharacterAbility(ocid: string): Promise<{
  ability: NexonAbilityResponse | null;
  error?: string;
}> {
  const abilityRes = await callPublicProxy<NexonAbilityResponse>('character/ability', { ocid });
  return {
    ability: abilityRes.success ? abilityRes.data || null : null,
    error: !abilityRes.success ? abilityRes.error : undefined,
  };
}

/**
 * 심볼 계산기 전용 경량 캐릭터 조회 (15회 -> 4회: id, basic, stat, symbol-equipment).
 * - 기존에 캐릭터 정보 페이지에서 더 풍부한 번들을 이미 캐시한 경우 재요청 없이 즉시 재사용합니다.
 */
export async function fetchPublicCharacterSymbolsLight(
  characterName: string,
  options?: { bypassCache?: boolean }
): Promise<PublicApiResponse<PublicCharacterBundle>> {
  const trimmed = characterName.trim();
  if (!trimmed) {
    return { success: false, error: '캐릭터 닉네임을 입력해 주세요.' };
  }

  if (!options?.bypassCache) {
    const cached = getSessionCharacterBundle(trimmed);
    if (cached && cached.symbols !== null && cached.symbols !== undefined) {
      return { success: true, data: cached };
    }
  }

  const key = `symbols:${normalizeCharKey(trimmed)}`;
  const inFlight = inFlightBundleMap.get(key);
  if (inFlight) return inFlight;

  const task = (async (): Promise<PublicApiResponse<PublicCharacterBundle>> => {
    try {
      const idRes = await callPublicProxy<{ ocid: string }>('id', { character_name: trimmed });
      if (!idRes.success || !idRes.data?.ocid) {
        return {
          success: false,
          error: idRes.error || '해당 닉네임의 캐릭터를 찾을 수 없습니다.',
          errorCode: idRes.errorCode,
          needsApiKey: idRes.needsApiKey,
          isMaintenance: idRes.isMaintenance,
        };
      }

      const ocid = idRes.data.ocid;
      const [basicRes, statRes, symbolRes] = await Promise.all([
        callPublicProxy<NexonCharacterBasic>('character/basic', { ocid }),
        callPublicProxy<NexonCharacterStatResponse>('character/stat', { ocid }),
        callPublicProxy<NexonSymbolResponse>('character/symbol-equipment', { ocid }),
      ]);

      if (!basicRes.success || !basicRes.data) {
        return {
          success: false,
          error: basicRes.error || '캐릭터 기본 정보를 불러오지 못했습니다.',
          needsApiKey: basicRes.needsApiKey,
          isMaintenance: basicRes.isMaintenance,
        };
      }

      // 같은 캐릭터의 더 풍부한 캐시가 이미 있다면 해당 정보를 보존하고 심볼/기본/스탯만 갱신
      const existing = getFreshMemoryBundle(basicRes.data.character_name);
      const bundleData: PublicCharacterBundle = {
        ocid,
        basic: basicRes.data,
        stat: statRes.success ? statRes.data || null : (existing?.stat ?? null),
        equipment: existing?.equipment ?? null,
        symbols: symbolRes.success ? symbolRes.data || null : null,
        union: existing?.union ?? null,
        dojang: existing?.dojang ?? null,
        popularity: existing?.popularity ?? null,
        cashEquipment: existing?.cashEquipment,
        beauty: existing?.beauty,
        hexaMatrix: existing?.hexaMatrix,
        hexaStat: existing?.hexaStat,
        hexaSkills: existing?.hexaSkills,
        ability: existing?.ability,
      };

      saveSessionCharacterBundle(bundleData);
      return { success: true, data: bundleData };
    } finally {
      inFlightBundleMap.delete(key);
    }
  })();

  inFlightBundleMap.set(key, task);
  return task;
}

/**
 * 하위 호환용 전체 조회 함수 (모든 공개 데이터를 한 번에 받아올 때 사용).
 */
export async function fetchPublicCharacterBundle(characterName: string): Promise<PublicApiResponse<PublicCharacterBundle>> {
  const coreRes = await fetchPublicCharacterCore(characterName);
  if (!coreRes.success || !coreRes.data) return coreRes;

  const core = coreRes.data;
  await pauseBetweenBatches();
  const [cashData, hexaData, abilityData] = await Promise.all([
    fetchPublicCharacterCashBundle(core.ocid),
    fetchPublicCharacterHexaBundle(core.ocid),
    fetchPublicCharacterAbility(core.ocid),
  ]);

  const merged: PublicCharacterBundle = {
    ...core,
    cashEquipment: cashData.cashEquipment,
    beauty: cashData.beauty,
    hexaMatrix: hexaData.hexaMatrix,
    hexaStat: hexaData.hexaStat,
    hexaSkills: hexaData.hexaSkills,
    ability: abilityData.ability,
  };
  saveSessionCharacterBundle(merged);
  return { success: true, data: merged };
}

export async function fetchPublicCharacterSymbols(characterName: string): Promise<PublicApiResponse<{ basic: NexonCharacterBasic; symbols: NexonSymbolItem[] }>> {
  const trimmed = characterName.trim();
  if (!trimmed) {
    return { success: false, error: '캐릭터 닉네임을 입력해 주세요.' };
  }

  const idRes = await callPublicProxy<{ ocid: string }>('id', { character_name: trimmed });
  if (!idRes.success || !idRes.data?.ocid) {
    return {
      success: false,
      error: idRes.error || '캐릭터를 찾을 수 없습니다.',
      needsApiKey: idRes.needsApiKey,
      isMaintenance: idRes.isMaintenance,
    };
  }

  const ocid = idRes.data.ocid;
  const [basicRes, symbolRes] = await Promise.all([
    callPublicProxy<NexonCharacterBasic>('character/basic', { ocid }),
    callPublicProxy<NexonSymbolResponse>('character/symbol-equipment', { ocid }),
  ]);

  if (!basicRes.success || !basicRes.data) {
    return {
      success: false,
      error: basicRes.error || '캐릭터 정보를 불러오지 못했습니다.',
      needsApiKey: basicRes.needsApiKey,
    };
  }

  saveSessionCharacterName(basicRes.data.character_name);

  return {
    success: true,
    data: {
      basic: basicRes.data,
      symbols: symbolRes.success && Array.isArray(symbolRes.data?.symbol) ? symbolRes.data.symbol : [],
    },
  };
}

export async function fetchPublicNoticeEvents(): Promise<PublicApiResponse<NexonEventNoticeItem[]>> {
  if (inFlightEventsPromise) return inFlightEventsPromise;

  inFlightEventsPromise = (async () => {
    try {
      const res = await callPublicProxy<{ event_notice?: NexonEventNoticeItem[] }>('notice-event');
      if (!res.success) {
        return {
          success: false,
          error: res.error,
          needsApiKey: res.needsApiKey,
          isMaintenance: res.isMaintenance,
        };
      }
      return {
        success: true,
        data: Array.isArray(res.data?.event_notice) ? res.data.event_notice : [],
      };
    } finally {
      inFlightEventsPromise = null;
    }
  })();

  return inFlightEventsPromise;
}

export async function fetchPublicNoticeEventDetail(noticeId: number): Promise<PublicApiResponse<NexonEventNoticeDetail>> {
  const cached = eventDetailCacheMap.get(noticeId);
  if (cached && Date.now() - cached.ts <= EVENT_DETAIL_CACHE_TTL_MS) {
    return { success: true, data: cached.data };
  }

  const res = await callPublicProxy<NexonEventNoticeDetail>('notice-event/detail', {
    notice_id: String(noticeId),
  });
  if (res.success && res.data) {
    eventDetailCacheMap.set(noticeId, { ts: Date.now(), data: res.data });
  }
  return res;
}

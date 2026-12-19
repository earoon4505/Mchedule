import { ApiKeyItem, NexonCharacterBasic, NexonSchedulerState, NexonAccountCharacter } from '../../types';
import { isWeb, LOCAL_STORAGE_WEB_KEYS_KEY } from '../../utils/platform';

export type NexonMaintenanceType = 'none' | 'api_maintenance' | 'game_maintenance';

export interface SearchCharacterResult {
  success: boolean;
  data?: {
    ocid: string;
    basic: NexonCharacterBasic;
  };
  error?: string;
}

export interface SyncSchedulerResult {
  success: boolean;
  data?: NexonSchedulerState;
  error?: string;
  isMockOrEmpty?: boolean;
  newOcid?: string;
  isMaintenance?: boolean;
  maintenanceType?: NexonMaintenanceType;
}

export interface ApiKeyInfo {
  success?: boolean;
  hasApiKey: boolean;
  maskedKey?: string;
  keys?: ApiKeyItem[];
  count?: number;
  isCustomSaved?: boolean;
  isFromEnv?: boolean;
  savedAt?: string | null;
}

export interface AccountCharactersResult {
  success: boolean;
  characters?: NexonAccountCharacter[];
  count?: number;
  error?: string;
}

export interface NexonServerCheckResult {
  isMaintenance: boolean;
  type: NexonMaintenanceType;
  statusCode?: number;
  errorCode?: string;
  message?: string;
}

// 웹 모드 전용 LocalStorage API 키 헬퍼 (다른 사용자와 절대 공유되지 않는 브라우저별 로컬 저장)
export function getWebLocalApiKeys(): ApiKeyItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_WEB_KEYS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (_) {}
  return [];
}

export function saveWebLocalApiKeys(keys: ApiKeyItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_STORAGE_WEB_KEYS_KEY, JSON.stringify(keys));
  } catch (_) {}
}

export function maskApiKey(key?: string): string {
  if (!key || key.length < 8) return '';
  return `${key.slice(0, 6)}****${key.slice(-4)}`;
}

// 웹 모드에서 넥슨 프록시 API 호출 시 본인 고유의 API 키를 헤더에 전달
export function getRequestHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = { ...extra };
  if (isWeb) {
    const keys = getWebLocalApiKeys();
    if (keys.length > 0) {
      headers['x-nxopen-api-key'] = keys[0].apiKey;
      headers['x-user-api-keys'] = JSON.stringify(keys.map((k) => k.apiKey));
      headers['x-user-api-key-items'] = JSON.stringify(keys);
    }
  }
  return headers;
}

// 응답 상태 코드 및 에러 JSON/메시지로부터 점검 여부 판별 유틸
export function detectNexonMaintenanceInfo(status: number, errJsonOrMsg?: any): {
  isMaintenance: boolean;
  type: NexonMaintenanceType;
  errorCode?: string;
  statusCode?: number;
  message: string;
} {
  const errName = (
    errJsonOrMsg?.error?.name ||
    errJsonOrMsg?.name ||
    errJsonOrMsg?.code ||
    errJsonOrMsg?.errorCode ||
    ''
  ).toString().toUpperCase();

  const errMsg = (
    errJsonOrMsg?.error?.message ||
    errJsonOrMsg?.error ||
    errJsonOrMsg?.message ||
    (typeof errJsonOrMsg === 'string' ? errJsonOrMsg : '')
  ).toString();

  const explicitType: NexonMaintenanceType | undefined = errJsonOrMsg?.maintenanceType;

  // 1. [게임 서버 점검] - 넥슨 공식: OPENAPI00010 (Game service under maintenance)
  const isGameMaint =
    explicitType === 'game_maintenance' ||
    errName === 'OPENAPI00010' ||
    errMsg.includes('OPENAPI00010') ||
    errMsg.includes('게임 서버 점검') ||
    errMsg.includes('게임 점검') ||
    errMsg.includes('Game under maintenance');

  if (isGameMaint) {
    return {
      isMaintenance: true,
      type: 'game_maintenance',
      errorCode: errName || 'OPENAPI00010',
      statusCode: status,
      message: '메이플스토리 or 넥슨 OPEN API 점검 중',
    };
  }

  // 2. [넥슨 Open API 점검] - OPENAPI00011, HTTP 503, 502, 504, 500, OPENAPI00001
  const isApiMaint =
    explicitType === 'api_maintenance' ||
    status === 503 ||
    status === 502 ||
    status === 504 ||
    status === 500 ||
    errName === 'OPENAPI00011' ||
    errName === 'OPENAPI00001' ||
    errMsg.includes('OPENAPI00011') ||
    errMsg.includes('OPENAPI00001') ||
    errMsg.includes('점검') ||
    (errMsg.includes('통신') && errMsg.includes('지연'));

  if (isApiMaint) {
    const codeStr = errName || (status ? `HTTP ${status}` : 'OPENAPI00011');
    return {
      isMaintenance: true,
      type: 'api_maintenance',
      errorCode: codeStr,
      statusCode: status,
      message: '메이플스토리 or 넥슨 OPEN API 점검 중',
    };
  }

  return { isMaintenance: false, type: 'none', statusCode: status, message: '' };
}

// 점검 상태 전역 이벤트 알림 함수
export function dispatchNexonMaintenance(
  type: NexonMaintenanceType,
  message?: string,
  statusCode?: number,
  errorCode?: string
) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('mapleschedule:nexon_maintenance', {
        detail: {
          isMaintenance: type !== 'none',
          type,
          message,
          statusCode,
          errorCode,
        },
      })
    );
  }
}

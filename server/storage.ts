import express from 'express';
import path from 'path';
import fs from 'fs';

const currentDirname = typeof __dirname !== 'undefined' ? __dirname : process.cwd();

// 서버 파일 영구 저장소 경로 결정 (Windows APPDATA / Electron userData 또는 로컬 폴더)
function resolveDataDir(): string {
  let targetDir = '';

  // 1. Electron 메인 프로세스가 전달한 사용자 영구 저장소 경로 최우선 (업데이트/재설치 시에도 영구 보존)
  if (process.env.MAPLE_USER_DATA_PATH) {
    targetDir = path.join(process.env.MAPLE_USER_DATA_PATH, 'data');
  } else if (process.env.APPDATA) {
    // 2. Windows APPDATA 표준 경로 (Roaming)
    targetDir = path.join(process.env.APPDATA, 'maple-schedule', 'data');
  } else if (process.env.HOME) {
    // 3. Linux/Mac 홈 디렉토리
    targetDir = path.join(process.env.HOME, '.mapleschedule', 'data');
  } else {
    // 4. 로컬 디렉토리 폴백
    targetDir = path.join(process.cwd(), 'data');
  }

  if (!fs.existsSync(targetDir)) {
    try { fs.mkdirSync(targetDir, { recursive: true }); } catch (e) {}
  }

  // 구버전(설치 폴더 등)에서 새로운 영구 저장소로 기존 데이터 자동 안전 마이그레이션
  migrateLegacyStorage(targetDir);

  return targetDir;
}

// 구버전 경로에 존재하던 데이터 파일 자동 복사 (업데이트 시 데이터 유실 방지)
function migrateLegacyStorage(targetDataDir: string) {
  try {
    const targetStorage = path.join(targetDataDir, 'storage.json');
    const targetApiKey = path.join(targetDataDir, 'api_key.json');

    const legacyCandidates = [
      path.join(process.cwd(), 'data'),
      path.join(currentDirname, 'data'),
      path.join(currentDirname, '../data'),
      process.env.APPDATA ? path.join(process.env.APPDATA, 'MapleSchedule', 'data') : null,
      process.env.APPDATA ? path.join(process.env.APPDATA, 'maple-schedule', 'data') : null,
    ].filter((p): p is string => Boolean(p) && fs.existsSync(p) && p !== targetDataDir);

    // 1. storage.json 마이그레이션 (타깃이 없거나 비어있을 때)
    const needStorage = !fs.existsSync(targetStorage) || fs.statSync(targetStorage).size < 10;
    if (needStorage) {
      for (const candDir of legacyCandidates) {
        const candFile = path.join(candDir, 'storage.json');
        if (fs.existsSync(candFile) && fs.statSync(candFile).size > 10) {
          try {
            fs.copyFileSync(candFile, targetStorage);
            console.log(`[Storage Migration] Copied storage.json from ${candFile} to ${targetStorage}`);
            break;
          } catch (e) {
            console.error('[Storage Migration] Error copying storage.json:', e);
          }
        }
      }
    }

    // 2. api_key.json 마이그레이션 (타깃이 없거나 비어있을 때)
    const needApiKey = !fs.existsSync(targetApiKey) || fs.statSync(targetApiKey).size < 10;
    if (needApiKey) {
      for (const candDir of legacyCandidates) {
        const candFile = path.join(candDir, 'api_key.json');
        if (fs.existsSync(candFile) && fs.statSync(candFile).size > 10) {
          try {
            fs.copyFileSync(candFile, targetApiKey);
            console.log(`[Storage Migration] Copied api_key.json from ${candFile} to ${targetApiKey}`);
            break;
          } catch (e) {
            console.error('[Storage Migration] Error copying api_key.json:', e);
          }
        }
      }
    }
  } catch (err) {
    console.error('[Storage Migration Check Error]:', err);
  }
}

export const DATA_DIR = resolveDataDir();
export const DATA_FILE = path.join(DATA_DIR, 'storage.json');
export const API_KEY_FILE = path.join(DATA_DIR, 'api_key.json');

export interface ApiKeyRecord {
  id: string;
  alias: string;
  apiKey: string;
  createdAt: string;
}

// 인메모리 API 응답 캐시 (Rate Limit 및 중복 호출 방지)
interface CacheEntry {
  data: any;
  timestamp: number;
  ttl: number;
}
export const apiCache = new Map<string, CacheEntry>();
export const DEFAULT_CACHE_TTL_MS = 60 * 1000;

export function getFromCache(key: string): any | null {
  const entry = apiCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > entry.ttl) {
    apiCache.delete(key);
    return null;
  }
  return entry.data;
}

export function setCache(key: string, data: any, ttlMs = DEFAULT_CACHE_TTL_MS) {
  apiCache.set(key, { data, timestamp: Date.now(), ttl: ttlMs });
}

// 인메모리 이미지 캐시 (동일 아바타 반복 요청 시 네트워크 지연 0ms 보장)
export interface CachedImage {
  buffer: Buffer;
  contentType: string;
  timestamp: number;
}
export const imageMemoryCache = new Map<string, CachedImage>();
export const MAX_IMAGE_CACHE_SIZE = 150;
export const IMAGE_CACHE_TTL_MS = 2 * 60 * 60 * 1000; // 2시간 유지

// OCID -> API Key 매핑 캐시 (스케줄러 조회 시 해당 캐릭터를 보유한 계정의 키로 즉시 라우팅)
export const ocidToApiKeyMap = new Map<string, string>();

// 등록된 전체 API 키 목록 가져오기 (구버전 단일 키 마이그레이션 지원)
export function getSavedApiKeys(): ApiKeyRecord[] {
  if (fs.existsSync(API_KEY_FILE)) {
    try {
      const raw = fs.readFileSync(API_KEY_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.keys)) {
        return parsed.keys;
      }
      if (parsed && typeof parsed.apiKey === 'string' && parsed.apiKey.trim().length > 0) {
        return [{
          id: 'key_migrated_1',
          alias: 'API1',
          apiKey: parsed.apiKey.trim(),
          createdAt: parsed.savedAt || new Date().toISOString(),
        }];
      }
    } catch (e) {
      console.error('Failed to read saved api keys:', e);
    }
  }
  return [];
}

export function saveApiKeys(keys: ApiKeyRecord[]): void {
  fs.writeFileSync(
    API_KEY_FILE,
    JSON.stringify({ keys, savedAt: new Date().toISOString() }, null, 2),
    'utf-8'
  );
  apiCache.clear();
}

// 등록된 모든 유효 API 키 레코드 반환 (클라이언트 요청 헤더 우선)
export function getActiveApiKeyRecords(req?: express.Request): ApiKeyRecord[] {
  if (req) {
    const itemsHeader = req.headers['x-user-api-key-items'] as string;
    if (itemsHeader) {
      try {
        const parsed = JSON.parse(itemsHeader);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const valid = parsed.filter(
            (item: any) => item && typeof item.apiKey === 'string' && item.apiKey.trim().length > 0
          );
          if (valid.length > 0) return valid;
        }
      } catch (_) {}
    }
  }
  const saved = getSavedApiKeys();
  if (saved.length > 0) return saved;
  const envKey = (process.env.NEXON_API_KEY || '').trim();
  if (envKey) {
    return [{
      id: 'env_key_default',
      alias: '기본 API',
      apiKey: envKey,
      createdAt: new Date().toISOString(),
    }];
  }
  return [];
}

// API 키 가져오기 (특정 apiKeyId 우선 -> 클라이언트 요청 헤더 우선 -> 첫 번째 키 -> 환경변수)
export function getActiveApiKey(req?: express.Request): string {
  if (req) {
    const requestedKeyId = (req.query?.apiKeyId as string) || (req.headers['x-api-key-id'] as string);
    if (requestedKeyId) {
      const records = getActiveApiKeyRecords(req);
      const matched = records.find((r) => r.id === requestedKeyId);
      if (matched && matched.apiKey) return matched.apiKey.trim();
    }
    const headerKey = (req.headers['x-nxopen-api-key'] as string) || (req.headers['x-user-api-key'] as string);
    if (headerKey && headerKey.trim().length > 0) {
      return headerKey.trim();
    }
  }
  const keys = getSavedApiKeys();
  if (keys.length > 0 && keys[0].apiKey) {
    return keys[0].apiKey.trim();
  }
  return (process.env.NEXON_API_KEY || '').trim();
}

// 등록된 모든 유효 API 키 반환 (클라이언트 요청 헤더 우선)
export function getAllActiveApiKeys(req?: express.Request): string[] {
  const records = getActiveApiKeyRecords(req);
  if (records.length > 0) {
    return Array.from(new Set(records.map((r) => r.apiKey.trim()).filter((k) => k.length > 0)));
  }
  return [];
}

export function maskApiKey(key: string): string {
  if (!key || key.length < 8) return '';
  const prefix = key.slice(0, 6);
  const suffix = key.slice(-4);
  return `${prefix}****${suffix}`;
}

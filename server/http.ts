// 타임아웃 및 에러를 안전하게 처리하는 fetch 래퍼 함수
export async function safeFetch(url: string, options: RequestInit = {}, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    return res;
  } finally {
    clearTimeout(timeoutId);
  }
}

// 동시 실행 수를 제한하는 병렬 맵 함수 (TLS/소켓 고갈 및 ConnectTimeout 방지)
export async function mapConcurrent<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  if (items.length === 0) return [];
  const results: (R | null)[] = new Array(items.length).fill(null);
  let currentIndex = 0;

  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (currentIndex < items.length) {
      const i = currentIndex++;
      try {
        results[i] = await fn(items[i]);
      } catch (e) {
        results[i] = null;
      }
    }
  });

  await Promise.all(workers);
  return results.filter((r): r is R => r !== null);
}

// 넥슨 Open API 점검 vs 메이플 게임 서버 점검 정밀 판별 헬퍼
export function parseNexonMaintenance(status: number, errJson: any) {
  const errName = (errJson?.error?.name || errJson?.name || errJson?.code || '').toString().toUpperCase();
  const errMsg = (errJson?.error?.message || errJson?.error || errJson?.message || (typeof errJson === 'string' ? errJson : '')).toString();

  // 1. [게임 서버 점검] - 넥슨 공식: OPENAPI00010 (Game service under maintenance)
  const isGameMaint = errName === 'OPENAPI00010' ||
    errMsg.includes('OPENAPI00010') ||
    errMsg.includes('게임 서버 점검') ||
    errMsg.includes('게임 점검') ||
    errMsg.includes('Game under maintenance');

  if (isGameMaint) {
    return {
      isMaintenance: true,
      maintenanceType: 'game_maintenance' as const,
      errorCode: errName || 'OPENAPI00010',
      statusCode: status,
      error: '메이플스토리 or 넥슨 OPEN API 점검 중',
    };
  }

  // 2. [넥슨 Open API 점검] - OPENAPI00011, HTTP 503, 502, 504, 500, OPENAPI00001
  const isApiMaint = status === 503 ||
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
      maintenanceType: 'api_maintenance' as const,
      errorCode: codeStr,
      statusCode: status,
      error: '메이플스토리 or 넥슨 OPEN API 점검 중',
    };
  }

  return null;
}

export function getKSTDateString(): string {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const kst = new Date(utc + 9 * 60 * 60000);
  const y = kst.getFullYear();
  const m = String(kst.getMonth() + 1).padStart(2, '0');
  const d = String(kst.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const ALLOWED_IMAGE_HOST_SUFFIXES = [
  '.nexon.com',
  '.nexoncdn.co.kr',
  '.nexonstatic.com',
  '.cloudfront.net',
];

export function parseTrustedImageUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.toLowerCase();
    const isAllowed = ALLOWED_IMAGE_HOST_SUFFIXES.some(
      (suffix) => host.endsWith(suffix) || host === suffix.slice(1)
    );
    return isAllowed ? parsed : null;
  } catch {
    return null;
  }
}

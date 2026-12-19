/**
 * Vercel Serverless Function: 공개 조회 전용 NEXON Open API 프록시 (/api/public/nexon)
 *
 * [목적 및 보안 설계]
 * 1. 서버 환경변수(NEXON_OPEN_API_KEY 또는 NEXON_API_KEY)에 등록된 서비스 단계(live_) 키를 사용하여
 *    API 키가 없는 웹 방문자도 캐릭터 검색(장비/심볼/스탯), 심볼 계산기 연동, 진행 중 이벤트를 이용할 수 있습니다.
 * 2. 공개 조회 전용 엔드포인트만 화이트리스트로 허용하며, 계정/스케줄러/강화이력 등 개인 스코프 API는 절대 노출하지 않습니다.
 * 3. 클라이언트(브라우저)에는 API 키가 절대 노출되지 않습니다.
 */

const ALLOWED_ENDPOINTS = new Set([
  'id',
  'character/basic',
  'character/stat',
  'character/item-equipment',
  'character/cashitem-equipment',
  'character/beauty-equipment',
  'character/symbol-equipment',
  'character/hyper-stat',
  'character/ability',
  'character/dojang',
  'character/popularity',
  'character/skill',
  'character/hexamatrix',
  'character/hexamatrix-stat',
  'user/union',
  'notice-event',
  'notice-event/detail',
  'notice-update',
]);

const ALLOWED_QUERY_PARAMS = new Set([
  'character_name',
  'ocid',
  'notice_id',
  'date',
  'character_skill_grade',
]);

function isAllowedCorsOrigin(origin?: string): boolean {
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'mchedule.com' ||
      host.endsWith('.mchedule.com') ||
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.endsWith('.vercel.app') ||
      host.endsWith('.run.app')
    );
  } catch {
    return false;
  }
}

function isValidQueryValue(key: string, value: string): boolean {
  switch (key) {
    case 'character_name':
      return value.length >= 1 && value.length <= 24;
    case 'ocid':
      return /^[a-zA-Z0-9_-]{8,128}$/.test(value);
    case 'notice_id':
      return /^\d{1,12}$/.test(value);
    case 'date':
      return /^\d{4}-\d{2}-\d{2}$/.test(value);
    case 'character_skill_grade':
      return /^(0|1|1\.5|2|2\.5|3|4|5|6|hyperpassive|hyperactive)$/.test(value);
    default:
      return false;
  }
}

export default async function handler(req: any, res: any) {
  // CORS 허용 (신뢰 도메인 및 로컬/데스크톱 환경 제한 허용)
  const origin = typeof req.headers?.origin === 'string' ? req.headers.origin : '';
  if (isAllowedCorsOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-nxopen-api-key');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const endpoint = typeof req.query?.endpoint === 'string' ? req.query.endpoint.trim() : '';
  if (!endpoint || !ALLOWED_ENDPOINTS.has(endpoint)) {
    return res.status(400).json({
      success: false,
      error: '허용되지 않거나 누락된 공개 API 엔드포인트입니다.',
    });
  }

  // 서버 환경변수 우선 -> 미설정 시 사용자가 직접 등록한 헤더 키 폴백 허용
  const serverKey = (process.env.NEXON_OPEN_API_KEY || process.env.NEXON_API_KEY || '').trim();
  const headerKey = typeof req.headers?.['x-nxopen-api-key'] === 'string'
    ? req.headers['x-nxopen-api-key'].trim()
    : '';
  const activeKey = serverKey || headerKey;

  if (!activeKey) {
    return res.status(503).json({
      success: false,
      needsApiKey: true,
      error: '공개 조회용 서버 API 키(NEXON_OPEN_API_KEY)가 아직 설정되지 않았습니다. Vercel 환경변수에 등록하거나 상단 [API] 버튼으로 개인 키를 등록해 주세요.',
    });
  }

  try {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(req.query || {})) {
      if (k === 'endpoint') continue;
      if (!ALLOWED_QUERY_PARAMS.has(k)) continue;
      if (typeof v === 'string' && v.trim().length > 0) {
        const trimmed = v.trim();
        if (!isValidQueryValue(k, trimmed)) {
          return res.status(400).json({
            success: false,
            error: `잘못된 요청 파라미터 형식입니다. (${k})`,
          });
        }
        params.set(k, trimmed);
      }
    }

    const qs = params.toString();
    const targetUrl = `https://open.api.nexon.com/maplestory/v1/${endpoint}${qs ? `?${qs}` : ''}`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    let upstreamRes: Response;
    try {
      upstreamRes = await fetch(targetUrl, {
        headers: {
          'x-nxopen-api-key': activeKey,
          'Content-Type': 'application/json',
        },
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeoutId);
    }

    const json = await upstreamRes.json().catch(() => null);

    if (!upstreamRes.ok) {
      const errName = json?.error?.name || '';
      const errMsg = json?.error?.message || `넥슨 API 응답 오류 (${upstreamRes.status})`;
      const isMaintenance =
        upstreamRes.status === 503 ||
        upstreamRes.status === 502 ||
        errName === 'OPENAPI00010' ||
        errName === 'OPENAPI00011';

      return res.status(upstreamRes.status).json({
        success: false,
        errorCode: errName,
        isMaintenance,
        error: errMsg,
      });
    }

    // 서버 환경변수 키 사용 시에만 Edge CDN 캐시 적용 (개인 헤더 키와 응답 섞임 방지)
    if (serverKey) {
      const ttl = endpoint.startsWith('notice-') ? 300 : 60;
      res.setHeader('Cache-Control', `public, s-maxage=${ttl}, stale-while-revalidate=${ttl * 2}`);
    } else {
      res.setHeader('Cache-Control', 'private, no-store');
    }

    return res.status(200).json({
      success: true,
      data: json,
    });
  } catch (err: any) {
    return res.status(502).json({
      success: false,
      error: err?.message || '넥슨 Open API 통신 중 오류가 발생했습니다.',
    });
  }
}

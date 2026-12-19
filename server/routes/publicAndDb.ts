import express from 'express';
import fs from 'fs';
import {
  API_KEY_FILE,
  DATA_FILE,
  apiCache,
  getActiveApiKey,
  getFromCache,
  imageMemoryCache,
  ocidToApiKeyMap,
  setCache,
} from '../storage';
import { parseNexonMaintenance, safeFetch } from '../http';

// 공개 조회 전용 프록시 엔드포인트 (/api/public/nexon)
const PUBLIC_ALLOWED_ENDPOINTS = new Set([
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

export function registerPublicAndDbRoutes(app: express.Express) {
  app.get('/api/public/nexon', async (req, res) => {
    const endpoint = typeof req.query?.endpoint === 'string' ? req.query.endpoint.trim() : '';
    if (!endpoint || !PUBLIC_ALLOWED_ENDPOINTS.has(endpoint)) {
      return res.status(400).json({
        success: false,
        error: '허용되지 않거나 누락된 공개 API 엔드포인트입니다.',
      });
    }

    const allowedParams = ['character_name', 'ocid', 'notice_id', 'date', 'character_skill_grade'];
    const params = new URLSearchParams();
    for (const key of allowedParams) {
      const val = req.query?.[key];
      if (typeof val === 'string' && val.trim().length > 0) {
        params.set(key, val.trim());
      }
    }
    const qs = params.toString();

    const cacheKey = `public_${endpoint}_${qs}`;
    const cached = getFromCache(cacheKey);
    if (cached) {
      return res.json({ success: true, data: cached, cached: true });
    }

    const envPublicKey = (process.env.NEXON_OPEN_API_KEY || '').trim();
    const activeKey = envPublicKey || getActiveApiKey(req);

    // 로컬에 키가 없으면 배포된 mchedule.com 공개 프록시로 폴백 시도 (Electron 데스크톱 무키 지원)
    if (!activeKey) {
      try {
        const remoteUrl = `https://mchedule.com/api/public/nexon?endpoint=${encodeURIComponent(endpoint)}${qs ? `&${qs}` : ''}`;
        const remoteRes = await safeFetch(remoteUrl, {}, 7000);
        const remoteJson = await remoteRes.json().catch(() => null);
        if (remoteRes.ok && remoteJson?.success) {
          setCache(cacheKey, remoteJson.data, endpoint.startsWith('notice-') ? 5 * 60 * 1000 : 60 * 1000);
          return res.json({ success: true, data: remoteJson.data });
        }
      } catch (_) {}

      return res.status(503).json({
        success: false,
        needsApiKey: true,
        error: '공개 조회용 API 키(NEXON_OPEN_API_KEY)가 설정되지 않았습니다. 상단 [API] 버튼으로 키를 등록하면 즉시 조회됩니다.',
      });
    }

    try {
      const targetUrl = `https://open.api.nexon.com/maplestory/v1/${endpoint}${qs ? `?${qs}` : ''}`;
      const nexonRes = await safeFetch(targetUrl, {
        headers: {
          'x-nxopen-api-key': activeKey,
          'Content-Type': 'application/json',
        },
      }, 8000);

      const json = await nexonRes.json().catch(() => null);
      if (!nexonRes.ok) {
        const errName = json?.error?.name || '';
        const errMsg = json?.error?.message || `넥슨 API 응답 오류 (${nexonRes.status})`;
        const maint = parseNexonMaintenance(nexonRes.status, json);
        return res.status(nexonRes.status).json({
          success: false,
          errorCode: errName,
          isMaintenance: !!maint,
          error: errMsg,
        });
      }

      setCache(cacheKey, json, endpoint.startsWith('notice-') ? 5 * 60 * 1000 : 60 * 1000);
      return res.json({ success: true, data: json });
    } catch (err: any) {
      return res.status(502).json({
        success: false,
        error: err?.message || '넥슨 Open API 통신 중 오류가 발생했습니다.',
      });
    }
  });

  // Server-side Persistent Storage
  app.get(['/api/db/load', '/api/storage'], (req, res) => {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf-8');
        const json = JSON.parse(raw);
        return res.json({ success: true, data: json });
      }
      return res.json({ success: true, data: null });
    } catch (err: any) {
      console.error('Load DB error:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post(['/api/db/save', '/api/storage'], (req, res) => {
    try {
      let payload = req.body;
      if (typeof payload === 'string') {
        try {
          payload = JSON.parse(payload);
        } catch (_) {}
      }
      if (payload && typeof payload === 'object') {
        fs.writeFileSync(DATA_FILE, JSON.stringify(payload, null, 2), 'utf-8');
      }
      return res.json({ success: true });
    } catch (err: any) {
      console.error('Save DB error:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post('/api/db/reset', (req, res) => {
    try {
      if (fs.existsSync(DATA_FILE)) {
        fs.unlinkSync(DATA_FILE);
      }
      if (fs.existsSync(API_KEY_FILE)) {
        fs.unlinkSync(API_KEY_FILE);
      }
      apiCache.clear();
      imageMemoryCache.clear();
      ocidToApiKeyMap.clear();

      return res.json({ success: true, message: '모든 데이터 및 API 키가 완전히 초기화되었습니다.' });
    } catch (err: any) {
      console.error('Reset DB error:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  });
}

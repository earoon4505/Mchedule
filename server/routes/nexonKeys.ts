import express from 'express';
import fs from 'fs';
import {
  API_KEY_FILE,
  ApiKeyRecord,
  apiCache,
  getActiveApiKey,
  getAllActiveApiKeys,
  getSavedApiKeys,
  ocidToApiKeyMap,
  saveApiKeys,
} from '../storage';
import { parseNexonMaintenance, safeFetch } from '../http';

export function registerNexonKeyRoutes(app: express.Express) {
  // API 상태 확인
  app.get('/api/nexon/status', (req, res) => {
    const keys = getAllActiveApiKeys(req);
    const activeKey = getActiveApiKey(req);
    const hasApiKey = activeKey.length > 0;
    res.json({
      hasApiKey,
      count: keys.length,
      serverTime: new Date().toISOString(),
    });
  });

  // 등록된 전체 API 키 목록 조회 (보안 마스킹 없이 원본 제공)
  app.get('/api/nexon/keys', (req, res) => {
    const keys = getSavedApiKeys();
    return res.json({
      success: true,
      keys,
      count: keys.length,
    });
  });

  // 신규 API 키 추가 (별칭 지정 가능, 미입력 시 'API1', 'API2' 자동 생성)
  app.post('/api/nexon/keys', (req, res) => {
    try {
      const { apiKey, alias } = req.body || {};
      if (!apiKey || typeof apiKey !== 'string' || apiKey.trim().length === 0) {
        return res.status(400).json({ success: false, error: '유효한 API 키를 입력해주세요.' });
      }

      const trimmedKey = apiKey.trim();
      const keys = getSavedApiKeys();

      // 중복 체크
      if (keys.some((k) => k.apiKey === trimmedKey)) {
        return res.status(400).json({ success: false, error: '이미 등록되어 있는 API 키입니다.' });
      }

      let assignedAlias = (alias && typeof alias === 'string' && alias.trim().length > 0)
        ? alias.trim()
        : `API ${keys.length + 1}`;

      if (keys.some((k) => k.alias === assignedAlias)) {
        assignedAlias = `API ${keys.length + 1}`;
      }

      const newRecord: ApiKeyRecord = {
        id: `key_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        alias: assignedAlias,
        apiKey: trimmedKey,
        createdAt: new Date().toISOString(),
      };

      keys.push(newRecord);
      saveApiKeys(keys);

      return res.json({
        success: true,
        keys,
        newKey: newRecord,
        message: `'${assignedAlias}' API 키가 성공적으로 등록되었습니다.`,
      });
    } catch (err: any) {
      console.error('Failed to add API key:', err);
      return res.status(500).json({ success: false, error: err.message || 'API 키 등록 실패' });
    }
  });

  // [백업 복원 전용] 백업 파일로부터 API 키 목록 일괄 복원
  app.post('/api/nexon/keys/restore', (req, res) => {
    try {
      const { keys } = req.body || {};
      if (!Array.isArray(keys)) {
        return res.status(400).json({ success: false, error: '유효한 API 키 목록 형식이 아닙니다.' });
      }

      const validRecords: ApiKeyRecord[] = keys
        .filter((k: any) => k && typeof k.apiKey === 'string' && k.apiKey.trim().length > 0)
        .map((k: any, idx: number) => ({
          id: k.id && typeof k.id === 'string' ? k.id : `key_${Date.now()}_${idx}`,
          alias: k.alias && typeof k.alias === 'string' && k.alias.trim().length > 0 ? k.alias.trim() : `API ${idx + 1}`,
          apiKey: k.apiKey.trim(),
          createdAt: k.createdAt || new Date().toISOString(),
        }));

      saveApiKeys(validRecords);

      return res.json({
        success: true,
        keys: validRecords,
        count: validRecords.length,
        message: `${validRecords.length}개의 API 키가 성공적으로 복원되었습니다.`,
      });
    } catch (err: any) {
      console.error('Failed to restore API keys:', err);
      return res.status(500).json({ success: false, error: err.message || 'API 키 일괄 복원 실패' });
    }
  });

  // API 키 정보(alias 및 apiKey) 수정
  app.put('/api/nexon/keys/:id', (req, res) => {
    try {
      const { id } = req.params;
      const { alias, apiKey } = req.body || {};

      if (!alias && !apiKey) {
        return res.status(400).json({ success: false, error: '변경할 별칭 또는 API 키를 입력해주세요.' });
      }

      const keys = getSavedApiKeys();
      const targetIndex = keys.findIndex((k) => k.id === id);
      if (targetIndex === -1) {
        return res.status(404).json({ success: false, error: '해당 API 키를 찾을 수 없습니다.' });
      }

      if (alias && typeof alias === 'string' && alias.trim().length > 0) {
        keys[targetIndex].alias = alias.trim();
      }

      if (apiKey && typeof apiKey === 'string' && apiKey.trim().length > 0) {
        const trimmedKey = apiKey.trim();
        if (keys.some((k, idx) => idx !== targetIndex && k.apiKey === trimmedKey)) {
          return res.status(400).json({ success: false, error: '이미 다른 항목에 등록되어 있는 API 키입니다.' });
        }
        keys[targetIndex].apiKey = trimmedKey;
        ocidToApiKeyMap.clear();
      }

      saveApiKeys(keys);

      return res.json({
        success: true,
        keys,
        message: 'API 키 정보가 성공적으로 변경되었습니다.',
      });
    } catch (err: any) {
      console.error('Failed to update API key:', err);
      return res.status(500).json({ success: false, error: err.message || 'API 키 수정 실패' });
    }
  });

  // 특정 API 키 삭제
  app.delete('/api/nexon/keys/:id', (req, res) => {
    try {
      const { id } = req.params;
      const keys = getSavedApiKeys();
      const filtered = keys.filter((k) => k.id !== id);

      if (filtered.length === keys.length) {
        return res.status(404).json({ success: false, error: '삭제할 API 키를 찾을 수 없습니다.' });
      }

      saveApiKeys(filtered);
      ocidToApiKeyMap.clear();

      return res.json({
        success: true,
        keys: filtered,
        message: 'API 키가 삭제되었습니다.',
      });
    } catch (err: any) {
      console.error('Failed to delete API key:', err);
      return res.status(500).json({ success: false, error: err.message || 'API 키 삭제 실패' });
    }
  });

  // 기존 API 키 상세 정보 조회 (하위 호환성)
  app.get('/api/nexon/key', (req, res) => {
    const keys = getSavedApiKeys();
    const apiKey = getActiveApiKey();
    const hasCustomKey = keys.length > 0;

    res.json({
      success: true,
      hasApiKey: apiKey.length > 0,
      keys,
      count: keys.length,
      isCustomSaved: hasCustomKey,
      isFromEnv: !hasCustomKey && (process.env.NEXON_API_KEY || '').trim().length > 0,
    });
  });

  // 기존 API 키 등록 (단일 등록 시 자동 별칭으로 추가)
  app.post('/api/nexon/key', (req, res) => {
    try {
      const { apiKey, alias } = req.body || {};
      if (!apiKey || typeof apiKey !== 'string' || apiKey.trim().length === 0) {
        return res.status(400).json({ success: false, error: '유효한 API 키를 입력해주세요.' });
      }

      const trimmedKey = apiKey.trim();
      const keys = getSavedApiKeys();

      let assignedAlias = (alias && typeof alias === 'string' && alias.trim().length > 0)
        ? alias.trim()
        : `API${keys.length + 1}`;

      const existingIdx = keys.findIndex((k) => k.apiKey === trimmedKey);
      if (existingIdx !== -1) {
        return res.json({
          success: true,
          hasApiKey: true,
          keys,
          message: '이미 등록된 키입니다.',
        });
      }

      const newRecord: ApiKeyRecord = {
        id: `key_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        alias: assignedAlias,
        apiKey: trimmedKey,
        createdAt: new Date().toISOString(),
      };

      keys.push(newRecord);
      saveApiKeys(keys);

      return res.json({
        success: true,
        hasApiKey: true,
        keys,
        message: 'API 키가 성공적으로 등록되었습니다.',
      });
    } catch (err: any) {
      console.error('Failed to save API key:', err);
      return res.status(500).json({ success: false, error: err.message || 'API 키 저장 실패' });
    }
  });

  // 전체 API 키 삭제 (지우기)
  app.delete('/api/nexon/key', (req, res) => {
    try {
      if (fs.existsSync(API_KEY_FILE)) {
        fs.unlinkSync(API_KEY_FILE);
      }
      apiCache.clear();

      const envKey = (process.env.NEXON_API_KEY || '').trim();
      const hasEnvKey = envKey.length > 0;

      return res.json({
        success: true,
        hasApiKey: hasEnvKey,
        keys: [],
        isFromEnv: hasEnvKey,
        message: '등록된 모든 API 키가 삭제되었습니다.',
      });
    } catch (err: any) {
      console.error('Failed to delete API key:', err);
      return res.status(500).json({ success: false, error: err.message || 'API 키 삭제 실패' });
    }
  });

  // API 키 유효성 테스트 (실제 넥슨 API 핑 확인)
  app.post('/api/nexon/key/test', async (req, res) => {
    const { apiKey: customKey } = req.body || {};
    const targetKey = (customKey && typeof customKey === 'string' && customKey.trim())
      ? customKey.trim()
      : getActiveApiKey(req);

    if (!targetKey) {
      return res.status(400).json({ success: false, error: '검증할 API 키가 없습니다.' });
    }

    try {
      const { characterName } = req.body || {};
      const testChar = (characterName && typeof characterName === 'string' && characterName.trim()) ? characterName.trim() : '메이플용사';

      const testUrl = `https://open.api.nexon.com/maplestory/v1/id?character_name=${encodeURIComponent(testChar)}`;
      const testRes = await safeFetch(testUrl, {
        headers: {
          'x-nxopen-api-key': targetKey,
          'Content-Type': 'application/json',
        },
      }, 7000);

      const testJson = await testRes.json().catch(() => ({}));

      if (!testRes.ok) {
        const errName = testJson?.error?.name || '';
        const errMsg = testJson?.error?.message || '';

        // 캐릭터명이 없는 경우(OPENAPI00004)는 API 키 자체는 유효함
        if (errName === 'OPENAPI00004') {
          return res.json({
            success: true,
            message: 'NEXON Open API 연결 테스트에 성공했습니다!',
          });
        }

        const maint = parseNexonMaintenance(testRes.status, testJson);
        if (maint) {
          return res.status(testRes.status >= 400 ? testRes.status : 503).json({
            success: false,
            isMaintenance: true,
            maintenanceType: maint.maintenanceType,
            errorCode: maint.errorCode,
            statusCode: maint.statusCode,
            error: maint.error,
          });
        }

        return res.status(400).json({
          success: false,
          error: errMsg || '유효하지 않은 API 키이거나 권한이 없습니다. 키를 다시 확인해주세요.',
        });
      }

      return res.json({
        success: true,
        message: 'NEXON Open API 연결 테스트에 성공했습니다!',
      });
    } catch (err: any) {
      return res.status(502).json({
        success: false,
        isNetworkError: true,
        error: err.message || '연결 테스트 중 네트워크 오류가 발생했습니다.',
      });
    }
  });
}

import { ApiKeyItem } from '../../types';
import { isWeb, LOCAL_STORAGE_DATA_KEY, LOCAL_STORAGE_WEB_KEYS_KEY } from '../../utils/platform';
import {
  ApiKeyInfo,
  NexonServerCheckResult,
  detectNexonMaintenanceInfo,
  dispatchNexonMaintenance,
  getRequestHeaders,
  getWebLocalApiKeys,
  maskApiKey,
  saveWebLocalApiKeys,
} from './shared';

export async function checkServerApiStatus(): Promise<{ hasApiKey: boolean; count?: number; maskedKey?: string; serverTime: string }> {
  if (isWeb) {
    const keys = getWebLocalApiKeys();
    const hasKey = keys.length > 0;
    return {
      hasApiKey: hasKey,
      count: keys.length,
      maskedKey: hasKey ? maskApiKey(keys[0].apiKey) : '',
      serverTime: new Date().toISOString(),
    };
  }

  try {
    const res = await fetch('/api/nexon/status');
    if (!res.ok) throw new Error('Status check failed');
    return await res.json();
  } catch (e) {
    return { hasApiKey: false, serverTime: new Date().toISOString() };
  }
}

export async function getApiKeyInfo(): Promise<ApiKeyInfo> {
  if (isWeb) {
    const keys = getWebLocalApiKeys();
    const hasKey = keys.length > 0;
    return {
      success: true,
      hasApiKey: hasKey,
      maskedKey: hasKey ? maskApiKey(keys[0].apiKey) : '',
      keys,
      count: keys.length,
      isCustomSaved: hasKey,
      isFromEnv: false,
      savedAt: keys[0]?.createdAt || null,
    };
  }

  try {
    const res = await fetch('/api/nexon/key');
    if (!res.ok) throw new Error('Failed to fetch api key info');
    return await res.json();
  } catch (e) {
    return { success: false, hasApiKey: false, maskedKey: '', keys: [] };
  }
}

export async function fetchApiKeys(): Promise<{ success: boolean; keys: ApiKeyItem[]; count?: number; error?: string }> {
  if (isWeb) {
    const keys = getWebLocalApiKeys();
    return { success: true, keys, count: keys.length };
  }

  try {
    const res = await fetch('/api/nexon/keys');
    const json = await res.json();
    if (!res.ok || !json.success) {
      return { success: false, keys: [], error: json.error || 'API 키 목록을 불러오지 못했습니다.' };
    }
    return { success: true, keys: json.keys || [], count: json.count || 0 };
  } catch (e: any) {
    return { success: false, keys: [], error: e.message || '네트워크 오류가 발생했습니다.' };
  }
}

export async function addApiKey(apiKey: string, alias?: string): Promise<{ success: boolean; keys?: ApiKeyItem[]; newKey?: ApiKeyItem; message?: string; error?: string }> {
  if (isWeb) {
    if (!apiKey || typeof apiKey !== 'string' || apiKey.trim().length === 0) {
      return { success: false, error: '유효한 API 키를 입력해주세요.' };
    }
    const trimmed = apiKey.trim();
    const keys = getWebLocalApiKeys();
    if (keys.some((k) => k.apiKey === trimmed)) {
      return { success: false, error: '이미 등록되어 있는 API 키입니다.' };
    }

    let assignedAlias = (alias && typeof alias === 'string' && alias.trim().length > 0)
      ? alias.trim()
      : `API ${keys.length + 1}`;

    if (keys.some((k) => k.alias === assignedAlias)) {
      assignedAlias = `API ${keys.length + 1}`;
    }

    const newRecord: ApiKeyItem = {
      id: `key_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      alias: assignedAlias,
      apiKey: trimmed,
      createdAt: new Date().toISOString(),
    };

    keys.push(newRecord);
    saveWebLocalApiKeys(keys);

    return {
      success: true,
      keys,
      newKey: newRecord,
      message: `'${assignedAlias}' API 키가 성공적으로 등록되었습니다.`,
    };
  }

  try {
    const res = await fetch('/api/nexon/keys', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiKey, alias }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      return { success: false, error: json.error || 'API 키 등록에 실패했습니다.' };
    }
    return { success: true, keys: json.keys, newKey: json.newKey, message: json.message };
  } catch (e: any) {
    return { success: false, error: e.message || '네트워크 오류가 발생했습니다.' };
  }
}

export async function updateApiKey(
  id: string,
  updates: { alias?: string; apiKey?: string }
): Promise<{ success: boolean; keys?: ApiKeyItem[]; message?: string; error?: string }> {
  const { alias, apiKey } = updates;
  if (!alias && !apiKey) {
    return { success: false, error: '변경할 별칭 또는 API 키를 입력해주세요.' };
  }

  if (isWeb) {
    const keys = getWebLocalApiKeys();
    const idx = keys.findIndex((k) => k.id === id);
    if (idx === -1) {
      return { success: false, error: '해당 API 키를 찾을 수 없습니다.' };
    }

    if (alias && alias.trim().length > 0) {
      keys[idx].alias = alias.trim();
    }

    if (apiKey && apiKey.trim().length > 0) {
      const trimmedKey = apiKey.trim();
      if (keys.some((k, i) => i !== idx && k.apiKey === trimmedKey)) {
        return { success: false, error: '이미 다른 항목에 등록되어 있는 API 키입니다.' };
      }
      keys[idx].apiKey = trimmedKey;
    }

    saveWebLocalApiKeys(keys);
    return { success: true, keys, message: 'API 키 정보가 성공적으로 변경되었습니다.' };
  }

  try {
    const res = await fetch(`/api/nexon/keys/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ alias, apiKey }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      return { success: false, error: json.error || 'API 키 정보 수정에 실패했습니다.' };
    }
    return { success: true, keys: json.keys, message: json.message };
  } catch (e: any) {
    return { success: false, error: e.message || '네트워크 오류가 발생했습니다.' };
  }
}

export async function updateApiKeyAlias(id: string, alias: string): Promise<{ success: boolean; keys?: ApiKeyItem[]; message?: string; error?: string }> {
  return updateApiKey(id, { alias });
}

export async function removeApiKey(id: string): Promise<{ success: boolean; keys?: ApiKeyItem[]; message?: string; error?: string }> {
  if (isWeb) {
    const keys = getWebLocalApiKeys();
    const filtered = keys.filter((k) => k.id !== id);
    if (filtered.length === keys.length) {
      return { success: false, error: '삭제할 API 키를 찾을 수 없습니다.' };
    }
    saveWebLocalApiKeys(filtered);
    return { success: true, keys: filtered, message: 'API 키가 삭제되었습니다.' };
  }

  try {
    const res = await fetch(`/api/nexon/keys/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      return { success: false, error: json.error || 'API 키 삭제에 실패했습니다.' };
    }
    return { success: true, keys: json.keys, message: json.message };
  } catch (e: any) {
    return { success: false, error: e.message || '네트워크 오류가 발생했습니다.' };
  }
}

// [백업 복원 전용] 백업 파일로부터 API 키 목록 일괄 복원 및 동기화
export async function restoreApiKeys(keys: ApiKeyItem[]): Promise<{ success: boolean; keys?: ApiKeyItem[]; message?: string; error?: string }> {
  if (!Array.isArray(keys)) {
    return { success: false, error: '유효한 API 키 목록이 아닙니다.' };
  }

  if (isWeb) {
    try {
      saveWebLocalApiKeys(keys);
      if (typeof window !== 'undefined') {
        localStorage.setItem('mapleschedule_cached_apikeys_v1', JSON.stringify(keys));
        window.dispatchEvent(new Event('storage'));
      }
      return { success: true, keys, message: `${keys.length}개의 API 키가 복원되었습니다.` };
    } catch (e: any) {
      return { success: false, error: e.message || '웹 로컬스토리지 저장 실패' };
    }
  }

  try {
    const res = await fetch('/api/nexon/keys/restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ keys }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      return { success: false, error: json.error || '데스크톱 API 키 복원 실패' };
    }
    if (typeof window !== 'undefined') {
      localStorage.setItem('mapleschedule_cached_apikeys_v1', JSON.stringify(json.keys || keys));
      window.dispatchEvent(new Event('storage'));
    }
    return { success: true, keys: json.keys, message: json.message };
  } catch (e: any) {
    return { success: false, error: e.message || '네트워크 오류가 발생했습니다.' };
  }
}

export async function saveApiKey(apiKey: string, alias?: string): Promise<{ success: boolean; maskedKey?: string; keys?: ApiKeyItem[]; error?: string }> {
  if (isWeb) {
    const result = await addApiKey(apiKey, alias);
    return {
      success: result.success,
      maskedKey: maskApiKey(apiKey),
      keys: result.keys,
      error: result.error,
    };
  }

  try {
    const res = await fetch('/api/nexon/key', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiKey, alias }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      return { success: false, error: json.error || 'API 키 저장에 실패했습니다.' };
    }
    return { success: true, maskedKey: json.maskedKey, keys: json.keys };
  } catch (e: any) {
    return { success: false, error: e.message || '네트워크 오류가 발생했습니다.' };
  }
}

export async function deleteApiKey(): Promise<{ success: boolean; hasApiKey?: boolean; error?: string }> {
  if (isWeb) {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(LOCAL_STORAGE_WEB_KEYS_KEY);
    }
    return { success: true, hasApiKey: false };
  }

  try {
    const res = await fetch('/api/nexon/key', {
      method: 'DELETE',
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      return { success: false, error: json.error || 'API 키 삭제에 실패했습니다.' };
    }
    return { success: true, hasApiKey: json.hasApiKey };
  } catch (e: any) {
    return { success: false, error: e.message || '네트워크 오류가 발생했습니다.' };
  }
}

export async function testApiKey(apiKey?: string): Promise<{ success: boolean; message?: string; error?: string }> {
  if (isWeb) {
    const targetKey = apiKey?.trim() || getWebLocalApiKeys()[0]?.apiKey;
    if (!targetKey) {
      return { success: false, error: '검증할 API 키가 없습니다.' };
    }
    try {
      const res = await fetch(`https://open.api.nexon.com/maplestory/v1/id?character_name=${encodeURIComponent('메이플용사')}`, {
        headers: {
          'x-nxopen-api-key': targetKey,
          'Content-Type': 'application/json',
        },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const errName = data?.error?.name || '';
        const errMsg = data?.error?.message || '';

        if (errName === 'OPENAPI00004') {
          return {
            success: true,
            message: 'NEXON Open API 연결 테스트에 성공했습니다!',
          };
        }

        const detected = detectNexonMaintenanceInfo(res.status, data);
        if (detected.isMaintenance) {
          dispatchNexonMaintenance(detected.type, detected.message, res.status);
          return {
            success: false,
            error: detected.message,
          };
        }

        return {
          success: false,
          error: errMsg || '유효하지 않은 API 키이거나 권한이 없습니다. 키를 다시 확인해주세요.',
        };
      }
      return {
        success: true,
        message: 'NEXON Open API 연결 테스트에 성공했습니다!',
      };
    } catch (e: any) {
      return { success: false, error: e.message || '네트워크 오류가 발생했습니다.' };
    }
  }

  try {
    const headers = getRequestHeaders({ 'Content-Type': 'application/json' });
    const res = await fetch('/api/nexon/key/test', {
      method: 'POST',
      headers,
      body: JSON.stringify({ apiKey }),
    });
    const json = await res.json();
    if (json.isMaintenance) {
      dispatchNexonMaintenance(json.maintenanceType || 'api_maintenance', json.error, res.status);
      return { success: false, error: json.error || '넥슨 서버 점검 중입니다.' };
    }
    if (!res.ok || !json.success) {
      return { success: false, error: json.error || 'API 키 검증에 실패했습니다.' };
    }
    return { success: true, message: json.message };
  } catch (e: any) {
    return { success: false, error: e.message || '네트워크 오류가 발생했습니다.' };
  }
}

// 넥슨 Open API 상태 경량 점검 함수 (웹/데스크톱 듀얼 지원)
export async function checkNexonServerStatus(): Promise<NexonServerCheckResult> {
  try {
    let activeKey = '';
    if (isWeb) {
      const keys = getWebLocalApiKeys();
      if (keys.length > 0) activeKey = keys[0].apiKey;
    } else {
      const keyRes = await fetchApiKeys();
      if (keyRes.keys && keyRes.keys.length > 0) activeKey = keyRes.keys[0].apiKey;
    }

    if (!activeKey && typeof window !== 'undefined') {
      try {
        const cachedRaw = localStorage.getItem('mapleschedule_cached_apikeys_v1');
        if (cachedRaw) {
          const cached = JSON.parse(cachedRaw);
          if (Array.isArray(cached) && cached[0]?.apiKey) activeKey = cached[0].apiKey;
        }
      } catch (_) {}
    }

    if (!activeKey && isWeb) {
      return { isMaintenance: false, type: 'none' };
    }

    let testCharName = '메이플용사';
    if (typeof window !== 'undefined') {
      try {
        const rawData = localStorage.getItem(LOCAL_STORAGE_DATA_KEY);
        if (rawData) {
          const parsed = JSON.parse(rawData);
          if (Array.isArray(parsed?.characters) && parsed.characters[0]?.characterName) {
            testCharName = parsed.characters[0].characterName;
          }
        }
      } catch (_) {}
    }

    let status = 200;
    let errJson: any = null;

    if (isWeb) {
      const testRes = await fetch(
        `https://open.api.nexon.com/maplestory/v1/id?character_name=${encodeURIComponent(testCharName)}`,
        {
          headers: {
            'x-nxopen-api-key': activeKey,
            'Content-Type': 'application/json',
          },
        }
      );
      status = testRes.status;
      errJson = await testRes.json().catch(() => ({}));
    } else {
      const testRes = await fetch('/api/nexon/key/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: activeKey, characterName: testCharName }),
      });
      status = testRes.status;
      errJson = await testRes.json().catch(() => ({}));
    }

    const detected = detectNexonMaintenanceInfo(status, errJson);
    if (detected.isMaintenance) {
      const result: NexonServerCheckResult = {
        isMaintenance: true,
        type: detected.type,
        statusCode: status,
        errorCode: detected.errorCode,
        message: detected.message,
      };
      dispatchNexonMaintenance(result.type, result.message, status, detected.errorCode);
      return result;
    }

    dispatchNexonMaintenance('none');
    return { isMaintenance: false, type: 'none', statusCode: status };
  } catch (e: any) {
    return { isMaintenance: false, type: 'none', message: e?.message };
  }
}

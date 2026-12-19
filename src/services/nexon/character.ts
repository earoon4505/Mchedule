import { NexonAccountCharacter, NexonCharacterBasic } from '../../types';
import { isWeb } from '../../utils/platform';
import {
  AccountCharactersResult,
  NexonMaintenanceType,
  SearchCharacterResult,
  SyncSchedulerResult,
  detectNexonMaintenanceInfo,
  dispatchNexonMaintenance,
  getRequestHeaders,
  getWebLocalApiKeys,
} from './shared';

export async function searchNexonCharacter(name: string): Promise<SearchCharacterResult> {
  if (isWeb) {
    try {
      const keys = getWebLocalApiKeys();
      if (keys.length === 0) {
        return {
          success: false,
          error: 'NEXON API 키가 등록되지 않았습니다. 상단 [API 등록] 버튼을 눌러 API 키를 등록해주세요.',
        };
      }
      const activeKey = keys[0].apiKey;

      const idRes = await fetch(`https://open.api.nexon.com/maplestory/v1/id?character_name=${encodeURIComponent(name.trim())}`, {
        headers: { 'x-nxopen-api-key': activeKey, 'Content-Type': 'application/json' },
      });

      if (!idRes.ok) {
        const errJson = await idRes.json().catch(() => ({}));
        return {
          success: false,
          error: errJson.error?.message || `캐릭터를 찾을 수 없습니다. (상태 코드: ${idRes.status})`,
        };
      }

      const idData = (await idRes.json()) as { ocid: string };
      if (!idData.ocid) {
        return { success: false, error: '캐릭터 식별자(OCID)를 가져오지 못했습니다.' };
      }

      const basicRes = await fetch(`https://open.api.nexon.com/maplestory/v1/character/basic?ocid=${encodeURIComponent(idData.ocid)}`, {
        headers: { 'x-nxopen-api-key': activeKey, 'Content-Type': 'application/json' },
      });

      if (!basicRes.ok) {
        const errJson = await basicRes.json().catch(() => ({}));
        return {
          success: false,
          error: errJson.error?.message || '캐릭터 기본 정보 조회에 실패했습니다.',
        };
      }

      const basicData = await basicRes.json();
      return { success: true, data: { ocid: idData.ocid, basic: basicData } };
    } catch (err: any) {
      return { success: false, error: err.message || '네트워크 오류가 발생했습니다.' };
    }
  }

  try {
    const headers = getRequestHeaders();
    const res = await fetch(`/api/nexon/character/search?name=${encodeURIComponent(name.trim())}`, { headers });
    const data = await res.json();
    if (!res.ok || !data.success) {
      return { success: false, error: data.error || '캐릭터 정보를 찾을 수 없습니다.' };
    }
    return { success: true, data: data.data };
  } catch (err: any) {
    return { success: false, error: err.message || '네트워크 오류가 발생했습니다.' };
  }
}

export async function fetchCharacterBasic(
  ocidOrName: { ocid?: string; name?: string },
  force = false,
  apiKeyId?: string
): Promise<{ success: boolean; basic?: NexonCharacterBasic; newOcid?: string; error?: string; isMaintenance?: boolean; maintenanceType?: NexonMaintenanceType; errorCode?: string; statusCode?: number }> {
  if (!isWeb) {
    try {
      const params = new URLSearchParams();
      if (ocidOrName.ocid) params.set('ocid', ocidOrName.ocid);
      if (ocidOrName.name) params.set('name', ocidOrName.name);
      if (apiKeyId) params.set('apiKeyId', apiKeyId);
      if (force) params.set('force', 'true');

      const headers = getRequestHeaders();
      const res = await fetch(`/api/nexon/character/basic?${params.toString()}`, { headers });
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json();
        if (data.isMaintenance) {
          const mType = data.maintenanceType || 'api_maintenance';
          dispatchNexonMaintenance(mType, data.error, res.status, data.errorCode);
          return {
            success: false,
            isMaintenance: true,
            maintenanceType: mType,
            error: data.error,
            errorCode: data.errorCode,
            statusCode: res.status,
          };
        }
        if (res.ok && data.success && data.basic) {
          const freshOcid = data.newOcid || (data.ocid && ocidOrName.ocid && data.ocid !== ocidOrName.ocid ? data.ocid : undefined);
          return { success: true, basic: data.basic, newOcid: freshOcid };
        }
      }
    } catch (_) {}
  }

  try {
    const keys = getWebLocalApiKeys();
    if (keys.length === 0) {
      return { success: false, error: '등록된 API 키가 없습니다.' };
    }

    const preferredKey = apiKeyId ? keys.find((k) => k.id === apiKeyId) : undefined;
    const orderedKeys = preferredKey ? [preferredKey, ...keys.filter((k) => k.id !== apiKeyId)] : keys;

    let targetOcid = ocidOrName.ocid;
    if (!targetOcid && ocidOrName.name) {
      for (const k of orderedKeys) {
        try {
          const idRes = await fetch(`https://open.api.nexon.com/maplestory/v1/id?character_name=${encodeURIComponent(ocidOrName.name.trim())}`, {
            headers: { 'x-nxopen-api-key': k.apiKey, 'Content-Type': 'application/json' },
          });
          if (idRes.ok) {
            const idData = await idRes.json();
            targetOcid = idData.ocid;
            break;
          } else {
            const errJson = await idRes.json().catch(() => ({}));
            const detected = detectNexonMaintenanceInfo(idRes.status, errJson);
            if (detected.isMaintenance) {
              dispatchNexonMaintenance(detected.type, detected.message, idRes.status);
              return { success: false, isMaintenance: true, maintenanceType: detected.type, error: detected.message };
            }
          }
        } catch (_) {}
      }
    }

    if (!targetOcid) {
      return { success: false, error: '캐릭터 OCID를 찾을 수 없습니다.' };
    }

    let basicData: NexonCharacterBasic | null = null;
    let lastMaintResult: { isMaintenance: boolean; type: NexonMaintenanceType; message: string } | null = null;

    for (const k of orderedKeys) {
      try {
        const basicRes = await fetch(`https://open.api.nexon.com/maplestory/v1/character/basic?ocid=${encodeURIComponent(targetOcid)}`, {
          headers: { 'x-nxopen-api-key': k.apiKey, 'Content-Type': 'application/json' },
        });
        if (basicRes.ok) {
          basicData = await basicRes.json();
          break;
        } else {
          const errJson = await basicRes.json().catch(() => ({}));
          const detected = detectNexonMaintenanceInfo(basicRes.status, errJson);
          if (detected.isMaintenance) {
            lastMaintResult = detected;
            dispatchNexonMaintenance(detected.type, detected.message, basicRes.status);
            break;
          }
        }
      } catch (_) {}
    }

    if (lastMaintResult && lastMaintResult.isMaintenance) {
      return { success: false, isMaintenance: true, maintenanceType: lastMaintResult.type, error: lastMaintResult.message };
    }

    let isOcidUpdated = false;
    // 월드리프 등으로 기존 OCID가 만료된 경우 닉네임으로 자동 치유(Self-Healing)
    if (!basicData && ocidOrName.name) {
      for (const k of orderedKeys) {
        try {
          const idRes = await fetch(`https://open.api.nexon.com/maplestory/v1/id?character_name=${encodeURIComponent(ocidOrName.name.trim())}`, {
            headers: { 'x-nxopen-api-key': k.apiKey, 'Content-Type': 'application/json' },
          });
          if (idRes.ok) {
            const idData = await idRes.json();
            if (idData.ocid && idData.ocid !== targetOcid) {
              const freshOcid = idData.ocid;
              for (const k2 of orderedKeys) {
                const retryRes = await fetch(`https://open.api.nexon.com/maplestory/v1/character/basic?ocid=${encodeURIComponent(freshOcid)}`, {
                  headers: { 'x-nxopen-api-key': k2.apiKey, 'Content-Type': 'application/json' },
                });
                if (retryRes.ok) {
                  basicData = await retryRes.json();
                  targetOcid = freshOcid;
                  isOcidUpdated = true;
                  break;
                }
              }
              if (basicData) break;
            }
          }
        } catch (_) {}
      }
    }

    if (basicData) {
      return { success: true, basic: basicData, newOcid: isOcidUpdated ? targetOcid : undefined };
    }

    return { success: false, error: '기본 정보 조회 실패' };
  } catch (e: any) {
    return { success: false, error: e.message || '네트워크 오류' };
  }
}

export async function fetchCharacterCombatPower(
  ocid: string,
  apiKeyId?: string
): Promise<{ success: boolean; combatPower?: string; arcaneForce?: number; authenticForce?: number; error?: string }> {
  if (!ocid || !ocid.trim()) {
    return { success: false, error: 'OCID가 필요합니다.' };
  }

  if (!isWeb) {
    try {
      const params = new URLSearchParams({ ocid: ocid.trim() });
      if (apiKeyId) params.set('apiKeyId', apiKeyId);

      const headers = getRequestHeaders();
      const res = await fetch(`/api/nexon/character/stat?${params.toString()}`, { headers });
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json();
        if (res.ok && data.success) {
          return {
            success: true,
            combatPower: data.combatPower || '0',
            arcaneForce: typeof data.arcaneForce === 'number' ? data.arcaneForce : undefined,
            authenticForce: typeof data.authenticForce === 'number' ? data.authenticForce : undefined,
          };
        }
      }
    } catch (_) {}
  }

  try {
    const keys = getWebLocalApiKeys();
    if (keys.length === 0) {
      return { success: false, error: '등록된 API 키가 없습니다.' };
    }

    const preferredKey = apiKeyId ? keys.find((k) => k.id === apiKeyId) : undefined;
    const orderedKeys = preferredKey ? [preferredKey, ...keys.filter((k) => k.id !== apiKeyId)] : keys;

    for (const k of orderedKeys) {
      try {
        const statRes = await fetch(`https://open.api.nexon.com/maplestory/v1/character/stat?ocid=${encodeURIComponent(ocid.trim())}`, {
          headers: { 'x-nxopen-api-key': k.apiKey, 'Content-Type': 'application/json' },
        });
        if (statRes.ok) {
          const statData = await statRes.json();
          let combatPower = '0';
          let arcaneForce = 0;
          let authenticForce = 0;
          if (Array.isArray(statData.final_stat)) {
            const cpItem = statData.final_stat.find((s: any) => s.stat_name === '전투력');
            if (cpItem && cpItem.stat_value) combatPower = String(cpItem.stat_value);
            const afItem = statData.final_stat.find((s: any) => s.stat_name === '아케인포스');
            if (afItem && afItem.stat_value) arcaneForce = Number(afItem.stat_value) || 0;
            const authItem = statData.final_stat.find((s: any) => s.stat_name === '어센틱포스');
            if (authItem && authItem.stat_value) authenticForce = Number(authItem.stat_value) || 0;
          }
          return { success: true, combatPower, arcaneForce, authenticForce };
        }
      } catch (_) {}
    }
    return { success: false, error: '전투력 정보를 가져오지 못했습니다.' };
  } catch (err: any) {
    return { success: false, error: err.message || '네트워크 오류' };
  }
}

export async function fetchAccountCharacters(force = false): Promise<AccountCharactersResult> {
  if (!isWeb) {
    try {
      const headers = getRequestHeaders();
      const res = await fetch(`/api/nexon/account/characters${force ? '?force=true' : ''}`, { headers });
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json();
        if (res.ok && data.success && Array.isArray(data.characters)) {
          return { success: true, characters: data.characters, count: data.characters.length };
        }
        if (data.error) {
          return { success: false, error: data.error };
        }
      }
    } catch (_) {}
  }

  const keys = getWebLocalApiKeys();
  if (keys.length === 0) {
    return {
      success: false,
      error: 'NEXON API 키가 등록되지 않았습니다. 상단 [API 등록] 버튼을 눌러 먼저 키를 등록해주세요.',
    };
  }

  try {
    const allResults = await Promise.all(
      keys.map(async (k) => {
        try {
          const listRes = await fetch('https://open.api.nexon.com/maplestory/v1/character/list', {
            headers: { 'x-nxopen-api-key': k.apiKey, 'Content-Type': 'application/json' },
          });
          if (!listRes.ok) return [];
          const listData = await listRes.json();
          let rawList: any[] = [];
          if (Array.isArray(listData.account_list)) {
            for (const acc of listData.account_list) {
              if (Array.isArray(acc.character_list)) rawList.push(...acc.character_list);
            }
          } else if (Array.isArray(listData.character_list)) {
            rawList = listData.character_list;
          } else if (Array.isArray(listData)) {
            rawList = listData;
          }
          return rawList.map((c) => ({ ...c, _key: k.apiKey, apiKeyId: k.id, apiKeyAlias: k.alias }));
        } catch (_) {
          return [];
        }
      })
    );

    const seen = new Set<string>();
    const flatList: any[] = [];
    for (const resList of allResults) {
      for (const char of resList) {
        const id = char.ocid || char.character_name;
        if (id && !seen.has(id)) {
          seen.add(id);
          flatList.push(char);
        }
      }
    }

    const mapped: (NexonAccountCharacter & { _key?: string })[] = flatList.map((c) => {
      let cachedImg = '';
      if (typeof window !== 'undefined' && c.ocid) {
        try {
          cachedImg = sessionStorage.getItem(`nexon_avatar_${c.ocid}`) || '';
        } catch (_) {}
      }
      return {
        ocid: c.ocid || '',
        character_name: c.character_name || '',
        world_name: c.world_name || '메이플',
        character_class: c.character_class || '모험가',
        character_level: Number(c.character_level) || 200,
        character_image: c.character_image || cachedImg || '',
        character_gender: c.character_gender || '',
        character_guild_name: c.character_guild_name || '',
        apiKeyId: c.apiKeyId,
        apiKeyAlias: c.apiKeyAlias,
        _key: c._key,
      };
    });

    mapped.sort((a, b) => (b.character_level || 0) - (a.character_level || 0));

    // 상위 레벨 캐릭터(상위 15개) 프로필 사진 보강 (sessionStorage 캐시 적용)
    const missingImgChars = mapped.filter((c) => !c.character_image && c.ocid).slice(0, 15);
    if (missingImgChars.length > 0) {
      for (let i = 0; i < missingImgChars.length; i += 3) {
        const chunk = missingImgChars.slice(i, i + 3);
        await Promise.all(
          chunk.map(async (char) => {
            try {
              const apiKey = char._key || keys[0]?.apiKey;
              if (!apiKey || !char.ocid) return;
              const bRes = await fetch(
                `https://open.api.nexon.com/maplestory/v1/character/basic?ocid=${encodeURIComponent(char.ocid)}`,
                { headers: { 'x-nxopen-api-key': apiKey, 'Content-Type': 'application/json' } }
              );
              if (bRes.ok) {
                const bData = await bRes.json();
                if (bData.character_image) {
                  char.character_image = bData.character_image;
                  try {
                    sessionStorage.setItem(`nexon_avatar_${char.ocid}`, bData.character_image);
                  } catch (_) {}
                }
              }
            } catch (_) {}
          })
        );
      }
    }

    return { success: true, count: mapped.length, characters: mapped };
  } catch (e: any) {
    return { success: false, error: e.message || '계정 캐릭터 목록 조회 오류' };
  }
}

export async function fetchNexonSchedulerState(
  ocid: string,
  force = false,
  customDate?: string,
  characterName?: string,
  apiKeyId?: string
): Promise<SyncSchedulerResult> {
  if (!isWeb) {
    try {
      const params = new URLSearchParams();
      params.set('ocid', ocid);
      if (characterName) params.set('name', characterName);
      if (customDate) params.set('date', customDate);
      if (apiKeyId) params.set('apiKeyId', apiKeyId);
      if (force) params.set('force', 'true');
      const headers = getRequestHeaders();
      const res = await fetch(`/api/nexon/character/scheduler?${params.toString()}`, { headers });
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json();
        if (data.isMaintenance) {
          const mType = data.maintenanceType || 'api_maintenance';
          dispatchNexonMaintenance(mType, data.error, res.status, data.errorCode);
          return { success: false, isMaintenance: true, maintenanceType: mType, error: data.error, isMockOrEmpty: true };
        }
        if (res.ok && data.success && data.data) {
          return {
            success: true,
            data: data.data,
            isMockOrEmpty: false,
            newOcid: data.newOcid || (data.ocid && data.ocid !== ocid ? data.ocid : undefined),
          };
        }
        if (data.error) {
          return { success: false, error: data.error, isMockOrEmpty: true };
        }
      }
    } catch (_) {}
  }

  const keys = getWebLocalApiKeys();
  if (keys.length === 0) {
    return {
      success: false,
      error: '등록된 NEXON API 키가 없습니다. 상단 [API 등록]에서 키를 등록해주세요.',
      isMockOrEmpty: true,
    };
  }

  const preferredKey = apiKeyId ? keys.find((k) => k.id === apiKeyId) : undefined;
  const orderedKeys = preferredKey ? [preferredKey, ...keys.filter((k) => k.id !== apiKeyId)] : keys;

  const dateParam = customDate ? `&date=${encodeURIComponent(customDate)}` : '';
  const targetUrl = `https://open.api.nexon.com/maplestory/v1/scheduler/character-state?ocid=${encodeURIComponent(ocid)}${dateParam}`;

  let lastError = '스케줄러 상태 조회 실패';
  for (const k of orderedKeys) {
    try {
      const res = await fetch(targetUrl, {
        headers: { 'x-nxopen-api-key': k.apiKey, 'Content-Type': 'application/json' },
      });

      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const json = await res.json();
        if (res.ok) {
          let questHistoryData: any = null;
          try {
            const qDateParam = customDate ? `&date=${encodeURIComponent(customDate)}` : '';
            const qUrl = `https://open.api.nexon.com/maplestory/v1/character/quest-history?ocid=${encodeURIComponent(ocid)}${qDateParam}`;
            const qRes = await fetch(qUrl, {
              headers: { 'x-nxopen-api-key': k.apiKey, 'Content-Type': 'application/json' },
            }).catch(() => null);
            if (qRes && qRes.ok) questHistoryData = await qRes.json().catch(() => null);
          } catch (_) {}

          const combined = {
            ...(json && typeof json === 'object' ? json : {}),
            scheduler: json,
            quest_history: questHistoryData,
          };

          return { success: true, data: combined, isMockOrEmpty: false };
        }

        const detected = detectNexonMaintenanceInfo(res.status, json);
        if (detected.isMaintenance) {
          dispatchNexonMaintenance(detected.type, detected.message, res.status);
          return {
            success: false,
            isMaintenance: true,
            maintenanceType: detected.type,
            error: detected.message,
            isMockOrEmpty: true,
          };
        }

        if (res.status === 400 || res.status === 403) {
          lastError = json.error?.message || `권한 오류 (${res.status})`;
          continue;
        }
        return { success: false, error: json.error?.message || `넥슨 API 오류 (${res.status})`, isMockOrEmpty: true };
      }
    } catch (err: any) {
      lastError = err.message || '네트워크 오류';
    }
  }

  // 월드리프 등으로 OCID가 만료된 경우 닉네임 기반 자동 치유(Self-Healing)
  if (characterName) {
    for (const k of orderedKeys) {
      try {
        const idRes = await fetch(`https://open.api.nexon.com/maplestory/v1/id?character_name=${encodeURIComponent(characterName.trim())}`, {
          headers: { 'x-nxopen-api-key': k.apiKey, 'Content-Type': 'application/json' },
        });
        if (idRes.ok) {
          const idData = await idRes.json();
          if (idData.ocid && idData.ocid !== ocid) {
            const freshOcid = idData.ocid;
            const freshUrl = `https://open.api.nexon.com/maplestory/v1/scheduler/character-state?ocid=${encodeURIComponent(freshOcid)}${dateParam}`;
            for (const k2 of orderedKeys) {
              const res2 = await fetch(freshUrl, {
                headers: { 'x-nxopen-api-key': k2.apiKey, 'Content-Type': 'application/json' },
              });
              const ct2 = res2.headers.get('content-type') || '';
              if (ct2.includes('application/json')) {
                const json2 = await res2.json();
                if (res2.ok) {
                  return { success: true, data: json2, isMockOrEmpty: false, newOcid: freshOcid };
                }
              }
            }
            break;
          }
        }
      } catch (_) {}
    }
  }

  return { success: false, error: lastError, isMockOrEmpty: true };
}

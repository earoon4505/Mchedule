import express from 'express';
import {
  ApiKeyRecord,
  IMAGE_CACHE_TTL_MS,
  MAX_IMAGE_CACHE_SIZE,
  getActiveApiKey,
  getActiveApiKeyRecords,
  getAllActiveApiKeys,
  getFromCache,
  imageMemoryCache,
  ocidToApiKeyMap,
  setCache,
} from '../storage';
import {
  getKSTDateString,
  mapConcurrent,
  parseNexonMaintenance,
  parseTrustedImageUrl,
  safeFetch,
} from '../http';

export function registerNexonCharacterRoutes(app: express.Express) {
  // 캐릭터 프로필 이미지 프록시 (CORS/CDN/보안 제약 없이 100% 안정 표시)
  app.get('/api/proxy/image', async (req, res) => {
    let imageUrl = req.query.url as string;
    if (!imageUrl || typeof imageUrl !== 'string') {
      return res.status(400).send('Image URL required');
    }

    try {
      imageUrl = imageUrl.trim();
      if (imageUrl.startsWith('%')) {
        try {
          imageUrl = decodeURIComponent(imageUrl);
        } catch (_) {}
      }

      // SSRF 및 API 키 유출 방지: 허용된 넥슨/CDN 도메인만 프록시
      const parsedUrl = parseTrustedImageUrl(imageUrl);
      if (!parsedUrl) {
        return res.status(400).send('Disallowed image URL');
      }
      const normalizedUrl = parsedUrl.toString();

      const cached = imageMemoryCache.get(normalizedUrl);
      if (cached && Date.now() - cached.timestamp < IMAGE_CACHE_TTL_MS) {
        res.setHeader('Content-Type', cached.contentType);
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.send(cached.buffer);
      }

      const headers: Record<string, string> = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
      };

      const apiKey = getActiveApiKey(req);
      if (apiKey && parsedUrl.hostname.toLowerCase() === 'open.api.nexon.com') {
        headers['x-nxopen-api-key'] = apiKey;
      }

      let imgRes = await safeFetch(normalizedUrl, { headers }, 6000).catch(() => null);
      if (!imgRes || !imgRes.ok) {
        imgRes = await safeFetch(normalizedUrl, {}, 6000).catch(() => null);
      }

      if (!imgRes || !imgRes.ok) {
        return res.status(imgRes ? imgRes.status : 504).send('Failed to fetch image');
      }

      const contentType = imgRes.headers.get('content-type') || 'image/png';
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      const arrayBuffer = await imgRes.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      if (imageMemoryCache.size >= MAX_IMAGE_CACHE_SIZE) {
        const firstKey = imageMemoryCache.keys().next().value;
        if (firstKey) imageMemoryCache.delete(firstKey);
      }
      imageMemoryCache.set(normalizedUrl, {
        buffer,
        contentType,
        timestamp: Date.now(),
      });

      return res.send(buffer);
    } catch (err) {
      return res.status(500).send('Image proxy error');
    }
  });

  // 캐릭터 검색 및 기본 정보 조회
  app.get('/api/nexon/character/search', async (req, res) => {
    const name = req.query.name as string;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, error: '캐릭터명을 입력해주세요.' });
    }

    const apiKey = getActiveApiKey(req);
    if (!apiKey) {
      return res.status(400).json({
        success: false,
        error: 'NEXON API 키가 등록되지 않았습니다. 상단 [API 등록] 버튼을 눌러 API 키를 등록해주세요.',
      });
    }

    const force = req.query.force === 'true';
    const cacheKey = `search_${name.trim().toLowerCase()}`;
    if (!force) {
      const cached = getFromCache(cacheKey);
      if (cached) {
        return res.json({ success: true, data: cached, cached: true });
      }
    }

    try {
      const idUrl = `https://open.api.nexon.com/maplestory/v1/id?character_name=${encodeURIComponent(name.trim())}`;
      const idRes = await safeFetch(idUrl, {
        headers: { 'x-nxopen-api-key': apiKey, 'Content-Type': 'application/json' },
      }, 7000);

      if (!idRes.ok) {
        const errJson = await idRes.json().catch(() => ({}));
        return res.status(idRes.status).json({
          success: false,
          error: errJson.error?.message || `캐릭터를 찾을 수 없습니다. (상태 코드: ${idRes.status})`,
        });
      }

      const idData = (await idRes.json()) as { ocid: string };
      if (!idData.ocid) {
        return res.status(404).json({ success: false, error: '캐릭터 식별자(OCID)를 가져오지 못했습니다.' });
      }

      const basicUrl = `https://open.api.nexon.com/maplestory/v1/character/basic?ocid=${encodeURIComponent(idData.ocid)}`;
      const basicRes = await safeFetch(basicUrl, {
        headers: { 'x-nxopen-api-key': apiKey, 'Content-Type': 'application/json' },
      }, 7000);

      if (!basicRes.ok) {
        const errJson = await basicRes.json().catch(() => ({}));
        return res.status(basicRes.status).json({
          success: false,
          error: errJson.error?.message || '캐릭터 기본 정보 조회에 실패했습니다.',
        });
      }

      const basicData = await basicRes.json();
      const result = { ocid: idData.ocid, basic: basicData };

      setCache(cacheKey, result, 5 * 60 * 1000);
      setCache(`basic_${idData.ocid}`, basicData, 10 * 60 * 1000);
      return res.json({ success: true, data: result });
    } catch (err: any) {
      console.error('Nexon API search error:', err);
      return res.status(500).json({
        success: false,
        error: err.message || '넥슨 서버와의 통신 중 네트워크 오류가 발생했습니다.',
      });
    }
  });

  // OCID 기반 캐릭터 기본 정보(프로필 이미지, 레벨, 직업 등) 직접 조회
  app.get('/api/nexon/character/basic', async (req, res) => {
    const ocid = req.query.ocid as string;
    const name = req.query.name as string;
    const force = req.query.force === 'true';

    const apiKeys = getAllActiveApiKeys(req);
    if (apiKeys.length === 0) {
      return res.status(400).json({ success: false, error: 'NEXON API 키가 등록되지 않았습니다.' });
    }

    let targetOcid = ocid;
    try {
      if (!targetOcid && name) {
        for (const key of apiKeys) {
          const idUrl = `https://open.api.nexon.com/maplestory/v1/id?character_name=${encodeURIComponent(name.trim())}`;
          const idRes = await safeFetch(idUrl, {
            headers: { 'x-nxopen-api-key': key, 'Content-Type': 'application/json' },
          }, 6000);
          if (idRes.ok) {
            const idData = (await idRes.json()) as { ocid: string };
            targetOcid = idData.ocid;
            break;
          }
        }
      }

      if (!targetOcid) {
        return res.status(400).json({ success: false, error: 'OCID 또는 캐릭터명이 필요합니다.' });
      }

      const cacheKey = `basic_${targetOcid}`;
      if (!force) {
        const cachedBasic = getFromCache(cacheKey);
        if (cachedBasic) {
          return res.json({ success: true, ocid: targetOcid, basic: cachedBasic, cached: true });
        }
      }

      const requestedKey = (req.query.apiKeyId as string)
        ? getActiveApiKeyRecords(req).find((r) => r.id === req.query.apiKeyId)?.apiKey
        : undefined;
      const preferredKey = requestedKey || ocidToApiKeyMap.get(targetOcid);
      const candidateKeys = preferredKey
        ? [preferredKey, ...apiKeys.filter((k) => k !== preferredKey)]
        : [...apiKeys];

      let basicData: any = null;
      let lastError: string = '기본 정보 조회 실패';

      for (const key of candidateKeys) {
        const basicUrl = `https://open.api.nexon.com/maplestory/v1/character/basic?ocid=${encodeURIComponent(targetOcid.trim())}`;
        const basicRes = await safeFetch(basicUrl, {
          headers: { 'x-nxopen-api-key': key, 'Content-Type': 'application/json' },
        }, 7000);

        if (basicRes.ok) {
          basicData = await basicRes.json();
          ocidToApiKeyMap.set(targetOcid, key);
          setCache(cacheKey, basicData, 10 * 60 * 1000);
          break;
        } else {
          const errJson = await basicRes.json().catch(() => ({}));
          lastError = errJson?.error?.message || `상태 코드 ${basicRes.status}`;

          const maint = parseNexonMaintenance(basicRes.status, errJson);
          if (maint) {
            return res.status(basicRes.status >= 400 ? basicRes.status : 503).json({
              success: false,
              isMaintenance: true,
              maintenanceType: maint.maintenanceType,
              errorCode: maint.errorCode,
              statusCode: maint.statusCode,
              error: maint.error,
            });
          }
        }
      }

      let isOcidUpdated = false;
      const originalOcid = targetOcid;

      // 월드리프 등으로 기존 OCID가 만료된 경우 닉네임 기반 자동 치유(Self-Healing)
      if (!basicData && name) {
        for (const key of apiKeys) {
          try {
            const idUrl = `https://open.api.nexon.com/maplestory/v1/id?character_name=${encodeURIComponent(name.trim())}`;
            const idRes = await safeFetch(idUrl, {
              headers: { 'x-nxopen-api-key': key, 'Content-Type': 'application/json' },
            }, 6000);
            if (idRes.ok) {
              const idData = (await idRes.json()) as { ocid: string };
              if (idData.ocid && idData.ocid !== originalOcid) {
                const freshOcid = idData.ocid;
                for (const k of apiKeys) {
                  const retryUrl = `https://open.api.nexon.com/maplestory/v1/character/basic?ocid=${encodeURIComponent(freshOcid.trim())}`;
                  const retryRes = await safeFetch(retryUrl, {
                    headers: { 'x-nxopen-api-key': k, 'Content-Type': 'application/json' },
                  }, 7000);
                  if (retryRes.ok) {
                    basicData = await retryRes.json();
                    targetOcid = freshOcid;
                    isOcidUpdated = true;
                    ocidToApiKeyMap.set(freshOcid, k);
                    setCache(`basic_${freshOcid}`, basicData, 10 * 60 * 1000);
                    break;
                  }
                }
                if (basicData) break;
              }
            }
          } catch (_) {}
        }
      }

      if (!basicData) {
        return res.status(400).json({ success: false, error: lastError });
      }

      return res.json({
        success: true,
        ocid: targetOcid,
        newOcid: isOcidUpdated ? targetOcid : undefined,
        basic: basicData,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message || '네트워크 오류' });
    }
  });

  // OCID 기반 캐릭터 스탯(전투력 등) 조회
  app.get('/api/nexon/character/stat', async (req, res) => {
    const ocid = req.query.ocid as string;
    const force = req.query.force === 'true';

    if (!ocid || !ocid.trim()) {
      return res.status(400).json({ success: false, error: 'OCID가 필요합니다.' });
    }

    const apiKeys = getAllActiveApiKeys(req);
    if (apiKeys.length === 0) {
      return res.status(400).json({ success: false, error: 'NEXON API 키가 등록되지 않았습니다.' });
    }

    const cacheKey = `stat_${ocid.trim()}`;
    if (!force) {
      const cachedStat = getFromCache(cacheKey);
      if (cachedStat) {
        return res.json({ success: true, stat: cachedStat, cached: true });
      }
    }

    const requestedKey = (req.query.apiKeyId as string)
      ? getActiveApiKeyRecords(req).find((r) => r.id === req.query.apiKeyId)?.apiKey
      : undefined;
    const preferredKey = requestedKey || ocidToApiKeyMap.get(ocid);
    const candidateKeys = preferredKey
      ? [preferredKey, ...apiKeys.filter((k) => k !== preferredKey)]
      : [...apiKeys];

    let statData: any = null;
    let lastError: string = '스탯 조회 실패';

    for (const key of candidateKeys) {
      const statUrl = `https://open.api.nexon.com/maplestory/v1/character/stat?ocid=${encodeURIComponent(ocid.trim())}`;
      const statRes = await safeFetch(statUrl, {
        headers: { 'x-nxopen-api-key': key, 'Content-Type': 'application/json' },
      }, 7000);

      if (statRes.ok) {
        statData = await statRes.json();
        ocidToApiKeyMap.set(ocid, key);
        setCache(cacheKey, statData, 5 * 60 * 1000);
        break;
      } else {
        const errJson = await statRes.json().catch(() => ({}));
        lastError = errJson.error?.message || `상태 코드 ${statRes.status}`;
      }
    }

    if (!statData) {
      return res.status(400).json({ success: false, error: lastError });
    }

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

    return res.json({
      success: true,
      combatPower,
      arcaneForce,
      authenticForce,
      stat: statData,
    });
  });

  // API 계정 내 전체 캐릭터 목록 조회 (/maplestory/v1/character/list)
  app.get('/api/nexon/account/characters', async (req, res) => {
    const apiKeyRecords = getActiveApiKeyRecords(req);
    if (apiKeyRecords.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'NEXON API 키가 등록되지 않았습니다. 상단 [API 등록] 버튼을 눌러 먼저 키를 등록해주세요.',
      });
    }

    const force = req.query.force === 'true';
    const cacheKey = `account_chars_${apiKeyRecords.map((r) => `${r.id}_${r.apiKey.slice(-6)}`).sort().join('_')}`;
    if (!force) {
      const cached = getFromCache(cacheKey);
      if (cached) {
        return res.json({ success: true, characters: cached, cached: true });
      }
    }

    try {
      const listUrl = 'https://open.api.nexon.com/maplestory/v1/character/list';

      const accountResults = await Promise.all(
        apiKeyRecords.map(async (record) => {
          try {
            const listRes = await safeFetch(listUrl, {
              headers: { 'x-nxopen-api-key': record.apiKey, 'Content-Type': 'application/json' },
            }, 8000);

            if (!listRes.ok) return { record, characters: [] };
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

            for (const c of rawList) {
              if (c && c.ocid) ocidToApiKeyMap.set(c.ocid, record.apiKey);
            }

            return { record, characters: rawList };
          } catch (e) {
            return { record, characters: [] };
          }
        })
      );

      const seenOcids = new Set<string>();
      const mergedRawList: { char: any; record: ApiKeyRecord }[] = [];
      for (const resItem of accountResults) {
        for (const char of resItem.characters) {
          const idKey = char.ocid || char.character_name;
          if (idKey && !seenOcids.has(idKey)) {
            seenOcids.add(idKey);
            mergedRawList.push({ char, record: resItem.record });
          }
        }
      }

      const enrichedList = await mapConcurrent(mergedRawList, 3, async ({ char, record }) => {
        const ocid = char.ocid;
        const fallbackChar = {
          ocid: char.ocid || '',
          character_name: char.character_name || '',
          world_name: char.world_name || '메이플',
          character_class: char.character_class || '모험가',
          character_level: Number(char.character_level) || 200,
          character_image: char.character_image || '',
          character_gender: char.character_gender || '',
          character_guild_name: char.character_guild_name || '',
          apiKeyId: record.id,
          apiKeyAlias: record.alias,
        };

        if (!ocid) return fallbackChar;

        const charCacheKey = `basic_${ocid}`;
        const cachedBasic = getFromCache(charCacheKey);

        if (cachedBasic) {
          return {
            ...fallbackChar,
            character_name: char.character_name || cachedBasic.character_name || fallbackChar.character_name,
            world_name: char.world_name || cachedBasic.world_name || fallbackChar.world_name,
            character_class: char.character_class || cachedBasic.character_class || fallbackChar.character_class,
            character_level: Number(char.character_level || cachedBasic.character_level) || fallbackChar.character_level,
            character_image: cachedBasic.character_image || fallbackChar.character_image,
            character_gender: cachedBasic.character_gender || fallbackChar.character_gender,
            character_guild_name: cachedBasic.character_guild_name || fallbackChar.character_guild_name,
            apiKeyId: record.id,
            apiKeyAlias: record.alias,
          };
        }

        try {
          const bRes = await safeFetch(
            `https://open.api.nexon.com/maplestory/v1/character/basic?ocid=${encodeURIComponent(ocid)}`,
            { headers: { 'x-nxopen-api-key': record.apiKey, 'Content-Type': 'application/json' } },
            4000
          );
          if (bRes.ok) {
            const bData = await bRes.json();
            setCache(charCacheKey, bData, 15 * 60 * 1000);
            return {
              ...fallbackChar,
              character_name: char.character_name || bData.character_name || fallbackChar.character_name,
              world_name: char.world_name || bData.world_name || fallbackChar.world_name,
              character_class: char.character_class || bData.character_class || fallbackChar.character_class,
              character_level: Number(char.character_level || bData.character_level) || fallbackChar.character_level,
              character_image: bData.character_image || fallbackChar.character_image,
              character_gender: bData.character_gender || fallbackChar.character_gender,
              character_guild_name: bData.character_guild_name || fallbackChar.character_guild_name,
              apiKeyId: record.id,
              apiKeyAlias: record.alias,
            };
          }
        } catch (_) {}

        return fallbackChar;
      });

      enrichedList.sort((a, b) => (Number(b.character_level) || 0) - (Number(a.character_level) || 0));

      setCache(cacheKey, enrichedList, 3 * 60 * 1000);
      return res.json({ success: true, count: enrichedList.length, characters: enrichedList });
    } catch (err: any) {
      console.error('Nexon API account characters error:', err);
      return res.status(500).json({
        success: false,
        error: err.message || 'API 계정 캐릭터 목록을 불러오는 중 네트워크 오류가 발생했습니다.',
      });
    }
  });

  // 스케줄러 상태 조회 (/maplestory/v1/scheduler/character-state 및 보조 API)
  app.get('/api/nexon/character/scheduler', async (req, res) => {
    let ocid = req.query.ocid as string;
    const characterName = (req.query.name as string)?.trim();
    const dateParam = (req.query.date as string)?.trim();
    const date = (dateParam || getKSTDateString()).trim();
    const force = req.query.force === 'true';

    if (!ocid || ocid.length < 15) {
      return res.json({
        success: true,
        data: null,
        isMockOrEmpty: true,
        error: '유효한 OCID가 아닙니다.',
      });
    }

    const apiKeys = getAllActiveApiKeys(req);
    if (apiKeys.length === 0) {
      return res.json({
        success: true,
        data: null,
        isMockOrEmpty: true,
        error: 'NEXON_API_KEY 미설정',
      });
    }

    const requestedKey = (req.query.apiKeyId as string)
      ? getActiveApiKeyRecords(req).find((r) => r.id === req.query.apiKeyId)?.apiKey
      : undefined;
    const preferredKey = requestedKey || ocidToApiKeyMap.get(ocid);
    const candidateKeys = preferredKey
      ? [preferredKey, ...apiKeys.filter((k) => k !== preferredKey)]
      : [...apiKeys];

    const isPastDate = !!(dateParam && dateParam !== getKSTDateString() && /^\d{4}-\d{2}-\d{2}$/.test(dateParam));
    const cacheKey = isPastDate ? `sched_${ocid}_${dateParam}` : `sched_${ocid}`;

    if (!force) {
      const cached = getFromCache(cacheKey);
      if (cached) {
        return res.json({ success: true, data: cached, cached: true });
      }
    }

    try {
      let schedRes: Response | null = null;
      let successfulKey: string = candidateKeys[0];

      for (const key of candidateKeys) {
        const headers = { 'x-nxopen-api-key': key, 'Content-Type': 'application/json' };
        let schedulerUrl = `https://open.api.nexon.com/maplestory/v1/scheduler/character-state?ocid=${encodeURIComponent(ocid)}`;
        if (isPastDate) schedulerUrl += `&date=${encodeURIComponent(dateParam!)}`;

        let resAttempt = await safeFetch(schedulerUrl, { headers }, 8000).catch(() => null);

        if (isPastDate && resAttempt && resAttempt.status === 400) {
          const fallbackUrl = `https://open.api.nexon.com/maplestory/v1/scheduler/character-state?ocid=${encodeURIComponent(ocid)}`;
          const fallbackRes = await safeFetch(fallbackUrl, { headers }, 6000).catch(() => null);
          if (fallbackRes && fallbackRes.ok) resAttempt = fallbackRes;
        }

        if (resAttempt && resAttempt.ok) {
          schedRes = resAttempt;
          successfulKey = key;
          ocidToApiKeyMap.set(ocid, key);
          break;
        }

        schedRes = resAttempt;
      }

      const headers = { 'x-nxopen-api-key': successfulKey, 'Content-Type': 'application/json' };
      let schedData: any = null;
      let schedStatus = schedRes ? schedRes.status : 504;
      let isOcidUpdated = false;

      if (schedRes && schedRes.ok) {
        schedData = await schedRes.json().catch(() => null);
      } else if (schedRes && schedStatus >= 400) {
        console.warn(`[Nexon Scheduler Warning] status ${schedStatus}`);
        const errJson = await schedRes.json().catch(() => ({}));
        const maint = parseNexonMaintenance(schedStatus, errJson);
        if (maint) {
          return res.status(schedStatus >= 400 ? schedStatus : 503).json({
            success: false,
            isMaintenance: true,
            maintenanceType: maint.maintenanceType,
            errorCode: maint.errorCode,
            statusCode: maint.statusCode,
            error: maint.error,
          });
        }
      }

      // 월드리프 등으로 기존 OCID가 만료된 경우 닉네임 기반 자동 치유(Self-Healing)
      if ((!schedRes || !schedRes.ok || !schedData) && characterName) {
        for (const key of apiKeys) {
          try {
            const idUrl = `https://open.api.nexon.com/maplestory/v1/id?character_name=${encodeURIComponent(characterName.trim())}`;
            const idRes = await safeFetch(idUrl, {
              headers: { 'x-nxopen-api-key': key, 'Content-Type': 'application/json' },
            }, 6000);
            if (idRes.ok) {
              const idData = (await idRes.json()) as { ocid: string };
              if (idData.ocid && idData.ocid !== ocid) {
                const freshOcid = idData.ocid;
                for (const k of apiKeys) {
                  const retryUrl = `https://open.api.nexon.com/maplestory/v1/scheduler/character-state?ocid=${encodeURIComponent(freshOcid.trim())}${isPastDate ? `&date=${encodeURIComponent(dateParam!)}` : ''}`;
                  const retryRes = await safeFetch(retryUrl, {
                    headers: { 'x-nxopen-api-key': k, 'Content-Type': 'application/json' },
                  }, 8000);
                  if (retryRes.ok) {
                    schedData = await retryRes.json().catch(() => null);
                    if (schedData) {
                      schedRes = retryRes;
                      schedStatus = retryRes.status;
                      successfulKey = k;
                      ocid = freshOcid;
                      isOcidUpdated = true;
                      ocidToApiKeyMap.set(freshOcid, k);
                      break;
                    }
                  }
                }
                if (schedData) break;
              }
            }
          } catch (_) {}
        }
      }

      if (!schedRes || !schedRes.ok || !schedData) {
        return res.json({
          success: false,
          data: null,
          isMockOrEmpty: true,
          error: `넥슨 스케줄러 정보 조회 실패 (상태 코드: ${schedStatus})`,
        });
      }

      let questHistoryData: any = null;
      try {
        let questUrl = `https://open.api.nexon.com/maplestory/v1/character/quest-history?ocid=${encodeURIComponent(ocid)}`;
        if (date && date.trim()) questUrl += `&date=${encodeURIComponent(date.trim())}`;
        const qRes = await safeFetch(questUrl, { headers }, 4000).catch(() => null);
        if (qRes && qRes.ok) questHistoryData = await qRes.json().catch(() => null);
      } catch (_) {}

      let dojangData: any = null;
      try {
        let dojangUrl = `https://open.api.nexon.com/maplestory/v1/character/dojang?ocid=${encodeURIComponent(ocid)}`;
        if (date && date.trim()) dojangUrl += `&date=${encodeURIComponent(date.trim())}`;
        const dRes = await safeFetch(dojangUrl, { headers }, 4000).catch(() => null);
        if (dRes && dRes.ok) dojangData = await dRes.json().catch(() => null);
      } catch (_) {}

      const combinedData = {
        scheduler: schedData,
        quest_history: questHistoryData,
        dojang: dojangData,
        ...(schedData && typeof schedData === 'object' ? schedData : {}),
        _meta: { schedStatus, fetchedAt: new Date().toISOString() },
      };

      setCache(cacheKey, combinedData, isPastDate ? 24 * 60 * 60 * 1000 : 15 * 1000);
      return res.json({
        success: true,
        data: combinedData,
        ocid,
        newOcid: isOcidUpdated ? ocid : undefined,
      });
    } catch (err: any) {
      console.error('Scheduler fetch error:', err);
      return res.json({
        success: true,
        data: null,
        isMockOrEmpty: true,
        error: err.message,
      });
    }
  });
}

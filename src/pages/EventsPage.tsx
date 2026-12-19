import React, { useState, useEffect, useMemo } from 'react';
import { Clock, AlertCircle, Key } from 'lucide-react';
import { SubPageLayout } from '../components/common/SubPageHeader';
import {
  fetchPublicNoticeEvents,
  fetchPublicNoticeEventDetail,
  NexonEventNoticeItem,
} from '../services/publicNexonApi';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

function formatKstDate(iso?: string): string {
  if (!iso) return '별도 안내';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  return `${y}.${m}.${d} ${hh}:${mm}`;
}

function getDdayInfo(endIso?: string): { label: string; daysLeft: number | null; badgeClass: string } {
  if (!endIso) {
    return {
      label: '상시 / 미정',
      daysLeft: null,
      badgeClass: 'bg-th-pill-soft text-slate-600 dark:text-slate-300 border-th-border-pill',
    };
  }
  const end = new Date(endIso).getTime();
  if (Number.isNaN(end)) {
    return {
      label: '상시',
      daysLeft: null,
      badgeClass: 'bg-th-pill-soft text-slate-600 dark:text-slate-300 border-th-border-pill',
    };
  }
  const diffMs = end - Date.now();
  const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  if (diffMs <= 0) {
    return {
      label: '종료됨',
      daysLeft: -1,
      badgeClass: 'bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-700',
    };
  }
  if (daysLeft <= 1) {
    return {
      label: '오늘/내일 마감',
      daysLeft,
      badgeClass: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30',
    };
  }
  if (daysLeft <= 7) {
    return {
      label: `D-${daysLeft}`,
      daysLeft,
      badgeClass: 'bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/30',
    };
  }
  return {
    label: `D-${daysLeft}`,
    daysLeft,
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  };
}

const TRUSTED_IMAGE_HOST_SUFFIXES = [
  '.nexon.com',
  '.nexoncdn.co.kr',
  '.nexonstatic.com',
  '.cloudfront.net',
];

function sanitizeEventImageUrl(rawUrl?: string): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed.startsWith('//') ? `https:${trimmed}` : trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.toLowerCase();
    const isTrusted = TRUSTED_IMAGE_HOST_SUFFIXES.some((s) => host.endsWith(s) || host === s.slice(1));
    if (!isTrusted) return null;
    parsed.protocol = 'https:';
    return parsed.toString();
  } catch {
    return null;
  }
}

function extractFirstImageUrlFromHtml(html?: string): string | null {
  if (!html) return null;
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const imgs = Array.from(doc.querySelectorAll('img'));
    const candidates: Array<{ url: string; score: number }> = [];
    for (const img of imgs) {
      const src =
        img.getAttribute('data-original') ||
        img.getAttribute('data-src') ||
        img.getAttribute('src') ||
        '';
      const valid = sanitizeEventImageUrl(src);
      if (!valid) continue;
      const w = Number(img.getAttribute('width') || 0);
      const h = Number(img.getAttribute('height') || 0);
      // 아이콘/스페이서 등 너무 작은 이미지 제외
      if ((w > 0 && w < 120) || (h > 0 && h < 60)) continue;
      const isThumbNamed = /(_thumb|_small|_s\.)/i.test(valid);
      const score = (w > 0 ? w : 600) - (isThumbNamed ? 300 : 0);
      candidates.push({ url: valid, score });
    }
    if (candidates.length === 0) return null;
    candidates.sort((a, b) => b.score - a.score);
    return candidates[0].url;
  } catch {
    return null;
  }
}

const EVENTS_CACHE_KEY = 'mchedule_events_list_v1';
const EVENTS_CACHE_TTL_MS = 5 * 60 * 1000; // 5분
const EVENT_THUMBS_CACHE_KEY = 'mchedule_event_thumbs_v1';
const EVENT_THUMBS_CACHE_TTL_MS = 30 * 60 * 1000; // 30분
const EMPTY_THUMB_SENTINEL = '__NONE__';

function readCachedEvents(): NexonEventNoticeItem[] | null {
  try {
    const raw = sessionStorage.getItem(EVENTS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts: number; data: NexonEventNoticeItem[] };
    if (
      !Array.isArray(parsed?.data) ||
      Date.now() - parsed.ts > EVENTS_CACHE_TTL_MS
    ) return null;
    const valid = parsed.data.filter(
      (ev) => ev && typeof ev.notice_id === 'number' && typeof ev.title === 'string'
    );
    return valid.length > 0 ? valid : null;
  } catch {
    return null;
  }
}

function writeCachedEvents(data: NexonEventNoticeItem[]) {
  try {
    sessionStorage.setItem(EVENTS_CACHE_KEY, JSON.stringify({ ts: Date.now(), data }));
  } catch {}
}

function readCachedThumbs(): Record<number, string | null> {
  try {
    const raw = sessionStorage.getItem(EVENT_THUMBS_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as { ts: number; data: Record<number, string> };
    if (!parsed?.data || Date.now() - parsed.ts > EVENT_THUMBS_CACHE_TTL_MS) return {};
    const out: Record<number, string | null> = {};
    Object.entries(parsed.data).forEach(([k, v]) => {
      if (v === EMPTY_THUMB_SENTINEL) out[Number(k)] = null;
      else if (typeof v === 'string' && v.length > 0) out[Number(k)] = v;
    });
    return out;
  } catch {
    return {};
  }
}

function writeCachedThumbs(map: Record<number, string | null>) {
  try {
    const clean: Record<number, string> = {};
    Object.entries(map).forEach(([k, v]) => {
      if (typeof v === 'string' && v.length > 0) clean[Number(k)] = v;
      else if (v === null) clean[Number(k)] = EMPTY_THUMB_SENTINEL;
    });
    sessionStorage.setItem(EVENT_THUMBS_CACHE_KEY, JSON.stringify({ ts: Date.now(), data: clean }));
  } catch {}
}

export const EventsPage: React.FC = () => {
  const initialEvents = useMemo(() => readCachedEvents(), []);
  const [events, setEvents] = useState<NexonEventNoticeItem[]>(() => initialEvents || []);
  const [isLoading, setIsLoading] = useState(() => !initialEvents);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsApiKey, setNeedsApiKey] = useState(false);

  // 이벤트 썸네일 URL 맵 (목록 thumbnail_url 우선, 누락된 항목만 상세 본문 이미지 추출)
  const [thumbnailMap, setThumbnailMap] = useState<Record<number, string | null>>(() => {
    const cached = readCachedThumbs();
    if (initialEvents) {
      initialEvents.forEach((ev) => {
        const direct = sanitizeEventImageUrl(ev.thumbnail_url);
        if (direct && !cached[ev.notice_id]) cached[ev.notice_id] = direct;
      });
    }
    return cached;
  });
  const [brokenThumbIds, setBrokenThumbIds] = useState<Set<number>>(new Set());

  const loadEvents = async (hasWarmCache: boolean) => {
    if (!hasWarmCache) {
      setIsLoading(true);
    }
    setErrorMsg(null);
    setNeedsApiKey(false);

    const res = await fetchPublicNoticeEvents();
    setIsLoading(false);

    if (!res.success || !res.data) {
      if (!hasWarmCache) {
        setErrorMsg(res.error || '이벤트 목록을 불러오지 못했습니다.');
        setNeedsApiKey(!!res.needsApiKey);
      }
      return;
    }

    setEvents(res.data);
    writeCachedEvents(res.data);

    // 목록에 thumbnail_url이 있으면 즉시 반영
    const initialThumbs: Record<number, string | null> = {};
    res.data.forEach((ev) => {
      const direct = sanitizeEventImageUrl(ev.thumbnail_url);
      if (direct) {
        initialThumbs[ev.notice_id] = direct;
      }
    });
    if (Object.keys(initialThumbs).length > 0) {
      setThumbnailMap((prev) => {
        const next = { ...prev, ...initialThumbs };
        writeCachedThumbs(next);
        return next;
      });
    }
  };

  useEffect(() => {
    document.title = '이벤트 - 메케줄';
    // 5분 이내 캐시가 있으면 스피너 없이 즉시 표시하고 추가 네트워크 지연을 방지
    if (!initialEvents) {
      loadEvents(false);
    }
  }, []);

  // 목록에 직접 thumbnail_url이 없는 이벤트만 상세 API 본문(contents)에서 이미지를 보조 추출
  useEffect(() => {
    if (events.length === 0) return;
    let cancelled = false;

    const targets = events.filter(
      (ev) => !sanitizeEventImageUrl(ev.thumbnail_url) && !(ev.notice_id in thumbnailMap)
    );
    if (targets.length === 0) return;

    const runBatch = async () => {
      for (let i = 0; i < targets.length; i++) {
        if (cancelled) break;
        const ev = targets[i];
        const res = await fetchPublicNoticeEventDetail(ev.notice_id);
        if (cancelled) break;

        if (!res.success) {
          const isRateLimit =
            res.errorCode === 'OPENAPI00007' ||
            /호출 한도|rate\s*exceeded|too\s*many\s*requests/i.test(res.error || '');
          // 호출 한도 초과 시 추가 요청을 즉시 중단하고 기존 썸네일 캐시를 오염시키지 않음
          if (isRateLimit) break;
          setThumbnailMap((prev) => {
            const next = { ...prev, [ev.notice_id]: null };
            writeCachedThumbs(next);
            return next;
          });
        } else if (res.data) {
          const imgUrl =
            sanitizeEventImageUrl(res.data.thumbnail_url) ||
            extractFirstImageUrlFromHtml(res.data.contents);
          setThumbnailMap((prev) => {
            const next = { ...prev, [ev.notice_id]: imgUrl };
            writeCachedThumbs(next);
            return next;
          });
        }

        if (i < targets.length - 1) {
          await new Promise((r) => setTimeout(r, 250));
        }
      }
    };

    runBatch();
    return () => {
      cancelled = true;
    };
  }, [events]);

  const isSundayMapleEvent = (title: string): boolean => {
    const compact = title.replace(/\s+/g, '').toLowerCase();
    return compact.includes('썬데이메이플') || compact.includes('sundaymaple');
  };

  const sortedEvents = useMemo(() => {
    return [...events].sort((a, b) => {
      const aSunday = isSundayMapleEvent(a.title);
      const bSunday = isSundayMapleEvent(b.title);
      // 썬데이 메이플 이벤트가 있을 경우 항상 최상단(첫 번째)에 우선 배치
      if (aSunday !== bSunday) {
        return aSunday ? -1 : 1;
      }
      const aEnd = a.date_event_end ? new Date(a.date_event_end).getTime() : Number.MAX_SAFE_INTEGER;
      const bEnd = b.date_event_end ? new Date(b.date_event_end).getTime() : Number.MAX_SAFE_INTEGER;
      return aEnd - bEnd;
    });
  }, [events]);

  return (
    <SubPageLayout currentPath="/events">
      <div className="space-y-6">
        {/* 상단 제목 (외곽 박스 제거, 캐릭터 정보/심볼 계산기와 동일 높이 정렬) */}
        <div className="flex items-center justify-between gap-2 h-8 sm:h-9">
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            이벤트
          </h1>
        </div>

        {/* 로딩 */}
        {isLoading && (
          <div className="py-16 flex flex-col items-center justify-center gap-3 bg-th-card rounded-2xl border border-th-border-card">
            <LoadingSpinner />
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              공식 이벤트 목록을 불러오는 중입니다...
            </p>
          </div>
        )}

        {/* 오류 / API 미설정 */}
        {!isLoading && errorMsg && (
          <div className="p-6 rounded-2xl bg-th-card border border-rose-200 dark:border-rose-900/60 flex flex-col items-center text-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-500 flex items-center justify-center">
              {needsApiKey ? <Key className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
            </div>
            <div className="space-y-1 max-w-md">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                {needsApiKey ? '서버 공개 조회 키 설정이 필요합니다' : '이벤트 목록을 불러오지 못했습니다'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{errorMsg}</p>
            </div>
          </div>
        )}

        {/* 이벤트 카드 목록 */}
        {!isLoading && !errorMsg && (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {sortedEvents.length === 0 ? (
              <div className="md:col-span-2 p-10 rounded-2xl bg-th-card border border-th-border-card text-center text-xs text-slate-500">
                현재 표시할 이벤트가 없습니다.
              </div>
            ) : (
              sortedEvents.map((ev) => {
                const dday = getDdayInfo(ev.date_event_end);
                const thumbUrl = thumbnailMap[ev.notice_id];
                const showThumb = !!thumbUrl && !brokenThumbIds.has(ev.notice_id);
                const isSundayMaple = isSundayMapleEvent(ev.title);
                return (
                  <div
                    key={ev.notice_id}
                    className={`rounded-2xl bg-th-card transition-all flex flex-col justify-between overflow-hidden ${
                      isSundayMaple
                        ? 'border-2 border-yellow-400 dark:border-yellow-400/90 hover:border-yellow-500 dark:hover:border-yellow-300 shadow-sm'
                        : 'border border-th-border-card hover:border-orange-300 dark:hover:border-orange-700/80 shadow-2xs'
                    }`}
                  >
                    {showThumb && (
                      <div className="relative w-full overflow-hidden flex-shrink-0 border-b border-th-border-panel leading-none">
                        <a
                          href={ev.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block w-full cursor-pointer leading-none"
                        >
                          <img
                            src={thumbUrl}
                            alt={ev.title}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setBrokenThumbIds((prev) => new Set(prev).add(ev.notice_id))
                            }
                            className="w-full h-auto block"
                          />
                        </a>
                        <span
                          className={`absolute top-2.5 left-2.5 z-10 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border backdrop-blur-md shadow-sm bg-white/95 dark:bg-slate-900/90 ${
                            dday.daysLeft !== null && dday.daysLeft < 0
                              ? 'text-slate-500 border-slate-300 dark:text-slate-300 dark:border-slate-600'
                              : dday.daysLeft !== null && dday.daysLeft <= 1
                                ? 'text-rose-600 border-rose-400/70 dark:text-rose-400 dark:border-rose-500/60'
                                : dday.daysLeft !== null && dday.daysLeft <= 7
                                  ? 'text-orange-600 border-orange-400/70 dark:text-orange-400 dark:border-orange-500/60'
                                  : 'text-emerald-700 border-emerald-400/70 dark:text-emerald-300 dark:border-emerald-500/60'
                          }`}
                        >
                          {dday.label}
                        </span>
                      </div>
                    )}

                    <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            {!showThumb && (
                              <span className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold border flex-shrink-0 ${dday.badgeClass}`}>
                                {dday.label}
                              </span>
                            )}
                            <a
                              href={ev.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm font-bold text-slate-900 dark:text-white leading-snug hover:text-orange-600 dark:hover:text-orange-400 transition-colors"
                            >
                              {ev.title}
                            </a>
                          </div>
                          <span className="text-[10px] text-slate-400 flex-shrink-0 pt-0.5 whitespace-nowrap">
                            등록 {formatKstDate(ev.date).split(' ')[0]}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                          <Clock className="w-3.5 h-3.5 flex-shrink-0" />
                          <span>
                            {formatKstDate(ev.date_event_start)} ~ {formatKstDate(ev.date_event_end)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </section>
        )}
      </div>
    </SubPageLayout>
  );
};

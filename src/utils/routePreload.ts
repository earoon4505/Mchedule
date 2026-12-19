/**
 * 라우트별 동적 import 로더 및 메뉴 사전 로딩(Prefetch) 유틸리티
 * - main.tsx의 lazyWithRetry와 SubContentNav의 hover/focus/touch prefetch가 동일한 로더를 공유하여
 *   초기 동시 요청 폭주(429)를 방지하면서도 서브 페이지 최초 진입 체감 지연을 최소화합니다.
 */

export const loadApp = () => import('../App.tsx');
export const loadStandalonePiPView = () =>
  import('../components/pip/StandalonePiPView.tsx').then((m) => ({ default: m.StandalonePiPView }));
export const loadGuidePage = () =>
  import('../pages/GuidePage.tsx').then((m) => ({ default: m.GuidePage }));
export const loadLegalPage = () =>
  import('../pages/LegalPage.tsx').then((m) => ({ default: m.LegalPage }));
export const loadCharacterSearchPage = () =>
  import('../pages/CharacterSearchPage.tsx').then((m) => ({ default: m.CharacterSearchPage }));
export const loadSymbolCalculatorPage = () =>
  import('../pages/SymbolCalculatorPage.tsx').then((m) => ({ default: m.SymbolCalculatorPage }));
export const loadEventsPage = () =>
  import('../pages/EventsPage.tsx').then((m) => ({ default: m.EventsPage }));
export const loadNoticesPage = () =>
  import('../pages/NoticesPage.tsx').then((m) => ({ default: m.NoticesPage }));
export const loadApiGuidePage = () =>
  import('../pages/ApiGuidePage.tsx').then((m) => ({ default: m.ApiGuidePage }));

const routeLoaders: Record<string, () => Promise<unknown>> = {
  '/': loadApp,
  '/character': loadCharacterSearchPage,
  '/symbol': loadSymbolCalculatorPage,
  '/events': loadEventsPage,
  '/notices': loadNoticesPage,
  '/guide': loadGuidePage,
  '/api-guide': loadApiGuidePage,
  '/terms': loadLegalPage,
  '/privacy': loadLegalPage,
};

const prefetchedPaths = new Set<string>();

/**
 * 지정된 경로의 JS 청크를 조용히 사전 로드합니다.
 * - 이미 성공/진행 중인 경로는 중복 요청하지 않습니다.
 * - 일시적 네트워크 오류/429 시 캐시에서 제거하여 이후 재시도(hover/클릭)가 가능하도록 합니다.
 */
export function prefetchRoute(path: string): void {
  // 개발 서버에서는 라우트 전환 시 수십 개의 비번들 모듈이 동시에 요청되어
  // 프리뷰 프록시의 429(Rate exceeded)로 동적 import가 실패할 수 있으므로 프로덕션 빌드에서만 사전 로드합니다.
  if ((import.meta as { env?: { DEV?: boolean } }).env?.DEV) return;

  const normalized = path.split('?')[0].toLowerCase().replace(/\/$/, '') || '/';
  const loader = routeLoaders[normalized];
  if (!loader || prefetchedPaths.has(normalized)) return;

  prefetchedPaths.add(normalized);
  Promise.resolve()
    .then(() => loader())
    .catch(() => {
      prefetchedPaths.delete(normalized);
    });
}

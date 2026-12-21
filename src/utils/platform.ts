/**
 * 플랫폼 환경 감지 및 지원 기능 플래그
 * 데스크톱(Electron)과 웹(Web Browser) 듀얼 환경을 단일 코드베이스로 지원합니다.
 */

export const isElectron: boolean = 
  typeof window !== 'undefined' && !!(window as any).electronAPI;

export const isWeb: boolean = !isElectron;

// PiP(미니 모드) 지원 여부: 데스크톱(Electron) 환경 전용
export const supportsPiP: boolean = isElectron;
export const supportsWindowControls: boolean = isElectron;
export const supportsAutoStart: boolean = isElectron;
// 백업 및 복원은 순수 브라우저 표준(Blob 파일 다운로드 / FileReader)으로 작동하므로 웹과 데스크톱 모두 100% 지원
export const supportsFileBackup: boolean = true;

export const LOCAL_STORAGE_DATA_KEY = 'maplestory_scheduler_app_data_v1';
export const LOCAL_STORAGE_WEB_KEYS_KEY = 'maplestory_web_api_keys_v1';

/**
 * localStorage에 저장된 웹 화면 너비 프리셋('1440' | '1600' | 'full')을 읽어옵니다.
 * 서브페이지 헤더가 메인 스케줄러(WindowHeader)와 동일한 폭으로 정렬되도록 공용으로 사용합니다.
 */
export function getStoredLayoutWidth(): '1440' | '1600' | 'full' {
  if (typeof window === 'undefined') return '1440';
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_DATA_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const width = parsed?.settings?.layoutWidth;
      if (width === '1600' || width === 'full' || width === '1440') {
        return width;
      }
    }
  } catch (_) {}
  return '1440';
}

export function getWebLayoutWidthClass(layoutWidth: '1440' | '1600' | 'full' = '1440'): string {
  if (!isWeb || layoutWidth === 'full') return '';
  return layoutWidth === '1600' ? 'max-w-[1600px]' : 'max-w-[1440px]';
}


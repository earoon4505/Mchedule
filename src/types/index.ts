export type ResetType = 'daily' | 'weekly_thu' | 'weekly_sun' | 'monthly';

export interface CustomTask {
  id: string;
  title: string;
  description?: string;
  resetType: 'none' | 'daily' | 'weekly' | 'monthly';
  resetTime?: string; // '00:00' ~ '23:00'
  resetDayOfWeek?: number; // 0 (일) ~ 6 (토) - 하위 호환용
  resetDaysOfWeek?: number[]; // 0 (일) ~ 6 (토) 최대 6개 요일 선택 가능
  resetDayOfMonth?: number; // 1 ~ 31 (매월 N일)
  createdAt: string;
}

export interface TaskItem {
  id: string;
  name: string;
  category: 'daily_quest' | 'monster_park' | 'daily_boss' | 'weekly_quest' | 'epic_dungeon' | 'weekly_content' | 'weekly_boss' | 'black_mage' | 'custom';
  type: 'boolean' | 'counter';
  minLevel?: number;
  region?: string;
  icon?: string;
  badge?: string;
  resetType: ResetType;
  maxCount?: number;
  mesoValue?: number; // 주간 보스 결정석 가격
  difficulty?: 'easy' | 'normal' | 'hard' | 'chaos' | 'extreme';
  description?: string;
  isSeasonal?: boolean; // 시즌 한정 보스 여부 (예: 챌린저스 월드 시즌 보스)
}

export interface CharacterInfo {
  id: string;
  ocid: string;
  characterName: string;
  worldName: string;
  characterLevel: number;
  characterClass: string;
  characterImage: string;
  characterGuildName?: string;
  favorite: boolean;
  sortOrder: number;
  enabledTaskIds: string[]; // 캐릭터별 활성화된 콘텐츠 ID 목록
  selectedBossIds: string[]; // 캐릭터별 선택된 주간 보스 ID 목록
  selectedDailyBossIds?: string[]; // 캐릭터별 선택된 일일 보스 ID 목록
  selectedBlackMageId?: string; // 선택된 검은 마법사 난이도 ('boss_hard_black_mage' | 'boss_extreme_black_mage')
  apiKeyId?: string; // 소속된 API 키 식별자 (다계정 분리 지원)
  apiKeyAlias?: string; // 소속된 API 키 별칭 캐시 (PiP 및 오프라인 고속 표시 지원)
  customTasks?: CustomTask[]; // 캐릭터별 커스텀 스케줄 목록
  weeklyBossThreshold?: number; // 주간 보스 완료 기준 마리수 (일반 월드 기본 12 / 챌린저스 월드 기본 13, 0~13)
  combatPower?: string; // 넥슨 Open API 공식 전투력
  arcaneForce?: number; // 캐릭터 아케인포스
  authenticForce?: number; // 캐릭터 어센틱포스
  lastSyncedAt?: string;
  syncError?: boolean; // 캐릭터 정보 갱신(OCID/닉네임/서버) 실패 여부
  syncErrorMessage?: string; // 실패 사유 안내 메시지
}

export interface TaskProgressState {
  completed: boolean;
  currentCount?: number;
  maxCount?: number;
  completedAt?: string;
  autoSynced?: boolean; // API를 통해 자동으로 동기화된 여부
  difficulty?: string; // 난이도 ID ('boss_hard_black_mage' | 'boss_extreme_black_mage')
}

// dateKey: 'YYYY-MM-DD' (일일), weekKey: 'YYYY-Wxx' (목요일 기준 주간)
export interface CharacterProgressRecord {
  characterId: string;
  dailyDateKey: string; // KST YYYY-MM-DD
  weeklyThuKey: string; // KST YYYY-Wxx-THU
  weeklySunKey: string; // KST YYYY-Wxx-SUN
  monthlyKey?: string; // KST YYYY-MM (매달 1일 리셋)
  dailyTasks: Record<string, TaskProgressState>; // taskId -> state
  dailyBosses?: Record<string, TaskProgressState>; // dailyBossId -> state
  weeklyTasks: Record<string, TaskProgressState>; // taskId -> state
  weeklyBosses: Record<string, TaskProgressState>; // bossId -> state
  blackMage?: TaskProgressState; // 검은 마법사 클리어 상태 (월간)
  customTasks?: Record<string, TaskProgressState>; // customTaskId -> state
  customLastReset?: Record<string, string>; // customTaskId -> 마지막 리셋 타임스탬프 또는 리셋키
  dailyBossWeeklyLog?: Record<string, string[]>; // 날짜별(YYYY-MM-DD) 처치 완료된 일일 보스 ID 배열 (목요일 리셋)
  updatedAt: string;
}

export type PipDirection = 'horizontal' | 'vertical'; // 1. 정렬 방법: 가로 or 세로
export type PipAlign = 'left' | 'center' | 'right'; // 2. 정렬 방향: 좌측 or 중앙 or 우측
export type PipPosition = 'top' | 'center' | 'bottom'; // 3. 정렬 위치: 상단 or 중앙 or 하단

export interface PipSettings {
  enabled: boolean;
  opacity: number; // 20 ~ 100
  direction: PipDirection;
  align: PipAlign;
  position: PipPosition;
  hideCompleted: boolean; // 모든 스케줄 완료 시 해당 캐릭터 카드 pip 안 보이게 하기
  onlyFavorites?: boolean; // 즐겨찾기 한 캐릭터 카드만 pip에 표시
  onlyAvatar?: boolean; // 캐릭터 프로필 사진만 나오게 축소
  visibleCount?: number; // 1 ~ 8 (노출할 카드 크기/개수 조절)
  showCommonContent?: boolean; // 계정 공통 컨텐츠 표시
}

export interface NotificationSettings {
  enabled: boolean;
  hours: number; // 0 ~ 23
  minutes: number; // 0 ~ 55 (5분 단위)
  onlyFavorites?: boolean; // 즐겨찾기 캐릭터만 알림 적용
}

export interface ApiKeyItem {
  id: string;
  alias: string;
  apiKey: string;
  createdAt: string;
}

// 라이트 모드 색상 프리셋 ('classic': 기존 기본 화이트, 'cream': 살구 크림)
export type LightThemePreset = 'classic' | 'cream';
// 다크 모드 색상 프리셋 ('deep': 현재 4단계 딥 차콜, 'classic': 이전 슬레이트 클래식 다크)
export type DarkThemePreset = 'deep' | 'classic';
// 웹 메인 스케줄러 화면 너비 프리셋 ('1440': 표준, '1600': 넓게, 'full': 전체 폭)
export type LayoutWidthPreset = '1440' | '1600' | 'full';

export interface AppSettings {
  autoStart: boolean;
  backgroundNotification?: boolean;
  incompleteCharacterIcon: boolean;
  showCompletedIcon: boolean;
  darkMode: boolean;
  lightTheme?: LightThemePreset; // 라이트 모드 색상 프리셋 (기본 'classic')
  darkTheme?: DarkThemePreset;   // 다크 모드 색상 프리셋 (기본 'deep')
  layoutWidth?: LayoutWidthPreset; // 웹 전용 메인 화면 최대 너비 프리셋 (기본 '1440')
  autoSyncIntervalSec: number; // 기본 120초 (2분)
  soundEnabled: boolean;
  includeCustomInCardCompletion?: boolean; // 커스텀을 캐릭터 카드 완료 기준에 포함 여부
  includeBlackMageInCardCompletion?: boolean; // 검은 마법사를 캐릭터 카드 완료 기준에 포함 여부
  includeCustomInCompletion?: boolean;
  includeBlackMageInCompletion?: boolean;
  notifier?: NotificationSettings; // 알림이 기능 설정
  pip?: PipSettings;
}

export interface AppDataPayload {
  characters: CharacterInfo[];
  records: Record<string, CharacterProgressRecord>; // characterId -> record
  settings: AppSettings;
  activeCharacterId: string | null;
  lastServerSync: string;
  apiKeys?: ApiKeyItem[]; // 등록된 넥슨 Open API 키 목록 (완전 복원 지원)
  commonContentIds?: string[]; // 계정 공통 컨텐츠 ID 목록
}

export interface NexonCharacterBasic {
  date: string;
  character_name: string;
  world_name: string;
  character_gender: string;
  character_class: string;
  character_class_level: string;
  character_level: number;
  character_exp: number;
  character_exp_rate: string;
  character_guild_name: string;
  character_image: string;
}

export interface NexonSchedulerState {
  date?: string;
  character_name?: string;
  scheduler?: any;
  boss_contents?: any[];
  daily_contents?: any[];
  weekly_contents?: any[];
  scheduler_info?: Array<{
    category_name?: string;
    content_name?: string;
    clear_yn?: string; // 'Y' or 'N'
    current_count?: number;
    max_count?: number;
  }>;
  raw?: any;
  [key: string]: any;
}

export interface NexonAccountCharacter {
  ocid: string;
  character_name: string;
  world_name: string;
  character_class: string;
  character_level: number;
  character_image?: string;
  character_gender?: string;
  character_guild_name?: string;
  apiKeyId?: string; // 소속된 API 키 고유 ID
  apiKeyAlias?: string; // 소속된 API 키 별칭 (예: 본계정, 부계정)
}

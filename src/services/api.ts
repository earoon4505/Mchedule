/**
 * Nexon Open API & 앱 데이터 서비스 배럴(진입점)
 *
 * 기존 import 경로(`services/api`)와 듀얼 플랫폼(웹/Electron) 계약을 100% 유지하면서
 * 내부 구현은 `src/services/nexon/` 모듈별로 분리 관리합니다.
 */
export type {
  SearchCharacterResult,
  SyncSchedulerResult,
  ApiKeyInfo,
  AccountCharactersResult,
  NexonMaintenanceType,
  NexonServerCheckResult,
} from './nexon/shared';

export {
  detectNexonMaintenanceInfo,
  dispatchNexonMaintenance,
} from './nexon/shared';

export {
  checkServerApiStatus,
  getApiKeyInfo,
  fetchApiKeys,
  addApiKey,
  updateApiKey,
  updateApiKeyAlias,
  removeApiKey,
  restoreApiKeys,
  saveApiKey,
  deleteApiKey,
  testApiKey,
  checkNexonServerStatus,
} from './nexon/keys';

export {
  searchNexonCharacter,
  fetchCharacterBasic,
  fetchCharacterCombatPower,
  fetchAccountCharacters,
  fetchNexonSchedulerState,
} from './nexon/character';

export {
  loadServerAppData,
  saveServerAppData,
  resetServerAppData,
} from './nexon/storage';

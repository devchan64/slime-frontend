import {LocalizedError} from './notice';
import {matchesSaveSeason} from './protagonist';

export const AUTOMATIC_SAVE_SLOT = 'auto';
export const PLAYER_SAVE_SLOTS = [AUTOMATIC_SAVE_SLOT, 'manual1', 'manual2'] as const;
const RESTORE_REVIEW_STATES = ['PENDING', 'APPROVED', 'REJECTED'] as const;
const SAVE_REVISION_PATTERN = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const INVALID_SLOT_LIST = 'app.snapshotInvalid';
export const SAVE_SEASON_CHANGED = 'app.snapshotSeasonChanged';

export type SaveSlotName = typeof PLAYER_SAVE_SLOTS[number];
type PlayerSaveRecord = {slot:SaveSlotName;revision:string;savedAt:number;
  player:{
    name:string; coins:number|null; cp:number|null; sp:number|null; hp:number|null; fp:number|null;
    attributes:Record<string,number>|null; skills:Record<string,number>|null; materials:Record<string,number>|null;
    position:{column:number;row:number}|null; lastMapId:string|null;
  };
  equipment:string[];storedRewards:number};
type RestoreReviewRecord = {slot:SaveSlotName;revision:string;savedAt:number;requestedAt:number;status:typeof RESTORE_REVIEW_STATES[number]};
export type PlayerSaveCollection = {seasonId?:string;slots:PlayerSaveRecord[];requests:RestoreReviewRecord[]};

function isSlotObject(currentFieldValue: unknown): currentFieldValue is Record<string, unknown> {
  return !!currentFieldValue && typeof currentFieldValue === 'object' && !Array.isArray(currentFieldValue);
}

function isSaveTime(currentTimeValue: unknown) {
  return typeof currentTimeValue === 'number' && currentTimeValue >= 0
    && Number.isFinite(new Date(currentTimeValue * 1000).getTime());
}

function hasSlotIdentity(currentSlotEntry: unknown): currentSlotEntry is Record<string, unknown> & Pick<PlayerSaveRecord, 'slot'|'revision'|'savedAt'> {
  return isSlotObject(currentSlotEntry)
    && PLAYER_SAVE_SLOTS.some(knownSlotName => currentSlotEntry.slot === knownSlotName)
    && typeof currentSlotEntry.revision === 'string' && SAVE_REVISION_PATTERN.test(currentSlotEntry.revision)
    && isSaveTime(currentSlotEntry.savedAt);
}

function isNumericSummary(currentSummaryValue: unknown) {
  return isSlotObject(currentSummaryValue) && Object.values(currentSummaryValue).every(Number.isFinite);
}

function isSavedPlayer(currentPlayerSummary: unknown) {
  if (!isSlotObject(currentPlayerSummary)) return false;
  const {name, coins, cp, sp, hp, fp, position, lastMapId, attributes, skills, materials} = currentPlayerSummary;
  // 이전 저장본과 첫 월드 진입 전의 누락 필드는 서버에서 null로 내려온다.
  return typeof name === 'string' && (lastMapId === null || typeof lastMapId === 'string')
    && (position === null || (isSlotObject(position) && Number.isFinite(position.column) && Number.isFinite(position.row)))
    && [coins, cp, sp, hp, fp].every(currentStatValue => currentStatValue === null || Number.isFinite(currentStatValue))
    && [attributes, skills, materials].every(currentStatGroup => currentStatGroup === null || isNumericSummary(currentStatGroup));
}

function isSavedRecord(currentSlotEntry: unknown): currentSlotEntry is PlayerSaveRecord {
  return hasSlotIdentity(currentSlotEntry) && isSavedPlayer(currentSlotEntry.player)
    && Array.isArray(currentSlotEntry.equipment)
    && currentSlotEntry.equipment.every(currentItemIdentifier => typeof currentItemIdentifier === 'string')
    && typeof currentSlotEntry.storedRewards === 'number'
    && Number.isSafeInteger(currentSlotEntry.storedRewards) && currentSlotEntry.storedRewards >= 0;
}

function isRestoreRequest(currentReviewEntry: unknown): currentReviewEntry is RestoreReviewRecord {
  return hasSlotIdentity(currentReviewEntry) && isSaveTime(currentReviewEntry.requestedAt)
    && RESTORE_REVIEW_STATES.some(knownReviewState => currentReviewEntry.status === knownReviewState);
}

// 심사 이력은 덮어쓰기 전 저장본도 포함한다. 같은 슬롯의 서로 다른 리비전은 유지한다.
export function parseSaveSlotCollection(receivedSlotPage: unknown, currentSeasonIdentifier?: string): PlayerSaveCollection {
  if (!isSlotObject(receivedSlotPage)) throw new LocalizedError(INVALID_SLOT_LIST);
  if (!matchesSaveSeason(currentSeasonIdentifier, receivedSlotPage.seasonId)) throw new LocalizedError(SAVE_SEASON_CHANGED);
  const {slots, requests} = receivedSlotPage;
  if (!Array.isArray(slots) || !slots.every(isSavedRecord)
    || !Array.isArray(requests) || !requests.every(isRestoreRequest)) throw new LocalizedError(INVALID_SLOT_LIST);

  const currentSlotRevisions = new Map<string, SaveSlotName>();
  const occupiedSlotNames = new Set<SaveSlotName>();
  for (const savedSlotRecord of slots) {
    const normalizedSlotRevision = savedSlotRecord.revision.toLowerCase();
    if (occupiedSlotNames.has(savedSlotRecord.slot) || currentSlotRevisions.has(normalizedSlotRevision)) {
      throw new LocalizedError(INVALID_SLOT_LIST);
    }
    occupiedSlotNames.add(savedSlotRecord.slot);
    currentSlotRevisions.set(normalizedSlotRevision, savedSlotRecord.slot);
  }
  const requestedSlotRevisions = new Set<string>();
  for (const currentReviewRecord of requests) {
    const normalizedSlotRevision = currentReviewRecord.revision.toLowerCase();
    const matchingSlotName = currentSlotRevisions.get(normalizedSlotRevision);
    if (requestedSlotRevisions.has(normalizedSlotRevision) || (matchingSlotName && matchingSlotName !== currentReviewRecord.slot)) {
      throw new LocalizedError(INVALID_SLOT_LIST);
    }
    requestedSlotRevisions.add(normalizedSlotRevision);
  }
  return {seasonId:currentSeasonIdentifier, slots, requests};
}

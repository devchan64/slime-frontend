import {validateBorrowedLoanSummary} from './borrowed-loan-summary.mjs';
import {resolveBorrowedLoanSource} from './party-candidate-validation.mjs';

export type BorrowedLoanEntry = {
  sourceId?: string; sourceKind?: 'USER'|'GUILD'; id: string; name: string; startedAt: number; expiresAt: number; expired: boolean; inBattle: boolean;
  partyCpStatus?: 'ELIGIBLE' | 'OUT_OF_RANGE' | 'MIGRATION_REQUIRED';
  hp: number; maxHp: number; healthRecoveryPending?: boolean; attributes: Record<string, number>; skills: Record<string, number>;
};
export type BorrowedLoanPage = {serverTime: number; entries: BorrowedLoanEntry[]; nextCursor: string | null};
export const LOAN_CLOCK_INTERVAL_MS = 1000;
const LOAN_CP_STATUSES = new Set(['ELIGIBLE', 'OUT_OF_RANGE', 'MIGRATION_REQUIRED']);
const LOAN_SECOND_MILLISECONDS = 1000;

export function calculateLoanRemainingSeconds(loanExpirySeconds: number, serverAnchorSeconds: number, elapsedClockMilliseconds: number) {
  return Math.max(0, loanExpirySeconds - serverAnchorSeconds - Math.max(0, elapsedClockMilliseconds) / LOAN_SECOND_MILLISECONDS);
}
function validateLoanLevelMap(receivedLevelMap: unknown): boolean {
  return !!receivedLevelMap && typeof receivedLevelMap === 'object' && !Array.isArray(receivedLevelMap)
    && Object.entries(receivedLevelMap).every(([levelEntryKey, levelEntryValue]) =>
      levelEntryKey.length > 0 && Number.isSafeInteger(levelEntryValue) && (levelEntryValue as number) >= 0);
}
export function parseBorrowedLoanPage(
  rawResponseValue: unknown, previousLoanIds?: ReadonlySet<string>, requestedLoanCursor?: string | null,
): BorrowedLoanPage {
  validateBorrowedLoanSummary(rawResponseValue, previousLoanIds, requestedLoanCursor);
  const receivedLoanPage = rawResponseValue as Omit<BorrowedLoanPage,'entries'> & {entries:(BorrowedLoanEntry & {sourcePlayerId?:string})[]};
  for (const receivedLoanEntry of receivedLoanPage.entries) {
    if (('sourcePlayerId' in receivedLoanEntry && (typeof receivedLoanEntry.sourcePlayerId !== 'string' || !receivedLoanEntry.sourcePlayerId))
        || !Number.isFinite(receivedLoanEntry.startedAt) || receivedLoanEntry.expiresAt <= receivedLoanEntry.startedAt
        || ('partyCpStatus' in receivedLoanEntry && !LOAN_CP_STATUSES.has(receivedLoanEntry.partyCpStatus as string))
        || typeof receivedLoanEntry.expired !== 'boolean'
        || !validateLoanLevelMap(receivedLoanEntry.attributes) || !validateLoanLevelMap(receivedLoanEntry.skills)) {
      throw new Error('대여 파티원 정보가 올바르지 않습니다.');
    }
  }
  const normalizedLoanEntries=receivedLoanPage.entries.map(({sourcePlayerId,sourceKind,sourceId,...currentLoanFields})=>{
    const resolvedSourceKind=resolveBorrowedLoanSource(sourcePlayerId,sourceKind);
    if(sourceId!==undefined)throw new Error('대여 원본 구분이 올바르지 않습니다.');
    return sourcePlayerId===undefined?currentLoanFields:{...currentLoanFields,sourceId:sourcePlayerId,sourceKind:resolvedSourceKind};
  });
  return {...receivedLoanPage,entries:normalizedLoanEntries};
}

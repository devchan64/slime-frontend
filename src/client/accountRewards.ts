export type AccountRewardEntry = {id: string; storedAt: number; expiresAt: number; materials: Array<{materialId: string; quantity: number; nameTranslations: Record<'ko' | 'en', string>}>};
export type AccountRewardPage = {serverTime: number; nextCursor: string | null; entries: AccountRewardEntry[]};
export const REWARD_CLOCK_INTERVAL_MS = 1000;
const MILLISECONDS_PER_SECOND = 1000;

export function rewardRemainingSeconds(rewardExpirySeconds: number, serverAnchorSeconds: number, elapsedClockMilliseconds: number): number {
  return Math.max(0, rewardExpirySeconds - serverAnchorSeconds - Math.max(0, elapsedClockMilliseconds) / MILLISECONDS_PER_SECOND);
}

export type AccountRewardClaimSummary = {claimedCount: number; materialQuantity: number};
export {parseAccountRewardPage, parseAccountRewardClaim} from './account-rewards.mjs';

const CLAIMED_REWARD_STATUS = 'CLAIMED';
const REWARD_RECEIPT_FIELDS = 'claimedAt,id,status';
export type AccountRewardReceipt = {id:string;status:typeof CLAIMED_REWARD_STATUS;claimedAt:number};
export function parseAccountRewardReceipt(currentResponseValue:unknown,currentRequestedIdentifier:string):AccountRewardReceipt {
  if(!currentResponseValue||typeof currentResponseValue!=='object'||Array.isArray(currentResponseValue))
    throw new Error('개별 보상 수령 결과가 올바르지 않습니다.');
  const currentReceiptRecord=currentResponseValue as Record<string,unknown>;
  if(Object.keys(currentReceiptRecord).sort().join(',')!==REWARD_RECEIPT_FIELDS
    ||!currentRequestedIdentifier.trim()||currentReceiptRecord.id!==currentRequestedIdentifier
    ||currentReceiptRecord.status!==CLAIMED_REWARD_STATUS||typeof currentReceiptRecord.claimedAt!=='number'
    ||!Number.isFinite(currentReceiptRecord.claimedAt)||currentReceiptRecord.claimedAt<0)
    throw new Error('개별 보상 수령 ID·상태·시각이 올바르지 않습니다.');
  return currentReceiptRecord as AccountRewardReceipt;
}

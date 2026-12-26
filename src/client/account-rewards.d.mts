import type {AccountRewardClaimSummary, AccountRewardPage} from './accountRewards';
export const CLAIM_ALL_REWARDS_PATH: string;
export function accountRewardPagePath(afterRewardIdentifier?: string): string;
export function accountRewardClaimPath(accountRewardIdentifier: string): string;
export function parseAccountRewardPage(receivedRewardPage: unknown): AccountRewardPage;
export function parseAccountRewardClaim(receivedClaimResult: unknown): AccountRewardClaimSummary;

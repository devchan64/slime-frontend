import type {GuardCenterRecord, TravelerPermitQuote} from './travelerIssuance';
import type {TravelerPermitSummary} from './travelerPermits';

export const PERMIT_PRICE_P: 5;
export function parseTravelerPermitQuote(currentQuoteResponse:unknown, currentGuardEntry:GuardCenterRecord):TravelerPermitQuote;
export function validateTravelerPermitSummary(currentSummaryValue:unknown, currentServerTimestamp:number, currentPlayerIdentifier?:string):TravelerPermitSummary;
export function validateTravelerPurchaseReceipt(
  receivedPurchaseReceipt:unknown, originalPurchaseRequest:Record<string,unknown>,
  selectedGuardCenter:GuardCenterRecord, currentPlayerIdentifier:string,
):void;

import type {PartyCandidatePage} from './partyFormation';
export function parsePartyCandidatePage(currentResponseValue:unknown,currentCityIdentifier:string,currentPageCursor?:string):PartyCandidatePage;
export const PARTY_CANDIDATE_SOURCE: {readonly guild:'GUILD'; readonly user:'USER'};
export const PARTY_CANDIDATE_STATUS: {readonly available:'AVAILABLE'; readonly borrowed:'ALREADY_BORROWED'; readonly cpBlocked:'CP_OUT_OF_RANGE'; readonly full:'CAPACITY_FULL'};
export function isPartyCandidateCursor(currentCursorValue:unknown):boolean;
export function resolvePartyCandidateSource(candidateIdentifierValue:unknown):'USER'|'GUILD';
export function resolveBorrowedLoanSource(sourcePlayerId:unknown,sourceKind:unknown):'USER'|'GUILD'|undefined;

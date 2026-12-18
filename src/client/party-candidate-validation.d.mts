import type {PartyCandidatePage} from './partyFormation';
export function parsePartyCandidatePage(currentResponseValue:unknown,currentCityIdentifier:string):PartyCandidatePage;
export function resolvePartyCandidateSource(candidateIdentifierValue:unknown):'USER'|'GUILD';
export function resolveBorrowedLoanSource(sourcePlayerId:unknown,sourceKind:unknown):'USER'|'GUILD'|undefined;

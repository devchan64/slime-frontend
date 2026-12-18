export {BORROWED_EXCLUSION_LABELS,parseBorrowedParticipation} from './borrowed-participation-validation.mjs';
import {BORROWED_EXCLUSION_LABELS} from './borrowed-participation-validation.mjs';
export type BorrowedMember = {loanId:string;name:string;sourceKind?:'USER'|'GUILD'};
export type BorrowedExclusion = BorrowedMember & {reason:keyof typeof BORROWED_EXCLUSION_LABELS};
export type BorrowedParticipation = {serverTime:number;participants:BorrowedMember[];excluded:BorrowedExclusion[]};

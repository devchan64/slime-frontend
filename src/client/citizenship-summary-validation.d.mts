import type {CitizenshipSummary} from './citizenshipSummary';
export function validateCitizenshipSummary(currentSummaryValue:unknown):CitizenshipSummary;
export function hasLocalCitizenship(summary: CitizenshipSummary | undefined, cityId: string, serverTime: number): boolean;
export const CITIZENSHIP_STATUS: Readonly<{pending:'PENDING';valid:'VALID';expired:'EXPIRED'}>;

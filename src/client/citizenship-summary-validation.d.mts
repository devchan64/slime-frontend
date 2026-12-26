import type {CitizenshipSummary} from './citizenshipSummary';
export function validateCitizenshipSummary(currentSummaryValue:unknown):CitizenshipSummary;
export function hasLocalCitizenship(summary: CitizenshipSummary | undefined, cityId: string, serverTime: number): boolean;

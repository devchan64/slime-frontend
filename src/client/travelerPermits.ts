export type TravelerPermitRecord = {
  instanceId: string; itemId: 'city-traveler-permit'; playerId: string; cityId: string; cityName: string;
  issuerId: string; issuerName?: string; issuedAt: number; expiresAt: number; status: 'PENDING' | 'VALID' | 'EXPIRED';
  nameTranslations: {ko: string; en: string}; quantity: 1; weightG: null;
};
export type TravelerPermitSummary = {records: TravelerPermitRecord[]};
export {validateTravelerPermitSummary} from './traveler-permit-validation.mjs';

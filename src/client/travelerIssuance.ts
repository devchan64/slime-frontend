import {validateTravelerBarterQuote,type TravelerBarterSelection,type TravelerBarterPayment} from './traveler-barter-validation.mjs';
export type {TravelerBarterPayment} from './traveler-barter-validation.mjs';
import {parseTravelerPermitQuote} from './traveler-permit-validation.mjs';
import type {State} from './types';

export type GuardCenterRecord = {id:string;cityId:string;mapId:string;connectionId:string;name:string;position:{column:number;row:number}};
export type TravelerPermitQuote = {guardCenterId:string;cityId:string;policyVersion:number;priceP:number;validitySeconds:number;serverTime:number;expiresAt:number};
export {PERMIT_PRICE_P, parseTravelerPermitQuote, validateTravelerPurchaseReceipt} from './traveler-permit-validation.mjs';

export function findFieldGuardCenter(currentMapDefinition: State['map'], currentConnectionIdentifier: string): GuardCenterRecord | undefined {
  if (currentMapDefinition.guardCenters === undefined) return undefined;
  if (!Array.isArray(currentMapDefinition.guardCenters)) throw new Error('경비센터 목록이 올바르지 않습니다.');
  const currentGuardIdentifiers = new Set<string>();
  for (const currentGuardRecord of currentMapDefinition.guardCenters) {
    const currentConnectionRecord = currentMapDefinition.connections.find(currentConnectionEntry => currentConnectionEntry.id === currentGuardRecord?.connectionId);
    if (!currentGuardRecord || Object.keys(currentGuardRecord).sort().join(',') !== 'cityId,connectionId,id,mapId,name,position' || currentMapDefinition.safeTown || currentGuardRecord.mapId !== currentMapDefinition.id
      || ![currentGuardRecord.id,currentGuardRecord.name,currentGuardRecord.cityId].every(currentTextValue => typeof currentTextValue === 'string' && !!currentTextValue.trim())
      || currentGuardIdentifiers.has(currentGuardRecord.id) || !currentConnectionRecord || currentConnectionRecord.target !== currentGuardRecord.cityId
      || currentConnectionRecord.targetSafeTown !== true || !currentGuardRecord.position
      || currentGuardRecord.position.column !== currentConnectionRecord.column || currentGuardRecord.position.row !== currentConnectionRecord.row) throw new Error('경비센터와 도시 입구가 일치하지 않습니다.');
    currentGuardIdentifiers.add(currentGuardRecord.id);
  }
  return currentMapDefinition.guardCenters.find(currentGuardRecord => currentGuardRecord.connectionId === currentConnectionIdentifier);
}

export function parseTravelerBarterQuote(currentResponseValue:TravelerPermitQuote & {payment:TravelerBarterPayment},currentGuardDefinition:GuardCenterRecord,currentSelection:TravelerBarterSelection){
  return validateTravelerBarterQuote(currentResponseValue,currentGuardDefinition,currentSelection,parseTravelerPermitQuote);
}

export type RefiningMissionRecord = {playerId:string;requestId:string;status:'ACTIVE'|'CANCELLED'|'COMPLETED';acceptedAt:number;cancelledAt?:number|null;completedAt?:number|null;quote:{definitionSnapshot:{missionId:string;cityId:string;receiverNpcId:string;collectionId:string;grade:string;quantity:number;rewardP:number};deposit:{depositP:number};rewardP:number;refining:{inputQuantity:number;outputQuantity:number;costP:number;durationSeconds:number;grade:string;outputMaterial:{name:string;englishName:string}}}};
export type RefiningMissionDestination={refiningCityNameTranslations:{ko:string;en:string};receiverCityNameTranslations:{ko:string;en:string};receiverName:string};
export type RefiningMissionPage = {playerVersion:number;serverTime:number;nextOffset:number|null;entries:RefiningMissionRecord[];destinations?:Record<string,RefiningMissionDestination>};
export const MISSION_REQUEST_ID_PATTERN:RegExp;
export function validateMissionRecord(currentValue:unknown,currentPlayerIdentifier:string):RefiningMissionRecord;
export function validateMissionPage(currentValue:unknown,currentPlayerIdentifier:string,currentPageOffset?:number):RefiningMissionPage;

export function validateMissionCancellation(currentReceiptValue:unknown,currentOriginalRecord:RefiningMissionRecord,currentPlayerIdentifier:string):RefiningMissionRecord;
export const REFINING_MISSION_STATUS: {readonly active: 'ACTIVE'; readonly cancelled: 'CANCELLED'; readonly completed: 'COMPLETED'};

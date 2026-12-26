export const PARTY_FORMATION_ACTION:Readonly<{add:'ADD';remove:'REMOVE'}>;
export function validatePartyFormationReceipt(currentReceiptValue:unknown,currentRequestIdentifier:string,currentActionName:'ADD'|'REMOVE',currentRemovedLoan?:string):void;
export function validateFormationPlayerState(receivedPlayerState:unknown, currentPlayerState:import('./types').State|null|undefined, originalRequestVersion:number):void;

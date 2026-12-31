import type {State} from './types';
export function validateTradeResultEnvelope(
  currentTradeResponse:unknown, originalTradeRequest:{expectedVersion:number; requestId:string},
):void;
export function validateFacilityTradeResponse(
  currentTradeResponse:unknown, originalTradeRequest:Record<string,unknown>, originalPlayerState:State|null|undefined,
  validateTradeReceipt:(currentTradeReceipt:unknown)=>void, responseOptions?:{allowStateOnly?:boolean;citizenshipReplay?:boolean},
):void;

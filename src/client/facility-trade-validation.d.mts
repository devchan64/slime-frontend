import type {State} from './types';
export function validateFacilityTradeResponse(
  currentTradeResponse:unknown, originalTradeRequest:Record<string,unknown>, originalPlayerState:State|null|undefined,
  validateTradeReceipt:(currentTradeReceipt:unknown)=>void, responseOptions?:{allowStateOnly:boolean},
):void;

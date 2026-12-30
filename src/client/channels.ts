import {isHealthDepleted} from './health-state.mjs';
import type {State} from './types';
import {LocalizedError} from './notice';

import {FIELD_MODE} from './travelContract';
import {CHANNEL_ADDRESS_INPUT_PATTERN, CHANNEL_LIST_STATUS, normalizeChannelAddressInput, worldChannelPrefix, validateChannelListing} from './channel-contract.mjs';
export {CHANNEL_TEXT_MAX_LENGTH as CHANNEL_ADDRESS_MAX_LENGTH} from './channel-contract.mjs';

const INVALID_CHANNEL_ADDRESS = 'channels.invalidAddress';
const INVALID_CHANNEL_LIST = 'channels.invalidList';
export type ChannelIdentity = {id:string;address:string;mapDefinitionId:string};
export type ChannelListingEntry = ChannelIdentity & {status:'OPEN'|'DRAINING'|'CLOSED';onlineUsers?:number;reservedSeats?:number;capacity?:number};
export type ChannelJoinTarget = {channelId:string}|{address:string};

export function normalizeChannelAddress(currentAddressInput: string): string {
  try {
    return normalizeChannelAddressInput(currentAddressInput);
  } catch {
    throw new LocalizedError(INVALID_CHANNEL_ADDRESS);
  }
}

export function parseChannelListing(currentListingValue: unknown): ChannelListingEntry[] {
  try {
    return validateChannelListing(currentListingValue);
  } catch {
    throw new LocalizedError(INVALID_CHANNEL_LIST);
  }
}

export function compareChannelAddresses(currentFirstEntry:ChannelListingEntry,currentSecondEntry:ChannelListingEntry):number {
  const currentFirstParts=CHANNEL_ADDRESS_INPUT_PATTERN.exec(currentFirstEntry.address)!;
  const currentSecondParts=CHANNEL_ADDRESS_INPUT_PATTERN.exec(currentSecondEntry.address)!;
  return currentFirstParts[1].length-currentSecondParts[1].length
    || (currentFirstParts[1]<currentSecondParts[1]?-1:currentFirstParts[1]>currentSecondParts[1]?1:0)
    || (BigInt(currentFirstParts[2])<BigInt(currentSecondParts[2])?-1:BigInt(currentFirstParts[2])>BigInt(currentSecondParts[2])?1:0);
}

export function channelMovementRestriction(currentGameState:State|null):string|null {
  if(!currentGameState?.channel)return 'channels.stateRequired';
  if(currentGameState.me.mode!==FIELD_MODE || currentGameState.me.battleId || currentGameState.battle || currentGameState.reservation)return 'channels.fieldRequired';
  if(currentGameState.me.partyId)return 'channels.leaveParty';
  if(currentGameState.me.healthRecoveryPending || isHealthDepleted(currentGameState.me))return 'channels.recoveryRequired';
  if((currentGameState.me.fp??0)<0)return 'channels.fpRequired';
  return null;
}

export function channelTargetRestriction(currentGameState:State,currentChannelEntry:ChannelListingEntry):string|null {
  if(currentChannelEntry.mapDefinitionId!==currentGameState.map.id)return 'channels.differentMap';
  if(currentChannelEntry.id===currentGameState.channel?.id)return 'channels.alreadyHere';
  return channelSeatRestriction(currentChannelEntry);
}

export function channelSeatRestriction(currentChannelEntry:ChannelListingEntry) {
  if(currentChannelEntry.status!==CHANNEL_LIST_STATUS.open)return 'channels.closed';
  if(currentChannelEntry.reservedSeats!==undefined && currentChannelEntry.capacity!==undefined && currentChannelEntry.reservedSeats>=currentChannelEntry.capacity)return 'channels.full';
  return null;
}

/** 서버 목록에서도 현재 월드·시즌과 선택한 출구가 일치하는 도착지만 표시한다. */
export function gateChannels(state:State, target:string, listing:unknown) {
  const id=state.channel?.id;
  const scope=worldChannelPrefix(id);
  if (!state.me.openWorldOnly || !scope) return [];
  return parseChannelListing(listing)
    .filter(entry=>entry.mapDefinitionId===target && entry.id.startsWith(scope) && entry.id!==id)
    .sort(compareChannelAddresses);
}

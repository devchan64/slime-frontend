import type {ChannelListingEntry} from './channels';
import type {State} from './types';

export const CHANNEL_LIST_PATH: string;
export const CHANNEL_JOIN_PATH: string;
export const CHANNEL_LIST_STATUS: {readonly open:'OPEN'; readonly draining:'DRAINING'; readonly closed:'CLOSED'};
export const CHANNEL_ADDRESS_INPUT_PATTERN: RegExp;
export const CHANNEL_TEXT_MAX_LENGTH: number;
export function channelListingContext(currentGameState: State | null | undefined): string | null;
export function normalizeChannelAddressInput(currentAddressInput: string): string;
export function validateChannelIdentifierInput(currentIdentifierInput: string): string;
export function validateChannelListing(currentListingResponse: unknown): ChannelListingEntry[];
export function worldChannelPrefix(id?:string): string | null;

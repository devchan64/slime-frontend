export const PARCEL_ATTACHMENT_KIND:{readonly money:'money';readonly item:'item';readonly costume:'costume'};
export function isParcelIdentifier(currentParcelIdentifier:unknown):boolean;
export type ParcelAttachment={kind:'money';amountP:number}|{kind:'costume';costumeId:string}|{kind:'item';category:string;itemId:string;quantity:number};
type ParcelState='ready'|'paid'|'ended'|'waiting'|'review'|'restricted';
export const PARCEL_STATES:Record<ParcelState,`parcels.${ParcelState}`>;
export const PARCEL_READY:'ready';
export function parcelNumbers(entry:ParcelEntry):number[]|undefined;
export type ParcelEntry={attachmentStates?:ParcelState[];parcelId:string;sentAt:number;expiresAt:number;attachments:ParcelAttachment[];attachmentNames?:({ko:string;en:string}|null)[]};
export type ParcelPageBoundary = Pick<ParcelEntry,'parcelId'|'sentAt'>;
export type ParcelListing={serverTime:number;playerVersion:number;nextCursor:string|null;entries:ParcelEntry[]};
export function validateParcelListing(currentListingRecord:unknown,previousParcelEntry?:ParcelPageBoundary|null):ParcelListing;
export function validateParcelAttachments(currentAttachmentEntries:unknown):string[];
export function formatParcelListing(currentListingRecord:unknown,currentNameLocale?:'ko'|'en'|null,previousParcelEntry?:ParcelPageBoundary|null):string;
export function validateParcelReceipt(currentReceiptRecord:unknown,currentParcelIdentifier:string,currentPlayerIdentifier:string,currentExpectedAttachments?:ParcelAttachment[]):{parcelId:string;playerId:string;facilityId:string;claimedAt:number;attachments:ParcelAttachment[]};

export function validateNamedParcelListing(currentListingRecord:unknown,previousParcelEntry?:ParcelPageBoundary|null):ParcelListing;
export function validateParcelClaimResult(receivedClaimResult:unknown,originalClaimContext:{
  requestId?:string;attachmentNumbers?:number[];playerId:string;generation:number;parcelId:string;expectedVersion:number;attachments?:ParcelAttachment[];
}):void;
export class ParcelAlreadyClaimedError extends Error {}

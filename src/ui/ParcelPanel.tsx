import {parcelListingPath, parcelClaimPath} from '../client/account-inventory-paths.mjs';
import {canUseCostumes} from '../client/costumeAccess';
import {useEffect,useRef,useState} from 'preact/hooks';
import type {Client} from '../client/api';
import {isCommandOutcomeUncertain} from '../client/response';
import {noticeText,type Notice} from '../client/notice';
import {PARCEL_ATTACHMENT_KIND,validateNamedParcelListing,validateParcelReceipt,type ParcelListing,type ParcelPageBoundary,type ParcelAttachment} from '../client/parcel-validation.mjs';
import {useTranslation} from '../i18n';

const PARCEL_EXPIRATION_REFRESH_MILLISECONDS=1000;

export function ParcelPanel({gameSessionClient,actionsAreDisabled}:{gameSessionClient:Client;actionsAreDisabled:boolean}){
 const {t:translateParcelText,locale:currentParcelLocale}=useTranslation();
 const [parcelPageCursorHistory,setParcelPageCursorHistory]=useState<(ParcelPageBoundary|null)[]>([null]);
 const [currentParcelListing,setCurrentParcelListing]=useState<ParcelListing|null>(null);
 const [currentParcelNotice,setCurrentParcelNotice]=useState<Notice>('');
 const [currentRequestPending,setCurrentRequestPending]=useState(false);
 const [currentUncertainParcel,setCurrentUncertainParcel]=useState<string|null>(null);
 const currentListingClock=useRef<{serverTime:number;receivedAt:number}|null>(null);
 const [currentDisplayTime,setCurrentDisplayTime]=useState(0);
 function readParcelServerTime(){return currentListingClock.current?currentListingClock.current.serverTime+(performance.now()-currentListingClock.current.receivedAt)/1000:0;}
 const currentActiveReference=useRef(false);
 const currentPendingReference=useRef(false);
 const currentOriginalRequest=useRef<{parcelId:string;expectedVersion:number;attachments:ParcelAttachment[]}|null>(null);
 const currentInitialContext=useRef({owner:gameSessionClient.tokens?.user_id,playerId:gameSessionClient.state?.me.id,generation:gameSessionClient.state?.generation});
 function parcelContextMatches(){return currentActiveReference.current&&!!gameSessionClient.state&&gameSessionClient.tokens?.user_id===currentInitialContext.current.owner&&gameSessionClient.state.me.id===currentInitialContext.current.playerId&&gameSessionClient.state.generation===currentInitialContext.current.generation;}
 async function loadParcelListing(requestedCursorHistory:(ParcelPageBoundary|null)[]=[null]){
  if(actionsAreDisabled||currentPendingReference.current||currentOriginalRequest.current||!parcelContextMatches())return;
  currentPendingReference.current=true;setCurrentRequestPending(true);setCurrentParcelNotice('');
  try{
   const previousParcelEntry = requestedCursorHistory.at(-1);
   const receivedParcelData = await gameSessionClient.request(parcelListingPath(previousParcelEntry?.parcelId));
   const currentResponseRecord = validateNamedParcelListing(receivedParcelData, previousParcelEntry);
   if(parcelContextMatches()){currentListingClock.current={serverTime:currentResponseRecord.serverTime,receivedAt:performance.now()};setCurrentDisplayTime(currentResponseRecord.serverTime);setCurrentParcelListing(currentResponseRecord);setParcelPageCursorHistory(requestedCursorHistory);}
  }catch(currentRequestError){if(parcelContextMatches())setCurrentParcelNotice(currentRequestError as Error);}
  finally{currentPendingReference.current=false;if(parcelContextMatches())setCurrentRequestPending(false);}
 }
 async function claimParcelEntry(currentParcelIdentifier:string){
  if(actionsAreDisabled||currentPendingReference.current||!parcelContextMatches()||(!currentOriginalRequest.current&&!currentParcelListing))return;
  if(!currentOriginalRequest.current){
   const currentSelectedParcel=currentParcelListing!.entries.find(currentParcelEntry=>currentParcelEntry.parcelId===currentParcelIdentifier);
   if(!currentSelectedParcel||currentSelectedParcel.expiresAt<=readParcelServerTime()){setCurrentDisplayTime(readParcelServerTime());setCurrentParcelNotice({key:'parcels.expired'});return;}
  }
  const currentRequestRecord=currentOriginalRequest.current??{parcelId:currentParcelIdentifier,expectedVersion:currentParcelListing!.playerVersion,attachments:structuredClone(currentParcelListing!.entries.find(currentParcelEntry=>currentParcelEntry.parcelId===currentParcelIdentifier)!.attachments)};
  if(currentRequestRecord.parcelId!==currentParcelIdentifier)return;
  currentOriginalRequest.current=currentRequestRecord;currentPendingReference.current=true;setCurrentRequestPending(true);setCurrentParcelNotice('');
  try{
   const currentResponseRecord=await gameSessionClient.request(parcelClaimPath(currentParcelIdentifier),{expectedVersion:currentRequestRecord.expectedVersion});
   validateParcelReceipt(currentResponseRecord.receipt,currentParcelIdentifier,gameSessionClient.state!.me.id,currentRequestRecord.attachments);
   if(currentResponseRecord.state?.me?.id!==gameSessionClient.state?.me.id||currentResponseRecord.state?.generation!==gameSessionClient.state?.generation)throw new Error('소포 수령 응답의 플레이어·세션이 다릅니다.');
   if(!parcelContextMatches())return;
   gameSessionClient.accept(currentResponseRecord.state);
   currentOriginalRequest.current=null;setCurrentUncertainParcel(null);setCurrentParcelListing(null);setCurrentParcelNotice({key:'parcels.received'});
  }catch(currentRequestError){if(parcelContextMatches()){
   const currentOutcomeUncertain=isCommandOutcomeUncertain(currentRequestError);
   setCurrentUncertainParcel(currentOutcomeUncertain?currentParcelIdentifier:null);
   if(!currentOutcomeUncertain){currentOriginalRequest.current=null;setCurrentParcelListing(null);}
   setCurrentParcelNotice(currentRequestError as Error);
  }}finally{currentPendingReference.current=false;if(parcelContextMatches())setCurrentRequestPending(false);}
 }
 function loadNextParcelPage() {
   const lastParcelEntry = currentParcelListing?.entries.at(-1);
   if (!lastParcelEntry || !currentParcelListing?.nextCursor) return;
   const nextPageBoundary = {parcelId:lastParcelEntry.parcelId, sentAt:lastParcelEntry.sentAt};
   return loadParcelListing([...parcelPageCursorHistory, nextPageBoundary]);
 }

 function formatParcelAttachment(currentAttachmentRecord:ParcelAttachment,currentAttachmentNames:{ko:string;en:string}|null){
  if(currentAttachmentRecord.kind===PARCEL_ATTACHMENT_KIND.money)return translateParcelText('parcels.money',{amount:currentAttachmentRecord.amountP});
  if(currentAttachmentRecord.kind===PARCEL_ATTACHMENT_KIND.costume)return translateParcelText('parcels.costume',{name:currentAttachmentNames?.[currentParcelLocale] ?? currentAttachmentRecord.costumeId});
  return translateParcelText('parcels.item',{name:currentAttachmentNames![currentParcelLocale],quantity:currentAttachmentRecord.quantity});
 }
 useEffect(()=>{
  if(!currentParcelListing)return;
  const currentExpirationTimer=window.setInterval(()=>setCurrentDisplayTime(readParcelServerTime()),PARCEL_EXPIRATION_REFRESH_MILLISECONDS);
  return()=>window.clearInterval(currentExpirationTimer);
 },[currentParcelListing]);
 useEffect(()=>{currentActiveReference.current=true;return()=>{currentActiveReference.current=false;};},[]);
 useEffect(()=>{if(!currentParcelListing)void loadParcelListing();},[actionsAreDisabled]);
 return <section class="guild-trade-panel" aria-label={translateParcelText('parcels.title')}>
  <h3>{translateParcelText('parcels.title')}</h3><p>{translateParcelText('parcels.help')}</p>
  <button class="secondary compact" disabled={actionsAreDisabled||currentRequestPending||!!currentUncertainParcel} onClick={()=>void loadParcelListing()}>{translateParcelText('parcels.refresh')}</button>
  {currentParcelListing?.entries.length===0&&<p>{translateParcelText('parcels.empty')}</p>}
  {currentParcelListing?.entries.map(currentParcelEntry=><article key={currentParcelEntry.parcelId}>
   <ul>{currentParcelEntry.attachments.map((currentAttachmentRecord,currentAttachmentIndex)=><li key={currentAttachmentIndex}>{formatParcelAttachment(currentAttachmentRecord,currentParcelEntry.attachmentNames![currentAttachmentIndex])}</li>)}</ul>
   <p>{translateParcelText('parcels.expires',{time:new Date(currentParcelEntry.expiresAt*1000).toLocaleString(currentParcelLocale)})}</p>
   {currentParcelEntry.expiresAt<=currentDisplayTime&&<p>{translateParcelText('parcels.expired')}</p>}
   {!canUseCostumes(gameSessionClient.state?.me) && currentParcelEntry.attachments.some(item=>item.kind===PARCEL_ATTACHMENT_KIND.costume)
     ? <p>{translateParcelText('parcels.costumeWorldOnly')}</p>
     : <button class="compact" disabled={actionsAreDisabled||currentRequestPending||!!currentUncertainParcel||currentParcelEntry.expiresAt<=currentDisplayTime} onClick={()=>void claimParcelEntry(currentParcelEntry.parcelId)}>{translateParcelText('parcels.claim')}</button>}
  </article>)}
  {currentParcelListing&&<nav class="record-page-navigation" aria-label={translateParcelText('parcels.pagination')}>
   <button class="secondary compact" disabled={actionsAreDisabled||currentRequestPending||!!currentUncertainParcel||parcelPageCursorHistory.length<=1} onClick={()=>void loadParcelListing(parcelPageCursorHistory.slice(0,-1))}>{translateParcelText('parcels.previous')}</button>
   <span role="status">{translateParcelText('parcels.page',{page:parcelPageCursorHistory.length})}</span>
   <button class="secondary compact" disabled={actionsAreDisabled||currentRequestPending||!!currentUncertainParcel||!currentParcelListing.nextCursor} onClick={()=>void loadNextParcelPage()}>{translateParcelText('parcels.next')}</button>
  </nav>}
  {currentUncertainParcel&&<><p>{translateParcelText('parcels.uncertain')}</p><button disabled={actionsAreDisabled||currentRequestPending} onClick={()=>void claimParcelEntry(currentUncertainParcel)}>{translateParcelText('parcels.retry')}</button></>}
  {currentRequestPending&&<p role="status">{translateParcelText('parcels.pending')}</p>}
  {currentParcelNotice&&<p role="status">{noticeText(currentParcelNotice,currentParcelLocale,translateParcelText)}</p>}
 </section>;
}

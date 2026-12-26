import {guildFacilityPaths} from '../client/facility-trade-paths.mjs';
import {captureFacilitySessionContext,matchesFacilitySessionContext} from '../client/facilitySessionContext';
import {useEffect,useRef,useState} from 'preact/hooks';
import type {Client} from '../client/api';
import {ApiError} from '../client/response';
import {noticeText,type Notice} from '../client/notice';
import {parseCitizenshipPriceQuote,validateCitizenshipPurchaseReceipt} from '../client/guildTrade';
import {useTranslation} from '../i18n';

const CITIZENSHIP_PRICE_TICK_MS=1000;
type CitizenshipPriceQuote={price:number;deadline:number;policyVersion:number;quotedExpiresAt:number;playerVersion:number};
export function CitizenshipPricePanel({gameSessionClient,currentFacilityIdentifier,actionsAreDisabled,embeddedPanelEnabled=false}:{gameSessionClient:Client;currentFacilityIdentifier:string;actionsAreDisabled:boolean;embeddedPanelEnabled?:boolean}){
  const {t:translateCitizenshipText,locale:currentCitizenshipLocale}=useTranslation();
  const [currentPriceQuote,setCurrentPriceQuote]=useState<CitizenshipPriceQuote|null>(null);
  const [currentRemainingSeconds,setCurrentRemainingSeconds]=useState(0);
  const [currentPriceNotice,setCurrentPriceNotice]=useState<Notice>('');
  const [currentRequestPending,setCurrentRequestPending]=useState(false);
  const [currentPurchaseUncertain,setCurrentPurchaseUncertain]=useState(false);
  const activePanelReference=useRef(false);
  const pendingRequestReference=useRef(false);
  const originalPurchaseReference=useRef<Record<string,unknown>|null>(null);
  const originalSessionReference=useRef(captureFacilitySessionContext(gameSessionClient));
  const currentGuildPaths = guildFacilityPaths(currentFacilityIdentifier);
  function citizenshipSessionMatches(){return activePanelReference.current&&matchesFacilitySessionContext(gameSessionClient,originalSessionReference.current);}
  async function requestCitizenshipPrice(){
    if(actionsAreDisabled||pendingRequestReference.current||!citizenshipSessionMatches())return;
    pendingRequestReference.current=true;setCurrentRequestPending(true);setCurrentPriceNotice('');setCurrentPriceQuote(null);
    const currentRequestStarted=performance.now();
    try{
      const currentReceivedQuote=parseCitizenshipPriceQuote(await gameSessionClient.request(currentGuildPaths.citizenshipQuote),originalSessionReference.current.map!);
      if(citizenshipSessionMatches()){
        // 브라우저 시계 대신 단조 시각을 쓰고 왕복 지연을 포함해 보수적으로 만료시킨다.
        const currentQuoteDeadline=currentRequestStarted+(currentReceivedQuote.expiresAt-currentReceivedQuote.serverTime)*1000;
        setCurrentPriceQuote({price:currentReceivedQuote.priceP,deadline:currentQuoteDeadline,policyVersion:currentReceivedQuote.policyVersion,
          quotedExpiresAt:currentReceivedQuote.expiresAt,playerVersion:gameSessionClient.state!.me.version});
        setCurrentRemainingSeconds(Math.max(0,Math.ceil((currentQuoteDeadline-performance.now())/1000)));
        originalPurchaseReference.current=null;setCurrentPurchaseUncertain(false);
      }
    }catch(currentRequestError){if(citizenshipSessionMatches())setCurrentPriceNotice(currentRequestError as Error);}
    finally{pendingRequestReference.current=false;if(citizenshipSessionMatches())setCurrentRequestPending(false);}
  }
  async function confirmCitizenshipPurchase(){
    if(actionsAreDisabled||pendingRequestReference.current||!citizenshipSessionMatches()||!currentPriceQuote||(!currentPurchaseUncertain&&currentRemainingSeconds<=0))return;
    pendingRequestReference.current=true;setCurrentRequestPending(true);setCurrentPriceNotice('');
    const currentOriginalRequest=originalPurchaseReference.current??{requestId:crypto.randomUUID(),expectedVersion:currentPriceQuote.playerVersion,
      policyVersion:currentPriceQuote.policyVersion,priceP:currentPriceQuote.price,quotedExpiresAt:currentPriceQuote.quotedExpiresAt};
    originalPurchaseReference.current=currentOriginalRequest;
    try{
      const currentPurchaseResponse=await gameSessionClient.request(currentGuildPaths.citizenshipPurchases,currentOriginalRequest);
      validateCitizenshipPurchaseReceipt(currentPurchaseResponse.receipt,currentOriginalRequest,currentFacilityIdentifier,originalSessionReference.current.map!);
      if(!citizenshipSessionMatches())return;
      gameSessionClient.accept(currentPurchaseResponse.state);
      setCurrentPriceQuote(null);originalPurchaseReference.current=null;setCurrentPurchaseUncertain(false);
      setCurrentPriceNotice({key:'guild.citizenshipPurchased'});
    }catch(currentPurchaseError){
      if(citizenshipSessionMatches()){
        const currentOutcomeUncertain=!(currentPurchaseError instanceof ApiError)||currentPurchaseError.status>=500;
        setCurrentPurchaseUncertain(currentOutcomeUncertain);
        if(!currentOutcomeUncertain){setCurrentPriceQuote(null);originalPurchaseReference.current=null;}
        setCurrentPriceNotice(currentPurchaseError as Error);
      }
    }finally{pendingRequestReference.current=false;if(citizenshipSessionMatches())setCurrentRequestPending(false);}
  }
  useEffect(()=>{activePanelReference.current=true;return()=>{activePanelReference.current=false;};},[]);
  const initialEmbeddedRequest=useRef(false);
  useEffect(()=>{
    if(!embeddedPanelEnabled||actionsAreDisabled||initialEmbeddedRequest.current)return;
    initialEmbeddedRequest.current=true;void requestCitizenshipPrice();
  },[embeddedPanelEnabled,actionsAreDisabled]);
  useEffect(()=>{
    if(!currentPriceQuote)return;
    const currentRefreshTimer=window.setInterval(()=>setCurrentRemainingSeconds(Math.max(0,Math.ceil((currentPriceQuote.deadline-performance.now())/1000))),CITIZENSHIP_PRICE_TICK_MS);
    return()=>window.clearInterval(currentRefreshTimer);
  },[currentPriceQuote]);
  return <section class="guild-trade-panel">
    <button class="secondary compact" disabled={actionsAreDisabled||currentRequestPending||currentPurchaseUncertain} onClick={()=>void requestCitizenshipPrice()}>{translateCitizenshipText(embeddedPanelEnabled?'journal.refresh':('guild.citizenshipPrice'))}</button>
    {currentPriceQuote&&<div>{currentRemainingSeconds>0?<p>{translateCitizenshipText('guild.citizenshipQuote',{price:currentPriceQuote.price,seconds:currentRemainingSeconds})}</p>
      :<p role="status">{translateCitizenshipText('guild.citizenshipExpired')}</p>}
      {(currentRemainingSeconds>0||currentPurchaseUncertain)&&<><small>{translateCitizenshipText('guild.citizenshipPurchaseHelp',{price:currentPriceQuote.price})}</small>
        <button class="compact" disabled={actionsAreDisabled||currentRequestPending} onClick={()=>void confirmCitizenshipPurchase()}>{translateCitizenshipText(currentPurchaseUncertain?'guild.citizenshipRetry':'guild.citizenshipPurchase')}</button></>}</div>}
    {currentPurchaseUncertain&&<p role="status">{translateCitizenshipText('guild.citizenshipUncertain')}</p>}
    {currentRequestPending&&<p role="status">{translateCitizenshipText('guild.pending')}</p>}
    {currentPriceNotice&&<p role="status">{noticeText(currentPriceNotice,currentCitizenshipLocale,translateCitizenshipText)}</p>}
  </section>;
}

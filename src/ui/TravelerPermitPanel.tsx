import {travelerPermitPaths} from '../client/facility-trade-paths.mjs';
import {captureFacilitySessionContext,matchesFacilitySessionContext} from '../client/facilitySessionContext';
import {useEffect,useRef,useState} from 'preact/hooks';
import type {Client} from '../client/api';
import {ApiError} from '../client/response';
import {noticeText,type Notice} from '../client/notice';
import {canConfirmPermit,permitBudget,permitNotice,type PermitMaterial} from '../client/permitPayment';
import {PERMIT_PRICE_P,parseTravelerBarterQuote,type TravelerBarterPayment,parseTravelerPermitQuote,validateTravelerPurchaseReceipt,type GuardCenterRecord} from '../client/travelerIssuance';
import {useTranslation} from '../i18n';

const LEGACY_MATERIAL_KINDS = new Set(['material','refined_material']);
const TRAVELER_PRICE_TICK_MS=1000;
type TravelerPriceQuote={price:number;deadline:number;policyVersion:number;quotedExpiresAt:number;playerVersion:number;payment?:TravelerBarterPayment};
export function TravelerPermitPanel({gameSessionClient,currentGuardDefinition,actionsAreDisabled}:{gameSessionClient:Client;currentGuardDefinition:GuardCenterRecord;actionsAreDisabled:boolean}){
  const {t:translateTravelerText,locale:currentTravelerLocale}=useTranslation();
  const [currentPriceQuote,setCurrentPriceQuote]=useState<TravelerPriceQuote|null>(null);
  const [currentRemainingSeconds,setCurrentRemainingSeconds]=useState(0);
  const [currentPriceNotice,setCurrentPriceNotice]=useState<Notice>('');
  const [currentRequestPending,setCurrentRequestPending]=useState(false);
  const [currentPurchaseUncertain,setCurrentPurchaseUncertain]=useState(false);
  const [currentBarterEnabled,setCurrentBarterEnabled]=useState(false);
  const [currentCashSelection,setCurrentCashSelection]=useState('0');
  const [currentMaterialSelection,setCurrentMaterialSelection]=useState<Record<string,string>>({});
  function invalidateTravelerSelection(){setCurrentPriceQuote(null);setCurrentPriceNotice('');}
  const activePanelReference=useRef(false);
  const pendingRequestReference=useRef(false);
  const originalPurchaseReference=useRef<Record<string,unknown>|null>(null);
  const originalSessionReference=useRef(captureFacilitySessionContext(gameSessionClient));
  const currentPermitPaths = travelerPermitPaths(currentGuardDefinition.id);
  function travelerSessionMatches(){return activePanelReference.current&&matchesFacilitySessionContext(gameSessionClient,originalSessionReference.current);}
  async function requestTravelerPrice(){
    if(quoteBlocked||actionsAreDisabled||pendingRequestReference.current||originalPurchaseReference.current||!travelerSessionMatches())return;
    pendingRequestReference.current=true;setCurrentRequestPending(true);setCurrentPriceNotice('');setCurrentPriceQuote(null);
    const currentRequestStarted=performance.now();
    const currentPlayerVersion=gameSessionClient.state!.me.version;
    try{
      const currentPaymentSelection = budget.payment;
      const currentRequestPath=currentPaymentSelection ? currentPermitPaths.barter : currentPermitPaths.quote;
      const currentResponseValue=await gameSessionClient.request(currentRequestPath,currentPaymentSelection);
      const currentReceivedQuote: ReturnType<typeof parseTravelerPermitQuote> & {payment?:TravelerBarterPayment}=currentPaymentSelection
        ?parseTravelerBarterQuote(currentResponseValue,currentGuardDefinition,currentPaymentSelection):parseTravelerPermitQuote(currentResponseValue,currentGuardDefinition);
      if(travelerSessionMatches()&&gameSessionClient.state!.me.version===currentPlayerVersion){
        // 브라우저 시계 대신 단조 시각을 쓰고 왕복 지연을 포함해 보수적으로 만료시킨다.
        const currentQuoteDeadline=currentRequestStarted+(currentReceivedQuote.expiresAt-currentReceivedQuote.serverTime)*1000;
        setCurrentPriceQuote({price:currentReceivedQuote.priceP,deadline:currentQuoteDeadline,policyVersion:currentReceivedQuote.policyVersion,
          quotedExpiresAt:currentReceivedQuote.expiresAt,playerVersion:currentPlayerVersion,payment:currentReceivedQuote.payment});
        setCurrentRemainingSeconds(Math.max(0,Math.ceil((currentQuoteDeadline-performance.now())/1000)));
        originalPurchaseReference.current=null;setCurrentPurchaseUncertain(false);
      }
    }catch(currentRequestError){if(travelerSessionMatches())setCurrentPriceNotice(permitNotice(currentRequestError));}
    finally{pendingRequestReference.current=false;if(travelerSessionMatches())setCurrentRequestPending(false);}
  }
  async function confirmTravelerPurchase(){
    if (confirmBlocked || actionsAreDisabled || pendingRequestReference.current || !travelerSessionMatches() || !currentPriceQuote) return;
    if (!currentPurchaseUncertain && (gameSessionClient.state!.me.version !== currentPriceQuote.playerVersion
        || performance.now() >= currentPriceQuote.deadline)) return;
    pendingRequestReference.current=true;setCurrentRequestPending(true);setCurrentPriceNotice('');
    const currentOriginalRequest=originalPurchaseReference.current??{requestId:crypto.randomUUID(),expectedVersion:currentPriceQuote.playerVersion,
      policyVersion:currentPriceQuote.policyVersion,priceP:currentPriceQuote.price,quotedExpiresAt:currentPriceQuote.quotedExpiresAt,...(currentPriceQuote.payment?{payment:currentPriceQuote.payment}:{})};
    originalPurchaseReference.current=currentOriginalRequest;
    try{
      const currentPurchaseResponse=await gameSessionClient.request(currentPermitPaths.purchases,currentOriginalRequest);
      validateTravelerPurchaseReceipt(currentPurchaseResponse.receipt,currentOriginalRequest,currentGuardDefinition,originalSessionReference.current.playerId!);
      if(currentPurchaseResponse.state?.me?.id!==originalSessionReference.current.playerId || currentPurchaseResponse.state?.generation!==originalSessionReference.current.generation) throw new Error("발급 응답의 플레이어·세션이 다릅니다.");
      if(!travelerSessionMatches())return;
      gameSessionClient.accept(currentPurchaseResponse.state);
      setCurrentPriceQuote(null);originalPurchaseReference.current=null;setCurrentPurchaseUncertain(false);
      setCurrentPriceNotice({key:'citizenship.permitPurchased'});
    }catch(currentPurchaseError){
      if(travelerSessionMatches()){
        const currentOutcomeUncertain=!(currentPurchaseError instanceof ApiError)||currentPurchaseError.status>=500;
        setCurrentPurchaseUncertain(currentOutcomeUncertain);
        if(!currentOutcomeUncertain){setCurrentPriceQuote(null);originalPurchaseReference.current=null;}
        setCurrentPriceNotice(permitNotice(currentPurchaseError));
      }
    }finally{pendingRequestReference.current=false;if(travelerSessionMatches())setCurrentRequestPending(false);}
  }
  useEffect(()=>{activePanelReference.current=true;return()=>{activePanelReference.current=false;};},[]);
  useEffect(()=>{
    if(!currentPriceQuote||!gameSessionClient.state)return;
    const currentRefreshTimer=window.setInterval(()=>setCurrentRemainingSeconds(Math.max(0,Math.ceil((currentPriceQuote.deadline-performance.now())/1000))),TRAVELER_PRICE_TICK_MS);
    return()=>window.clearInterval(currentRefreshTimer);
  },[currentPriceQuote,gameSessionClient.state?.me.id]);
  // 로그아웃 시 필드가 닫히기 전에 세션이 먼저 비워질 수 있다.
  const player = gameSessionClient.state?.me;
  if (!player) return null;
  const options = player.travelerPayment?.guardCenterId === currentGuardDefinition.id ? player.travelerPayment : undefined;
  const currentMaterialEntries:PermitMaterial[] = options?.materials ?? (player.bag?.items ?? [])
    .filter(item => !item.batchId && LEGACY_MATERIAL_KINDS.has(item.kind));
  const price = currentPriceQuote?.price ?? options?.priceP ?? PERMIT_PRICE_P;
  const budget = permitBudget(price,player.coins,currentMaterialEntries,currentBarterEnabled,currentCashSelection,currentMaterialSelection);
  const quoteBlocked = currentBarterEnabled && !budget.canPay;
  const confirmBlocked = !canConfirmPermit(budget.canPay,currentPriceQuote?.playerVersion,player.version,
    currentRemainingSeconds,currentPurchaseUncertain);
  return <section class="guild-trade-panel" aria-label={currentGuardDefinition.name}>
    <h3>{currentGuardDefinition.name}</h3>
    <p>{translateTravelerText('citizenship.permitBalance',{price,coins:player.coins})}</p>
    {budget.heldValue !== null && <p>{translateTravelerText('citizenship.heldValue',{value:budget.heldValue,total:player.coins+budget.heldValue})}</p>}
    <fieldset disabled={actionsAreDisabled||currentRequestPending||currentPurchaseUncertain}>
      <label class="traveler-barter-toggle"><input type="checkbox" checked={currentBarterEnabled} onChange={currentInputEvent=>{setCurrentBarterEnabled(currentInputEvent.currentTarget.checked);invalidateTravelerSelection();}}/>{translateTravelerText('citizenship.barterEnable')}</label>
      {currentBarterEnabled&&<>
        <label>{translateTravelerText('citizenship.barterCash')}<input type="number" min="0" step="1" max={player.coins} value={currentCashSelection} onInput={currentInputEvent=>{setCurrentCashSelection(currentInputEvent.currentTarget.value);invalidateTravelerSelection();}}/></label>
        {currentMaterialEntries.length===0&&<p>{translateTravelerText('citizenship.barterEmpty')}</p>}
        {currentMaterialEntries.map(currentMaterialEntry=><label key={currentMaterialEntry.id}>{currentMaterialEntry.nameTranslations[currentTravelerLocale]} ({currentMaterialEntry.quantity})
          {currentMaterialEntry.unitValueP !== undefined && <small>{translateTravelerText('citizenship.unitValue',{
            unit:currentMaterialEntry.unitValueP,value:currentMaterialEntry.unitValueP*currentMaterialEntry.quantity,
          })}</small>}
          <input type="number" min="0" max={currentMaterialEntry.quantity} step="1" value={currentMaterialSelection[currentMaterialEntry.id]??'0'} onInput={currentInputEvent=>{setCurrentMaterialSelection({...currentMaterialSelection,[currentMaterialEntry.id]:currentInputEvent.currentTarget.value});invalidateTravelerSelection();}}/>
        </label>)}
      </>}
    </fieldset>
    {!currentPurchaseUncertain && <div role="status">
      {budget.invalid || budget.missingMaterial ? <p>{translateTravelerText('citizenship.barterInvalid')}</p>
        : budget.cashExceeded ? <p>{translateTravelerText('citizenship.cashShort')}</p>
        : budget.selected !== null && <p>{translateTravelerText('citizenship.selectedValue',{amount:budget.selected})}</p>}
      {budget.shortage !== null && budget.shortage > 0 && <strong>{translateTravelerText('citizenship.permitShortage',{amount:budget.shortage})}</strong>}
    </div>}
    <button class="secondary compact" disabled={quoteBlocked||actionsAreDisabled||currentRequestPending||currentPurchaseUncertain} onClick={()=>void requestTravelerPrice()}>{translateTravelerText('citizenship.permitPrice')}</button>
    {currentPriceQuote?.payment&&<div>
      <p>{translateTravelerText('citizenship.barterCashValue',{cash:currentPriceQuote.payment.cashP})}</p>
      {Object.entries(currentPriceQuote.payment.materials).map(([currentMaterialIdentifier,currentMaterialQuantity])=><p key={currentMaterialIdentifier}>{translateTravelerText('citizenship.barterMaterialQuantity',{name:currentMaterialEntries.find(currentMaterialEntry=>currentMaterialEntry.id===currentMaterialIdentifier)?.nameTranslations[currentTravelerLocale]??currentMaterialIdentifier,quantity:currentMaterialQuantity})}</p>)}
      <p>{translateTravelerText('citizenship.barterNoChange')}</p>
    </div>}
    {currentPriceQuote&&<div>{currentRemainingSeconds>0?<p>{translateTravelerText('citizenship.permitQuote',{price:currentPriceQuote.price,seconds:currentRemainingSeconds})}</p>
      :<p role="status">{translateTravelerText('citizenship.permitExpired')}</p>}
      {(currentRemainingSeconds>0||currentPurchaseUncertain)&&<>{budget.canPay && !currentPurchaseUncertain && <small>{translateTravelerText(currentPriceQuote.payment?'citizenship.barterPurchaseHelp':'citizenship.permitPurchaseHelp',{price:currentPriceQuote.price})}</small>}
        <button class="compact" disabled={actionsAreDisabled||currentRequestPending||confirmBlocked} onClick={()=>void confirmTravelerPurchase()}>{translateTravelerText(currentPurchaseUncertain?'citizenship.permitRetry':'citizenship.permitPurchase')}</button></>}</div>}
    {currentPriceQuote&&!currentPurchaseUncertain&&gameSessionClient.state?.me.version!==currentPriceQuote.playerVersion&&<p role="status">{translateTravelerText('citizenship.barterStateChanged')}</p>}
    {currentPurchaseUncertain&&<p role="status">{translateTravelerText('citizenship.permitUncertain')}</p>}
    {currentRequestPending&&<p role="status">{translateTravelerText('guild.pending')}</p>}
    {currentPriceNotice&&<p role="status">{noticeText(currentPriceNotice,currentTravelerLocale,translateTravelerText)}</p>}
  </section>;
}

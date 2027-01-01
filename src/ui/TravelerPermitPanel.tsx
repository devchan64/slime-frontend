import {PLAYER_RECORD_PATHS} from '../client/player-record-paths.mjs';
import {parseMainEventJournal, type MainJournalPage} from '../client/mainEventJournal';
import {guildDeliveryNeed} from '../client/guildTrade';
import {PermitSeal} from './PermitSeal';
import {validateFacilityTradeResponse} from '../client/facility-trade-validation.mjs';
import {travelerPermitPaths} from '../client/facility-trade-paths.mjs';
import {captureFacilitySessionContext,matchesFacilitySessionContext} from '../client/facilitySessionContext';
import {useEffect,useRef,useState} from 'preact/hooks';
import type {Client} from '../client/api';
import {isCommandOutcomeUncertain} from '../client/response';
import {noticeText,type Notice} from '../client/notice';
import {canConfirmPermit,permitBudget,suggestPermitPayment,permitNotice,type PermitMaterial} from '../client/permitPayment';
import {PERMIT_PRICE_P,parseTravelerBarterQuote,type TravelerBarterPayment,parseTravelerPermitQuote,validateTravelerPurchaseReceipt,type GuardCenterRecord} from '../client/travelerIssuance';
import {useTranslation} from '../i18n';

const LEGACY_MATERIAL_KINDS = new Set(['material','refined_material']);
const TRAVELER_PRICE_TICK_MS=1000;
type TravelerPriceQuote={price:number;deadline:number;policyVersion:number;quotedExpiresAt:number;playerVersion:number;payment?:TravelerBarterPayment};
const PAYMENT_METHOD = {cash:'cash',materials:'materials'} as const;
const METHOD_GROUP = 'permit-payment';

function PermitQuantity({label,detail,value,limit,onChange}:{label:string;detail?:string;value:string;limit:number;onChange:(value:string)=>void}) {
  const {t} = useTranslation();
  const amount = Number(value);
  return <div class="permit-quantity">
    <span>{label}<small>{detail}</small></span>
    <div>
      <button type="button" class="secondary" aria-label={t('citizenship.decrease',{label})}
        disabled={amount<=0} onClick={()=>onChange(String(Math.min(limit,Math.ceil(amount)-1)))}>−</button>
      <input aria-label={label} type="number" inputMode="numeric" min="0" step="1" max={limit} value={value}
        onInput={event=>onChange(event.currentTarget.value)}/>
      <button type="button" class="secondary" aria-label={t('citizenship.increase',{label})}
        disabled={amount>=limit} onClick={()=>onChange(String(Math.max(0,Math.floor(amount)+1)))}>+</button>
    </div>
  </div>;
}

type PermitPanelProps = {
  cityName?:string;
  gameSessionClient:Client;
  currentGuardDefinition:GuardCenterRecord;
  actionsAreDisabled:boolean;
};
export type PermitReceipt = {
  expiresAt:number;
  cash:number;
  materials:{name:string;quantity:number}[];
};

export function TravelerPermitPanel({cityName,onCancel,onIssued,gameSessionClient,currentGuardDefinition,actionsAreDisabled}:
  PermitPanelProps & {onCancel?:()=>void;onIssued?:(receipt:PermitReceipt)=>void}){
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
  const summaryRef = useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if (currentPriceQuote) summaryRef.current?.focus();
  },[currentPriceQuote]);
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
      if (!travelerSessionMatches()) return;
      validateFacilityTradeResponse(currentPurchaseResponse, currentOriginalRequest, gameSessionClient.state,
        currentPurchaseReceipt => validateTravelerPurchaseReceipt(currentPurchaseReceipt, currentOriginalRequest,
          currentGuardDefinition, originalSessionReference.current.playerId!));
      // 가방 갱신으로 소진된 재료가 사라지기 전에 검증된 영수증의 표시 정보를 보존한다.
      const paid = currentPriceQuote.payment;
      const receipt:PermitReceipt = {
        expiresAt:currentPurchaseResponse.receipt.permit.expiresAt,
        cash:paid?.cashP ?? currentPriceQuote.price,
        materials:Object.entries(paid?.materials ?? {}).map(([id,quantity])=>({
          name:currentMaterialEntries.find(item=>item.id===id)?.nameTranslations[currentTravelerLocale] ?? id,
          quantity,
        })),
      };
      gameSessionClient.accept(currentPurchaseResponse.state);
      onIssued?.(receipt);
      setCurrentPriceQuote(null);originalPurchaseReference.current=null;setCurrentPurchaseUncertain(false);
      setCurrentPriceNotice({key:'citizenship.permitPurchased'});
    }catch(currentPurchaseError){
      if(travelerSessionMatches()){
        const currentOutcomeUncertain=isCommandOutcomeUncertain(currentPurchaseError);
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
  const [deliveryCheck,setDeliveryCheck] = useState<{version:number;journal:MainJournalPage|null}|null>(null);
  // 수량 입력마다 요청하지 않고, 같은 캐릭터 버전의 의뢰 기록만 납부 미리보기에 사용한다.
  useEffect(()=>{
    setDeliveryCheck(null);
    if (!player || !currentBarterEnabled || currentPurchaseUncertain || !travelerSessionMatches()) return;
    let active = true;
    const version = player.version;
    function record(journal:MainJournalPage|null) {
      if (active && travelerSessionMatches() && gameSessionClient.state?.me.version === version) {
        setDeliveryCheck({version,journal});
      }
    }
    gameSessionClient.request(PLAYER_RECORD_PATHS.journal).then(parseMainEventJournal).then(record).catch(()=>record(null));
    return ()=>{active=false;};
  },[gameSessionClient,player?.id,player?.version,currentBarterEnabled,currentPurchaseUncertain]);
  if (!player) return null;
  const options = player.travelerPayment?.guardCenterId === currentGuardDefinition.id ? player.travelerPayment : undefined;
  const currentMaterialEntries:PermitMaterial[] = options?.materials ?? (player.bag?.items ?? [])
    .filter(item => !item.batchId && LEGACY_MATERIAL_KINDS.has(item.kind));
  const price = currentPriceQuote?.price ?? options?.priceP ?? PERMIT_PRICE_P;
  const budget = permitBudget(price,player.coins,currentMaterialEntries,currentBarterEnabled,currentCashSelection,currentMaterialSelection);
  const quoteBlocked = !budget.canPay;
  const confirmBlocked = !canConfirmPermit(budget.canPay,currentPriceQuote?.playerVersion,player.version,
    currentRemainingSeconds,currentPurchaseUncertain);
  const t = translateTravelerText;
  const suggestion = suggestPermitPayment(price,player.coins,currentMaterialEntries);
  const locked = actionsAreDisabled || currentRequestPending || currentPurchaseUncertain;
  const stale = currentPriceQuote && player.version !== currentPriceQuote.playerVersion;
  const needsQuote = !currentPriceQuote || stale || currentRemainingSeconds<=0;
  const payment = currentPriceQuote?.payment ?? budget.payment;
  const cashDue = payment?.cashP ?? Math.min(price,player.coins);
  const excess = budget.selected === null ? 0 : budget.selected-price;

  const playerVersion = player.version;
  function materialSummary(id:string, quantity:number) {
    const item = currentMaterialEntries.find(entry=>entry.id===id);
    const label = t('citizenship.barterMaterialQuantity',{name:item?.nameTranslations[currentTravelerLocale]??id,quantity});
    if (!item || stale || currentPurchaseUncertain) return <p key={id}>{label}</p>;
    const remaining = item.quantity - quantity;
    const check = deliveryCheck?.version === playerVersion ? deliveryCheck : null;
    const required = check?.journal
      ? guildDeliveryNeed(check.journal,{expectedVersion:check.version,materialId:id},item.quantity) : null;
    return <p key={id}>{label}
      <small>{t('citizenship.materialAfter',{remaining})}</small>
      {!check ? <small>{t('guild.checkingDelivery')}</small>
        : required === null ? <small>{t('citizenship.deliveryUnknown')}</small>
        : required > 0 && <strong class={remaining < required ? 'permit-warning' : undefined}>
          {remaining < required ? t('citizenship.deliveryShort',{required,missing:required-remaining})
            : t('citizenship.deliveryEnough',{required})}
        </strong>}
    </p>;
  }

  function selectMethod(mixed:boolean) {
    setCurrentBarterEnabled(mixed);
    invalidateTravelerSelection();
  }
  function fillShortage() {
    if (!suggestion) return;
    selectMethod(true);
    setCurrentCashSelection(String(suggestion.cash));
    setCurrentMaterialSelection(suggestion.materials);
  }

  return <section class="permit-panel" aria-busy={currentRequestPending || currentPurchaseUncertain} aria-label={currentGuardDefinition.name}>
    <div class="permit-heading">
      <PermitSeal/>
      <div><small>{currentGuardDefinition.name}</small>
        <h3>{t('citizenship.permitHeading',{city:cityName || currentGuardDefinition.cityId})}</h3>
      </div>
      <strong>{t('citizenship.permitFee',{price})}</strong>
    </div>
    <p class="permit-terms">{t('citizenship.permitTerms')}</p>
    <fieldset disabled={locked}>
      <legend>{t('citizenship.paymentMethod')}</legend>
      <div class="permit-methods">
        <label><input type="radio" name={METHOD_GROUP} value={PAYMENT_METHOD.cash}
          checked={!currentBarterEnabled} onChange={()=>selectMethod(false)}/><span>{t('citizenship.cashOnly')}
            <small>{t('citizenship.permitCashHeld',{coins:player.coins})}</small></span></label>
        <label><input type="radio" name={METHOD_GROUP} value={PAYMENT_METHOD.materials}
          checked={currentBarterEnabled} onChange={()=>selectMethod(true)}/><span>{t('citizenship.barterEnable')}
            {budget.heldValue !== null && <small>{t('citizenship.permitMaterialsHeld',{value:budget.heldValue})}</small>}</span></label>
      </div>
      {currentBarterEnabled && <>
        {budget.heldValue !== null && <small>{t('citizenship.heldValue',{value:budget.heldValue,total:player.coins+budget.heldValue})}</small>}
        <PermitQuantity label={t('citizenship.barterCash')} value={currentCashSelection} limit={player.coins}
          onChange={value=>{setCurrentCashSelection(value);invalidateTravelerSelection();}}/>
        {currentMaterialEntries.length===0 && <p>{t('citizenship.barterEmpty')}</p>}
        {currentMaterialEntries.map(entry=><PermitQuantity key={entry.id}
          label={entry.nameTranslations[currentTravelerLocale] + ' (' + entry.quantity + ')'}
          detail={entry.unitValueP===undefined ? undefined : t('citizenship.unitValue',{unit:entry.unitValueP,value:entry.unitValueP*entry.quantity})}
          limit={entry.quantity} value={currentMaterialSelection[entry.id]??'0'}
          onChange={value=>{setCurrentMaterialSelection({...currentMaterialSelection,[entry.id]:value});invalidateTravelerSelection();}}/>)}
      </>}
      {suggestion && needsQuote && !currentPurchaseUncertain && <>
        {!currentBarterEnabled && <p>{t('citizenship.cashGap',{amount:price-player.coins})}</p>}
        <button class="secondary" onClick={fillShortage}>{t('citizenship.fillGap')}</button>
      </>}
    </fieldset>
    <div class="permit-summary" ref={summaryRef} tabIndex={-1} role="status">
      <strong>{t('citizenship.paymentSummary')}</strong>
      {budget.invalid ? <p>{t('citizenship.barterInvalid')}</p>
        : budget.cashExceeded ? <p>{t('citizenship.cashShort')}</p>
        : budget.missingMaterial ? <p>{t('citizenship.chooseMaterial')}</p>
        : <>
          <p>{t('citizenship.barterCashValue',{cash:cashDue})}</p>
          {Object.entries(payment?.materials ?? {}).map(([id,quantity])=>materialSummary(id,quantity))}
          {budget.selected!==null && <strong>{t('citizenship.selectedValue',{amount:budget.selected,price})}</strong>}
          {budget.canPay && !stale && !currentPurchaseUncertain &&
            <small>{t('citizenship.permitCashAfter',{coins:player.coins-cashDue})}</small>}
          {budget.shortage && (currentBarterEnabled || !suggestion) ?
            <p>{t('citizenship.permitShortage',{amount:budget.shortage})}</p> : null}
        </>}
    </div>
    {currentPriceQuote && !stale && (currentRemainingSeconds>0 ?
      <p>{t('citizenship.permitQuote',{price,seconds:currentRemainingSeconds})}</p>
      : <p role="status">{t('citizenship.permitExpired')}</p>)}
    {stale && !currentPurchaseUncertain && <p role="status">{t('citizenship.barterStateChanged')}</p>}
    {currentPurchaseUncertain && <p role="status">{t('citizenship.permitUncertain')}</p>}
    {currentRequestPending && <p role="status">{t('guild.pending')}</p>}
    {currentPriceNotice && <p role="status">{noticeText(currentPriceNotice,currentTravelerLocale,t)}</p>}
    {excess>0 && budget.canPay && <strong class="permit-warning" role="status">{t('citizenship.overpayment',{amount:excess})}</strong>}
    {payment && budget.selected===null && budget.canPay && <p>{t('citizenship.barterNoChange')}</p>}
    <div class="permit-actions">
      {!currentPurchaseUncertain && <button class="secondary" disabled={currentRequestPending} onClick={onCancel}>{t('citizenship.cancelPermit')}</button>}
      {needsQuote && !currentPurchaseUncertain &&
        <button disabled={quoteBlocked||locked} onClick={()=>void requestTravelerPrice()}>{t('citizenship.permitPrice')}</button>}
      {currentPriceQuote && (!needsQuote||currentPurchaseUncertain) &&
        <button disabled={actionsAreDisabled||currentRequestPending||confirmBlocked} onClick={()=>void confirmTravelerPurchase()}>
          {t(currentPurchaseUncertain?'citizenship.permitRetry':'citizenship.permitPurchase')}
        </button>}
    </div>
  </section>;
}

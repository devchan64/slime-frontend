import {hasLocalCitizenship} from '../client/citizenship-summary-validation.mjs';
import {validateFacilityTradeResponse} from '../client/facility-trade-validation.mjs';
import {guildFacilityPaths} from '../client/facility-trade-paths.mjs';
import {captureFacilitySessionContext,matchesFacilitySessionContext} from '../client/facilitySessionContext';
import {useEffect,useRef,useState} from 'preact/hooks';
import type {Client} from '../client/api';
import {isCommandOutcomeUncertain} from '../client/response';
import {noticeText,type Notice} from '../client/notice';
import {guildBalancePreview,canUseCitizenshipQuote,parseCitizenshipPriceQuote,validateCitizenshipPurchaseReceipt} from '../client/guildTrade';
import {useTranslation} from '../i18n';

const CITIZENSHIP_QUOTE_CHANGED = 'guild.citizenshipQuoteChanged';
const CITIZENSHIP_QUOTE_EXPIRED = 'guild.citizenshipExpired';
const CITIZENSHIP_PRICE_TICK_MS=1000;
type CitizenshipPriceQuote={price:number;deadline:number;policyVersion:number;quotedExpiresAt:number;playerVersion:number};
export function CitizenshipPricePanel({gameSessionClient,currentFacilityIdentifier,actionsAreDisabled,embeddedPanelEnabled=false}:{gameSessionClient:Client;currentFacilityIdentifier:string;actionsAreDisabled:boolean;embeddedPanelEnabled?:boolean}){
  const {t:translateCitizenshipText,locale:currentCitizenshipLocale}=useTranslation();
  const [currentPriceQuote,setCurrentPriceQuote]=useState<CitizenshipPriceQuote|null>(null);
  const [,setQuoteClock]=useState(0);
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
    if (actionsAreDisabled || pendingRequestReference.current || originalPurchaseReference.current || !citizenshipSessionMatches()) return;
    const quotedPlayerVersion = gameSessionClient.state!.me.version;
    pendingRequestReference.current=true;setCurrentRequestPending(true);setCurrentPriceNotice('');setCurrentPriceQuote(null);
    const currentRequestStarted=performance.now();
    try{
      const currentReceivedQuote=parseCitizenshipPriceQuote(await gameSessionClient.request(currentGuildPaths.citizenshipQuote),originalSessionReference.current.map!);
      if(citizenshipSessionMatches()){
        if (gameSessionClient.state?.me.version !== quotedPlayerVersion) {
          setCurrentPriceNotice({key:CITIZENSHIP_QUOTE_CHANGED});
          return;
        }
        // 브라우저 시계 대신 단조 시각을 쓰고 왕복 지연을 포함해 보수적으로 만료시킨다.
        const currentQuoteDeadline=currentRequestStarted+(currentReceivedQuote.expiresAt-currentReceivedQuote.serverTime)*1000;
        setCurrentPriceQuote({price:currentReceivedQuote.priceP,deadline:currentQuoteDeadline,policyVersion:currentReceivedQuote.policyVersion,
          quotedExpiresAt:currentReceivedQuote.expiresAt,playerVersion:quotedPlayerVersion});
        originalPurchaseReference.current=null;setCurrentPurchaseUncertain(false);
      }
    }catch(currentRequestError){if(citizenshipSessionMatches())setCurrentPriceNotice(currentRequestError as Error);}
    finally{pendingRequestReference.current=false;if(citizenshipSessionMatches())setCurrentRequestPending(false);}
  }
  // 응답이 유실된 거래는 잔액이 이미 차감됐어도 최초 요청으로 확인할 수 있어야 한다.
  function missingCoins() {
    if (!currentPriceQuote || originalPurchaseReference.current) return 0;
    return Math.max(0, currentPriceQuote.price - (gameSessionClient.state?.me.coins ?? 0));
  }
  async function confirmCitizenshipPurchase(){
    if (actionsAreDisabled || pendingRequestReference.current || !citizenshipSessionMatches() || !currentPriceQuote) return;
    // 결과가 불분명한 발급은 만료 뒤에도 최초 본문으로만 재확인할 수 있다.
    const now = performance.now();
    if (!originalPurchaseReference.current && !canUseCitizenshipQuote(currentPriceQuote, gameSessionClient.state?.me.version, now)) {
      setCurrentPriceQuote(null);
      setCurrentPriceNotice({key:now >= currentPriceQuote.deadline ? CITIZENSHIP_QUOTE_EXPIRED : CITIZENSHIP_QUOTE_CHANGED});
      return;
    }
    if (missingCoins() > 0) return;
    pendingRequestReference.current=true;setCurrentRequestPending(true);setCurrentPriceNotice('');
    const currentOriginalRequest=originalPurchaseReference.current??{requestId:crypto.randomUUID(),expectedVersion:currentPriceQuote.playerVersion,
      policyVersion:currentPriceQuote.policyVersion,priceP:currentPriceQuote.price,quotedExpiresAt:currentPriceQuote.quotedExpiresAt};
    originalPurchaseReference.current=currentOriginalRequest;
    try{
      const currentPurchaseResponse=await gameSessionClient.request(currentGuildPaths.citizenshipPurchases,currentOriginalRequest);
      if (!citizenshipSessionMatches()) return;
      validateFacilityTradeResponse(currentPurchaseResponse, currentOriginalRequest, gameSessionClient.state,
        currentPurchaseReceipt => validateCitizenshipPurchaseReceipt(currentPurchaseReceipt, currentOriginalRequest,
          currentFacilityIdentifier, originalSessionReference.current.map!, originalSessionReference.current.playerId!), {citizenshipReplay:true});
      gameSessionClient.accept(currentPurchaseResponse.state);
      setCurrentPriceQuote(null);originalPurchaseReference.current=null;setCurrentPurchaseUncertain(false);
      setCurrentPriceNotice({key:'guild.citizenshipPurchased'});
    }catch(currentPurchaseError){
      if(citizenshipSessionMatches()){
        const currentOutcomeUncertain=isCommandOutcomeUncertain(currentPurchaseError);
        setCurrentPurchaseUncertain(currentOutcomeUncertain);
        if(!currentOutcomeUncertain){setCurrentPriceQuote(null);originalPurchaseReference.current=null;}
        setCurrentPriceNotice(currentPurchaseError as Error);
      }
    }finally{pendingRequestReference.current=false;if(citizenshipSessionMatches())setCurrentRequestPending(false);}
  }
  useEffect(()=>{activePanelReference.current=true;return()=>{activePanelReference.current=false;};},[]);
  const state = gameSessionClient.state;
  // 발급 응답이 유실된 경우에는 기존 요청 ID로 결과를 먼저 확인한다.
  const alreadyIssued = !currentPurchaseUncertain && !currentRequestPending && state &&
    hasLocalCitizenship(state.me.citizenshipSummary, state.map.id, state.serverTime);
  const initialEmbeddedRequest=useRef(false);
  useEffect(()=>{
    if(alreadyIssued||!embeddedPanelEnabled||actionsAreDisabled||initialEmbeddedRequest.current)return;
    initialEmbeddedRequest.current=true;void requestCitizenshipPrice();
  },[embeddedPanelEnabled,actionsAreDisabled,alreadyIssued]);
  useEffect(()=>{
    if (!currentPriceQuote || currentPurchaseUncertain || alreadyIssued) return;
    const timer = window.setInterval(() => {
      const now = performance.now();
      if (now >= currentPriceQuote.deadline) window.clearInterval(timer);
      setQuoteClock(now);
    }, CITIZENSHIP_PRICE_TICK_MS);
    return () => window.clearInterval(timer);
  }, [currentPriceQuote, currentPurchaseUncertain, alreadyIssued]);
  // 탭 복귀 시 타이머보다 먼저 그려져도 발급 버튼과 만료 판정이 일치해야 한다.
  const currentRemainingSeconds = currentPriceQuote
    ? Math.max(0, Math.ceil((currentPriceQuote.deadline - performance.now()) / 1000)) : 0;
  if (alreadyIssued) return <p role="status">{translateCitizenshipText('guild.citizenshipActive')}</p>;
  const balance = currentPriceQuote && !currentPurchaseUncertain && !currentRequestPending &&
      currentRemainingSeconds > 0 && citizenshipSessionMatches()
    ? guildBalancePreview(gameSessionClient.state?.me, currentPriceQuote.playerVersion, -currentPriceQuote.price) : null;
  const invalidQuote = currentPriceQuote && !currentPurchaseUncertain && !currentRequestPending
    ? currentRemainingSeconds <= 0 ? CITIZENSHIP_QUOTE_EXPIRED
      : currentPriceQuote.playerVersion !== state?.me.version ? CITIZENSHIP_QUOTE_CHANGED : null
    : null;
  const shortage = missingCoins();
  return <section class="guild-trade-panel">
    <header class="citizenship-quote">
      {invalidQuote && <p role="status">{translateCitizenshipText(invalidQuote)}</p>}
      {currentPriceQuote && !invalidQuote && !currentRequestPending && (currentPurchaseUncertain
        ? <p>{translateCitizenshipText('guild.citizenshipRequestedPrice',{price:currentPriceQuote.price})}</p>
        : <strong>{translateCitizenshipText('guild.citizenshipQuote',{price:currentPriceQuote.price,seconds:currentRemainingSeconds})}</strong>)}
      <button type="button" class="secondary compact" disabled={actionsAreDisabled||currentRequestPending||currentPurchaseUncertain}
        onClick={()=>void requestCitizenshipPrice()}>{translateCitizenshipText('guild.citizenshipPrice')}</button>
    </header>
    {currentPriceQuote && !invalidQuote && !currentRequestPending && <div>
        {!currentPurchaseUncertain && (balance ? <strong>{balance.after < 0
          ? translateCitizenshipText('guild.citizenshipCash', {before:balance.before})
          : translateCitizenshipText('guild.citizenshipBalance', balance)}</strong>
          : <small>{translateCitizenshipText('guild.citizenshipPurchaseHelp',{price:currentPriceQuote.price})}</small>)}
        {shortage > 0 && <p role="status">{translateCitizenshipText('guild.citizenshipShortage',{missing:shortage})}</p>}
        <button class="compact" disabled={actionsAreDisabled||currentRequestPending||shortage>0} onClick={()=>void confirmCitizenshipPurchase()}>{translateCitizenshipText(currentPurchaseUncertain?'guild.citizenshipRetry':'guild.citizenshipPurchase')}</button></div>}
    {currentPurchaseUncertain&&<p role="status">{translateCitizenshipText('guild.citizenshipUncertain')}</p>}
    {currentRequestPending&&<p role="status">{translateCitizenshipText('guild.pending')}</p>}
    {currentPriceNotice&&<p role="status">{noticeText(currentPriceNotice,currentCitizenshipLocale,translateCitizenshipText)}</p>}
  </section>;
}

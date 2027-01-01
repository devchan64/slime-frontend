import {materialUseMessage} from '../client/materialUseGuide';
import {PLAYER_RECORD_PATHS} from '../client/player-record-paths.mjs';
import {parseMainEventJournal} from '../client/mainEventJournal';
import {preservationLabel, RAW_SOURCE_LABEL, type RawBatch} from '../client/rawBatches';
import {GAME_STATE_PATH} from '../client/travelContract';
import {validateFacilityTradeResponse} from '../client/facility-trade-validation.mjs';
import {guildFacilityPaths, guildSaleResultPath} from '../client/facility-trade-paths.mjs';
import {captureFacilitySessionContext,matchesFacilitySessionContext} from '../client/facilitySessionContext';
import {useEffect,useRef,useState} from 'preact/hooks';
import type {Client} from '../client/api';
import {ApiError, isCommandOutcomeUncertain} from '../client/response';
import {LocalizedError,noticeText,type Notice} from '../client/notice';
import {planGuildSale,guildDeliveryNeed,guildBalancePreview,guildStockValue,countGuildRawMaterials,parseGuildMaterialCatalog,parseGuildMaterialQuote,validateGuildSaleReceipt,type GuildMaterialCatalog,type GuildMaterialQuote} from '../client/guildTrade';
import {useTranslation} from '../i18n';
import './guildTrade.css';

const DELIVERY_CHECK = { pending: 'guild.checkingDelivery', failed: 'guild.checkDelivery' } as const;
type DeliveryCheck = number | typeof DELIVERY_CHECK[keyof typeof DELIVERY_CHECK];
const MISSING_GUILD_SALE = 'GUILD_SALE_NOT_FOUND';
const GUILD_TRADE_NOTICE = {
  sold:'guild.sold',
  changed:'guild.inventoryChanged',
  reload:'guild.saleRefreshFailed',
};
type GuildSaleRequest = {
  rawBatch?: Pick<RawBatch, 'batchId'|'version'|'source'>;
  requestId:string; expectedVersion:number; materialId:string; quantity:number; policyVersion:number; unitPriceP:number;
};
type ConfirmedSaleRefresh = {minimumVersion:number; needsSnapshot:boolean};

export function GuildTradePanel({gameSessionClient,currentFacilityIdentifier,actionsAreDisabled,embeddedPanelEnabled=false}:{gameSessionClient:Client;currentFacilityIdentifier:string;actionsAreDisabled:boolean;embeddedPanelEnabled?:boolean}){
  const {t:translateGuildText,locale:currentGuildLocale}=useTranslation();
  const [guildPanelOpened,setGuildPanelOpened]=useState(embeddedPanelEnabled);
  const [currentMaterialCatalog,setCurrentMaterialCatalog]=useState<GuildMaterialCatalog|null>(null);
  const [currentMaterialIdentifier,setCurrentMaterialIdentifier]=useState('');
  const [batchId,setBatchId]=useState('');
  const [targetCoinBalance,setTargetCoinBalance]=useState('');
  const [currentSaleQuantity,setCurrentSaleQuantity]=useState(1);
  const [deliveryNeed,setDeliveryNeed]=useState<DeliveryCheck|null>(null);
  const [currentSaleQuote,setCurrentSaleQuote]=useState<GuildMaterialQuote|null>(null);
  const [currentGuildNotice,setCurrentGuildNotice]=useState<Notice>('');
  const [guildRequestPending,setGuildRequestPending]=useState(false);
  const [guildSaleUncertain,setGuildSaleUncertain]=useState(false);
  const activeGuildReference=useRef(false);
  const pendingGuildReference=useRef(false);
  const quoteButton = useRef<HTMLButtonElement>(null);
  const originalSaleReference = useRef<GuildSaleRequest|null>(null);
  const confirmedSaleRefresh = useRef<ConfirmedSaleRefresh|null>(null);
  const originalSessionReference=useRef(captureFacilitySessionContext(gameSessionClient));
  const currentGuildPaths = guildFacilityPaths(currentFacilityIdentifier);
  function guildSessionMatches(){return activeGuildReference.current&&matchesFacilitySessionContext(gameSessionClient,originalSessionReference.current);}
  async function runGuildRequest(currentRequestAction:()=>Promise<void>){
    if(actionsAreDisabled||pendingGuildReference.current||!guildSessionMatches())return;
    pendingGuildReference.current=true;setGuildRequestPending(true);setCurrentGuildNotice('');
    try{await currentRequestAction();}catch(currentRequestError){if(guildSessionMatches())setCurrentGuildNotice(currentRequestError as Error);}
    finally{pendingGuildReference.current=false;if(guildSessionMatches())setGuildRequestPending(false);}
  }
  function changeSaleQuantity(quantity: number) {
    setCurrentSaleQuantity(quantity);
    clearSaleQuote();
  }

  function clearSaleQuote() {
    originalSaleReference.current = null;
    setCurrentSaleQuote(null);
    setDeliveryNeed(null);
  }

  // 복구 영수증에는 상태가 없다. 확정 뒤에는 상태와 재료 목록 중 실패한 조회만 다시 시도한다.
  async function loadGuildMaterials(keepSaleInput = false) {
    if (guildSaleUncertain && originalSaleReference.current) return;
    const pendingSaleRefresh = confirmedSaleRefresh.current;
    try {
      if (pendingSaleRefresh?.needsSnapshot) {
        const recoveredPlayerState = await gameSessionClient.request(GAME_STATE_PATH);
        if (!guildSessionMatches()) return;
        if (recoveredPlayerState?.me?.id !== originalSessionReference.current.playerId
            || recoveredPlayerState.generation !== originalSessionReference.current.generation
            || !Number.isSafeInteger(recoveredPlayerState.me.version)
            || recoveredPlayerState.me.version < pendingSaleRefresh.minimumVersion
            || recoveredPlayerState.me.version < gameSessionClient.state!.me.version) {
          throw new LocalizedError(GUILD_TRADE_NOTICE.reload);
        }
        gameSessionClient.accept(recoveredPlayerState);
        pendingSaleRefresh.needsSnapshot = false;
        if (!guildSessionMatches()) return;
      }
      let receivedMaterialCatalog = parseGuildMaterialCatalog(await gameSessionClient.request(currentGuildPaths.materials));
      if (!guildSessionMatches()) return;
      // 길드 보고 직후에는 목록과 플레이어 중 뒤처진 쪽만 한 번 갱신한다.
      const currentPlayerSnapshot = gameSessionClient.state!;
      if (!pendingSaleRefresh && receivedMaterialCatalog.playerVersion > currentPlayerSnapshot.me.version) {
        await gameSessionClient.refreshFieldPoints(currentPlayerSnapshot);
        if (!guildSessionMatches()) return;
        if (receivedMaterialCatalog.playerVersion > gameSessionClient.state!.me.version)
          throw new LocalizedError(GUILD_TRADE_NOTICE.changed);
      }
      if (!pendingSaleRefresh && receivedMaterialCatalog.playerVersion < gameSessionClient.state!.me.version)
        receivedMaterialCatalog = parseGuildMaterialCatalog(await gameSessionClient.request(currentGuildPaths.materials));
      if (!guildSessionMatches()) return;
      const minimumPlayerVersion = Math.max(gameSessionClient.state!.me.version, pendingSaleRefresh?.minimumVersion ?? 0);
      if (receivedMaterialCatalog.playerVersion < minimumPlayerVersion) throw new LocalizedError(GUILD_TRADE_NOTICE.changed);
      // 수동 갱신에서 같은 일반 재료만 유지한다. 묶음·보호 상태와 판매 후 잔량은 다시 선택한다.
      const refreshedSaleItem = receivedMaterialCatalog.items.find(item => item.materialId === currentMaterialIdentifier);
      const canKeepSaleInput = keepSaleInput && !pendingSaleRefresh && !batchId &&
        currentSelectedMaterial && !currentSelectedMaterial.rawBatches && refreshedSaleItem && !refreshedSaleItem.rawBatches &&
        refreshedSaleItem.quantity === currentSelectedMaterial.quantity &&
        refreshedSaleItem.unitPriceP === currentSelectedMaterial.unitPriceP &&
        validSaleQuantity && currentSaleQuantity <= receivedMaterialCatalog.maximumQuantity;
      setCurrentMaterialCatalog(receivedMaterialCatalog);
      if (!canKeepSaleInput) {
        setCurrentMaterialIdentifier('');
        setBatchId('');
        setCurrentSaleQuantity(1);
      }
      clearSaleQuote();
      if (pendingSaleRefresh) setCurrentGuildNotice({key:GUILD_TRADE_NOTICE.sold});
      confirmedSaleRefresh.current = null;
    } catch (catalogReadError) {
      if (pendingSaleRefresh) throw new LocalizedError(GUILD_TRADE_NOTICE.reload);
      throw catalogReadError;
    }
  }

  // 의뢰 조회는 매각을 지연시키지 않는다. 같은 견적과 가용 수량이 확인된 경우에만 합산한다.
  async function checkDeliveryNeed(sale: GuildSaleRequest, available: number) {
    setDeliveryNeed(DELIVERY_CHECK.pending);
    let result: DeliveryCheck = DELIVERY_CHECK.failed;
    try {
      const journal = parseMainEventJournal(await gameSessionClient.request(PLAYER_RECORD_PATHS.journal));
      result = guildDeliveryNeed(journal, sale, available) ?? DELIVERY_CHECK.failed;
    } catch {
      // 확인 실패는 판매 결과와 독립적으로 표시한다.
    } finally {
      if (guildSessionMatches() && originalSaleReference.current === sale &&
          gameSessionClient.state?.me.version === sale.expectedVersion) {
        setDeliveryNeed(result);
      }
    }
  }

  function requestGuildQuote() {
    return runGuildRequest(async () => {
      if (!currentMaterialCatalog || guildSaleUncertain || confirmedSaleRefresh.current) return;
      if (batchId && !batch) throw new LocalizedError(GUILD_TRADE_NOTICE.changed);
      clearSaleQuote();
      const selectedQuotePath = currentGuildPaths.materialQuote(currentMaterialIdentifier, currentSaleQuantity);
      const receivedSaleQuote = parseGuildMaterialQuote(
        await gameSessionClient.request(selectedQuotePath), currentMaterialIdentifier, currentSaleQuantity,
      );
      if (!guildSessionMatches()) return;
      if (receivedSaleQuote.playerVersion < gameSessionClient.state!.me.version ||
          receivedSaleQuote.playerVersion < currentMaterialCatalog.playerVersion) {
        throw new LocalizedError(GUILD_TRADE_NOTICE.changed);
      }
      // 견적이 더 최신이면 일반 재료의 판매 조건만 한 번 재확인한다. 묶음은 직접 다시 선택한다.
      if (receivedSaleQuote.playerVersion > currentMaterialCatalog.playerVersion) {
        if (batchId || !currentSelectedMaterial || currentSelectedMaterial.rawBatches) {
          throw new LocalizedError(GUILD_TRADE_NOTICE.changed);
        }
        const latest = parseGuildMaterialCatalog(await gameSessionClient.request(currentGuildPaths.materials));
        if (!guildSessionMatches()) return;
        const item = latest.items.find(entry => entry.materialId === currentMaterialIdentifier);
        if (latest.playerVersion !== receivedSaleQuote.playerVersion ||
            latest.playerVersion !== gameSessionClient.state!.me.version ||
            latest.policyVersion !== currentMaterialCatalog.policyVersion ||
            latest.policyVersion !== receivedSaleQuote.policyVersion ||
            latest.maximumQuantity !== currentMaterialCatalog.maximumQuantity ||
            latest.maximumQuantity !== receivedSaleQuote.maximumQuantity ||
            !item || item.rawBatches || item.quantity !== currentSelectedMaterial.quantity ||
            item.unitPriceP !== currentSelectedMaterial.unitPriceP || item.unitPriceP !== receivedSaleQuote.unitPriceP) {
          throw new LocalizedError(GUILD_TRADE_NOTICE.changed);
        }
        setCurrentMaterialCatalog(latest);
      }
      setCurrentSaleQuote(receivedSaleQuote);
      originalSaleReference.current = {
        ...(batch ? {rawBatch:{batchId:batch.batchId,version:batch.version,source:batch.source}} : {}),
        requestId:crypto.randomUUID(), expectedVersion:receivedSaleQuote.playerVersion,
        materialId:receivedSaleQuote.materialId, quantity:receivedSaleQuote.quantity,
        policyVersion:receivedSaleQuote.policyVersion, unitPriceP:receivedSaleQuote.unitPriceP,
      };
      if (currentSelectedMaterial) {
        void checkDeliveryNeed(originalSaleReference.current, currentSelectedMaterial.quantity);
      }
    });
  }

  async function recoverGuildSale(originalSaleRequest: GuildSaleRequest) {
    try {
      const storedSaleReceipt = await gameSessionClient.request(guildSaleResultPath(originalSaleRequest.requestId));
      validateGuildSaleReceipt(storedSaleReceipt, originalSaleRequest, currentFacilityIdentifier);
      return true;
    } catch (receiptLookupError) {
      if (receiptLookupError instanceof ApiError && receiptLookupError.status === 404
          && receiptLookupError.code === MISSING_GUILD_SALE) return false;
      throw receiptLookupError;
    }
  }

  async function submitGuildSale(originalSaleRequest: GuildSaleRequest) {
    try {
      const receivedSaleResult = await gameSessionClient.request(currentGuildPaths.materialSales, originalSaleRequest);
      if (!guildSessionMatches()) return;
      validateFacilityTradeResponse(receivedSaleResult, originalSaleRequest, gameSessionClient.state,
        currentSaleReceipt => validateGuildSaleReceipt(currentSaleReceipt, originalSaleRequest, currentFacilityIdentifier));
      return receivedSaleResult.state;
    } catch (saleRequestError) {
      if (guildSessionMatches()) {
        const saleOutcomeUncertain = isCommandOutcomeUncertain(saleRequestError);
        setGuildSaleUncertain(saleOutcomeUncertain);
        if (!saleOutcomeUncertain) clearSaleQuote();
      }
      throw saleRequestError;
    }
  }

  function confirmGuildSale() {
    return runGuildRequest(async () => {
      const originalSaleRequest = originalSaleReference.current;
      if (!originalSaleRequest) return;
      const recoveredSaleReceipt = guildSaleUncertain && await recoverGuildSale(originalSaleRequest);
      if (!guildSessionMatches()) return;
      if (!recoveredSaleReceipt && originalSaleRequest.expectedVersion < gameSessionClient.state!.me.version) {
        clearSaleQuote();
        setGuildSaleUncertain(false);
        throw new LocalizedError(GUILD_TRADE_NOTICE.changed);
      }
      const confirmedPlayerState = recoveredSaleReceipt ? null : await submitGuildSale(originalSaleRequest);
      if (!guildSessionMatches() || (!recoveredSaleReceipt && !confirmedPlayerState)) return;
      clearSaleQuote();
      setGuildSaleUncertain(false);
      setCurrentMaterialCatalog(null);
      confirmedSaleRefresh.current = {minimumVersion:originalSaleRequest.expectedVersion + 1, needsSnapshot:true};
      if (confirmedPlayerState) {
        try {
          gameSessionClient.accept(confirmedPlayerState);
          confirmedSaleRefresh.current.needsSnapshot = false;
        } catch {
          throw new LocalizedError(GUILD_TRADE_NOTICE.reload);
        }
      }
      if (guildSessionMatches()) await loadGuildMaterials();
    });
  }
  useEffect(()=>{activeGuildReference.current=true;return()=>{activeGuildReference.current=false;};},[]);
  const initialEmbeddedRequest=useRef(false);
  useEffect(()=>{
    if(!embeddedPanelEnabled||actionsAreDisabled||initialEmbeddedRequest.current)return;
    initialEmbeddedRequest.current=true;void runGuildRequest(loadGuildMaterials);
  },[embeddedPanelEnabled,actionsAreDisabled]);
  const currentSelectedMaterial=currentMaterialCatalog?.items.find(currentMaterialEntry=>currentMaterialEntry.materialId===currentMaterialIdentifier);
  const remaining = currentSaleQuote && currentSelectedMaterial
    ? currentSelectedMaterial.quantity - currentSaleQuote.quantity : null;
  const showDeliveryCheck = currentSaleQuote && !guildSaleUncertain && !guildRequestPending &&
    guildSessionMatches() &&
    currentSaleQuote.playerVersion === gameSessionClient.state?.me.version;
  const batches=currentSelectedMaterial?.rawBatches;
  const batch=batches?.find(row=>row.batchId===batchId);
  const saleLimit=batchId ? batch?.availableQuantity : currentSelectedMaterial?.quantity;
  const currentMaximumQuantity=Math.min(saleLimit??0,currentMaterialCatalog?.maximumQuantity??0);
  // 납품분을 남길 수 있을 때만 기존 견적보다 작은 수량을 제시한다.
  const adjustedQuantity = showDeliveryCheck && currentSelectedMaterial && typeof deliveryNeed === 'number'
    ? Math.min(currentMaximumQuantity, currentSelectedMaterial.quantity - deliveryNeed) : 0;
  const validSaleQuantity = Number.isSafeInteger(currentSaleQuantity) &&
    currentSaleQuantity >= 1 && currentSaleQuantity <= currentMaximumQuantity;
  const stockValue = currentMaterialCatalog && !guildSaleUncertain && !guildRequestPending
    ? guildStockValue(currentMaterialCatalog.items) : null;
  const estimatedPayout = currentSelectedMaterial && validSaleQuantity && !currentSaleQuote
    ? currentSelectedMaterial.unitPriceP * currentSaleQuantity : null;
  // 견적 뒤 잔액이 바뀌었거나 판매 응답을 기다리는 중에는 수령액을 더해 표시하지 않는다.
  const player = gameSessionClient.state?.me;
  const selectedUseMessage = currentSelectedMaterial && materialUseMessage(currentSelectedMaterial.materialId,player?.openWorldOnly);
  const saleBalance = currentSaleQuote && !guildSaleUncertain && !guildRequestPending && guildSessionMatches()
    ? guildBalancePreview(player, currentSaleQuote.playerVersion, currentSaleQuote.totalPriceP) : null;
  const estimatedBalance = estimatedPayout !== null && currentMaterialCatalog &&
    !guildSaleUncertain && !guildRequestPending && guildSessionMatches()
    ? guildBalancePreview(player, currentMaterialCatalog.playerVersion, estimatedPayout) : null;
  const stockBalance = stockValue !== null && currentMaterialCatalog && !currentSaleQuote && guildSessionMatches()
    ? guildBalancePreview(player, currentMaterialCatalog.playerVersion, stockValue) : null;
  // 갱신 도중에도 입력한 목표와 펼침 상태를 보존하고 서로 다른 시점의 잔액 계산만 중단한다.
  const needsBalanceRefresh = player && currentMaterialCatalog && !currentSaleQuote && !guildSaleUncertain &&
    !guildRequestPending && guildSessionMatches() && player.version !== currentMaterialCatalog.playerVersion;
  const currentSalePlan = stockBalance && currentSelectedMaterial
    ? planGuildSale(Number(targetCoinBalance),stockBalance.before,currentSelectedMaterial.unitPriceP,currentMaximumQuantity) : null;
  const currentControlsDisabled=actionsAreDisabled||guildRequestPending||guildSaleUncertain;
  return <section class="guild-trade-panel">
    {!embeddedPanelEnabled && <button class="secondary compact" aria-expanded={guildPanelOpened} disabled={currentControlsDisabled} onClick={()=>{
      setGuildPanelOpened(!guildPanelOpened);if(!guildPanelOpened)void runGuildRequest(loadGuildMaterials);
    }}>{translateGuildText('guild.title')}</button>}
    {embeddedPanelEnabled&&<button class="secondary compact" disabled={currentControlsDisabled} onClick={()=>void runGuildRequest(()=>loadGuildMaterials(true))}>{translateGuildText('journal.refresh')}</button>}
    {guildPanelOpened&&<div>
      <p>{translateGuildText('guild.help')}</p>
      {player?.openWorldOnly && currentMaterialCatalog?.items.length===0 && <p>{translateGuildText('guild.firstIncome')}</p>}
      {currentMaterialCatalog&&!currentMaterialCatalog.items.length&&!currentMaterialCatalog.unavailableMaterials?.length&&<p>{translateGuildText('guild.empty')}</p>}
      {currentMaterialCatalog?.unavailableMaterials?.map(item=>
        <p key={item.materialId}>{item.nameTranslations[currentGuildLocale]} · {translateGuildText('app.rawCounts',countGuildRawMaterials(item.rawBatches))}</p>)}
      {!!currentMaterialCatalog?.items.length&&<>
        {stockValue !== null && <strong>{translateGuildText('guild.stockValue', {
          value: stockValue.toLocaleString(currentGuildLocale),
        })}</strong>}
        {stockBalance && <small>{translateGuildText('guild.stockBalance', stockBalance)}</small>}
        <label>{translateGuildText('guild.material')}<select value={currentMaterialIdentifier} disabled={currentControlsDisabled} onChange={currentInputEvent=>{
          setCurrentMaterialIdentifier(currentInputEvent.currentTarget.value);setBatchId('');setCurrentSaleQuantity(1);clearSaleQuote();
        }}><option value="">{translateGuildText('guild.choose')}</option>{currentMaterialCatalog.items.map(currentMaterialEntry=><option key={currentMaterialEntry.materialId} value={currentMaterialEntry.materialId}>
          {translateGuildText('guild.option',{name:currentMaterialEntry.nameTranslations[currentGuildLocale],count:currentMaterialEntry.quantity,price:currentMaterialEntry.unitPriceP})}
        </option>)}</select></label>
        {batches && <p>{translateGuildText('app.rawCounts',countGuildRawMaterials(batch ? [batch] : batches))}</p>}
        {batches && <label>{translateGuildText('guild.rawBatch')}
          <select value={batchId} disabled={currentControlsDisabled} onChange={event=>{
            setBatchId(event.currentTarget.value);setCurrentSaleQuantity(1);clearSaleQuote();
          }}>
            <option value="">{translateGuildText('guild.rawAuto')}</option>
            {batches.map((row,index)=><option key={row.batchId} value={row.batchId} disabled={!row.availableQuantity}>
              {translateGuildText('guild.rawOption',{index:index+1,source:[translateGuildText(RAW_SOURCE_LABEL[row.source]),
                  translateGuildText(preservationLabel(row))].join(' · '),
                count:row.availableQuantity,total:row.quantity})}
            </option>)}
          </select>
        </label>}
        {needsBalanceRefresh && <small role="status">{translateGuildText('guild.refreshBalance')}</small>}
        {currentSelectedMaterial && !currentSaleQuote && !guildSaleUncertain && <details class="guild-sale-plan">
          <summary>{translateGuildText('guild.planSale')}</summary>
          <label>{translateGuildText('guild.targetCoins')}
            <input type="number" min={1} step={1} inputMode="numeric" value={targetCoinBalance} disabled={!stockBalance}
              onInput={event=>setTargetCoinBalance(event.currentTarget.value)} />
          </label>
          {currentSalePlan && <p role="status">{currentSalePlan.remaining
            ? translateGuildText('guild.planResult', currentSalePlan)
            : translateGuildText('guild.goalMet', {quantity:currentSalePlan.quantity, after:currentSalePlan.after})}</p>}
          {currentSalePlan && currentSalePlan.quantity>0 && <button class="secondary compact" disabled={currentControlsDisabled}
            onClick={()=>changeSaleQuantity(currentSalePlan.quantity)}>{translateGuildText('guild.applyQuantity',{count:currentSalePlan.quantity})}</button>}
        </details>}
        {currentSelectedMaterial && <div class="guild-sale-quantity">
          <span>{translateGuildText('guild.quantity',{max:currentMaximumQuantity})}</span>
          <button type="button" class="secondary" aria-label={translateGuildText('guild.decrease')}
            disabled={currentControlsDisabled || !validSaleQuantity || currentSaleQuantity <= 1}
            onClick={() => changeSaleQuantity(currentSaleQuantity - 1)}>−</button>
          <input type="number" inputMode="numeric" min={1} max={currentMaximumQuantity} step={1}
            aria-label={translateGuildText('guild.quantity',{max:currentMaximumQuantity})}
            value={currentSaleQuantity} disabled={currentControlsDisabled}
            onInput={event => changeSaleQuantity(Number(event.currentTarget.value))}/>
          <button type="button" class="secondary" aria-label={translateGuildText('guild.increase')}
            disabled={currentControlsDisabled || !validSaleQuantity || currentSaleQuantity >= currentMaximumQuantity}
            onClick={() => changeSaleQuantity(currentSaleQuantity + 1)}>+</button>
          <button type="button" class="secondary" disabled={currentControlsDisabled || currentMaximumQuantity < 1 || currentSaleQuantity === currentMaximumQuantity}
            onClick={() => changeSaleQuantity(currentMaximumQuantity)}>{translateGuildText('guild.maximum')}</button>
        </div>}
        {currentSelectedMaterial && validSaleQuantity && !guildSaleUncertain && !guildRequestPending &&
          <small role="status">
            {estimatedBalance && estimatedPayout !== null
              ? <>{translateGuildText('guild.saleEstimateWithBalance', {
                  value: estimatedPayout.toLocaleString(currentGuildLocale),
                  after: estimatedBalance.after.toLocaleString(currentGuildLocale),
                })}<br /></>
              : estimatedPayout !== null && Number.isSafeInteger(estimatedPayout) &&
                <>{translateGuildText('guild.saleEstimate', {value: estimatedPayout.toLocaleString(currentGuildLocale)})} · </>}
            {translateGuildText('guild.afterSale', {
              count: currentSelectedMaterial.quantity - currentSaleQuantity,
            })}
          </small>}
        {selectedUseMessage && !guildSaleUncertain && !guildRequestPending &&
          <small>{translateGuildText(selectedUseMessage)}</small>}
        <button ref={quoteButton} class="secondary compact" disabled={currentControlsDisabled||!currentSelectedMaterial||!validSaleQuantity}
          onClick={()=>void requestGuildQuote()}>{translateGuildText('guild.quote')}</button>
      </>}
      {currentSaleQuote&&<div class="guild-sale-quote">
        <strong role="status">
          {currentSelectedMaterial?.materialId === currentSaleQuote.materialId &&
            <span>{currentSelectedMaterial.nameTranslations[currentGuildLocale]}</span>}
          {translateGuildText('guild.total',{count:currentSaleQuote.quantity,price:currentSaleQuote.totalPriceP})}</strong>
        {saleBalance &&
          <p>{translateGuildText('guild.saleBalance', saleBalance)}</p>}
        {showDeliveryCheck && remaining !== null && deliveryNeed !== null && (typeof deliveryNeed !== 'number'
          ? <p role="status">{translateGuildText(deliveryNeed)}</p>
          : deliveryNeed > 0 && <p role="status">{translateGuildText(
              remaining < deliveryNeed ? 'guild.deliveryRisk' : 'guild.deliveryEnough',
              {remaining,required:deliveryNeed},
            )}</p>)}
        {adjustedQuantity > 0 && adjustedQuantity < currentSaleQuote.quantity &&
          <button type="button" class="secondary compact" disabled={currentControlsDisabled} onClick={()=>{
            changeSaleQuantity(adjustedQuantity);
            quoteButton.current?.focus();
          }}>{translateGuildText('guild.keepDelivery',{count:adjustedQuantity})}</button>}
        {!guildSaleUncertain && <button class="secondary compact" disabled={guildRequestPending} onClick={()=>{
          clearSaleQuote();
          quoteButton.current?.focus();
        }}>{translateGuildText('guild.closeQuote')}</button>}
        <button class="compact" disabled={actionsAreDisabled||guildRequestPending} onClick={()=>void confirmGuildSale()}>{translateGuildText(guildSaleUncertain?'guild.retry':'guild.confirm')}</button></div>}
      {guildSaleUncertain&&<p role="status">{translateGuildText('guild.uncertain')}</p>}
      {guildRequestPending&&<p role="status">{translateGuildText('guild.pending')}</p>}
      {currentGuildNotice&&<p role="status">{noticeText(currentGuildNotice,currentGuildLocale,translateGuildText)}</p>}
    </div>}
  </section>;
}

import {workshopProductEffect} from '../client/inventoryDescription';
import {BagItemIcon} from './BagItemIcon';
import {missingWorkshopBatchCount, WOVEN_CLOTH_MATERIAL} from '../client/materialUseGuide';
import {CLEAN_WATER_MATERIAL,readWorkshopWaterOffer,WATER_PURCHASE_SUFFIX,type WorkshopWaterOffer} from '../client/workshop-water.mjs';
import {workshopSeasonTiming, workshopSeasonMessage} from './workshopSeasonTiming';
import type {State,Position} from '../client/types';
import {localGuildEntrance} from './cityFacilityServices';
import {captureFacilitySessionContext,matchesFacilitySessionContext} from '../client/facilitySessionContext';
import {RefiningContractsPanel} from './RefiningContractsPanel';
import {useEffect,useRef,useState} from 'preact/hooks';
import type {Client} from '../client/api';
import {formatEquipmentItemName, loadRepairCandidates, type EquipmentInstanceEntry} from '../client/equipment';
import {formatWorkshopDuration, MAX_WORKSHOP_QUANTITY, validWorkshopQuantity, resizeWorkshopMaterials, workshopMissingMaterials, workshopQuantityAdjustments, workshopDurabilityChange, workshopQuoteBalance, workshopEmptyNotice, workshopCitizenshipNotice, hasWorkshopUnitTime, submitWorkshopCreation, workshopFacilityPath, workshopContractPath,parseWorkshopCatalog,parseWorkshopContracts,parseWorkshopQuote,type WorkshopMaterialSelection,type WorkshopBatchSlot,type WorkshopContractKind,type WorkshopContractPage,type WorkshopQuoteResponse} from '../client/workshop';
import {noticeText,type Notice} from '../client/notice';
import {useTranslation} from '../i18n';
import './workshop.css';
import {WORKSHOP_CONTRACT_KIND, WORKSHOP_CONTRACT_STATUS, INVENTORY_MATERIAL_SOURCE, requiresWorkshopQuantity} from '../client/workshop-kinds.mjs';
import {SUPPORTED_INTERFACE_LOCALE} from '../i18n/supportedLocales';
const WORKSHOP_PANEL_VIEW = {
  request: 'request',
  refining: 'refining',
  contracts: 'contracts',
} as const;

const WORKSHOP_REFRESH_MINIMUM_MS=1000;
const WORKSHOP_REFRESH_MAXIMUM_MS=2147483647;

const REPAIR_CONTRACT_KIND = WORKSHOP_CONTRACT_KIND.repair;

type WorkshopSelectionOption={id:string;repairItem?:EquipmentInstanceEntry;batchSlots?:WorkshopBatchSlot[];materialSelection?:WorkshopMaterialSelection;materialSlots?:(WorkshopMaterialSelection & {slotId:string})[];nameTranslations:{ko:string;en:string}};
function validateWorkshopMaterialSlot(currentMaterialSlot:WorkshopMaterialSelection,currentMaterialQuantities:Record<string,number>,currentQuantityMultiplier:number){
    const currentRequiredQuantity=currentMaterialSlot.requiredQuantity*currentQuantityMultiplier;
    return currentMaterialSlot.choices.reduce((currentTotalValue,currentChoice)=>currentTotalValue+(currentMaterialQuantities[currentChoice.materialId]??0),0)===currentRequiredQuantity
      &&currentMaterialSlot.choices.every(currentChoice=>{const currentSelectedQuantity=currentMaterialQuantities[currentChoice.materialId]??0;return Number.isSafeInteger(currentSelectedQuantity)&&currentSelectedQuantity>=0&&currentSelectedQuantity<=currentRequiredQuantity&&(currentMaterialSlot.source!==INVENTORY_MATERIAL_SOURCE||currentSelectedQuantity<=currentChoice.ownedQuantity);});
}
export function WorkshopPanel({gameSessionClient,currentFacilityIdentifier,actionsAreDisabled,onShowGuild,embeddedPanelEnabled=false}:{onShowGuild?:(entrance:Position)=>void;gameSessionClient:Client;currentFacilityIdentifier:string;actionsAreDisabled:boolean;embeddedPanelEnabled?:boolean}){
  const {t:translateWorkshopText,locale:currentWorkshopLocale}=useTranslation();
  const [workshopPanelOpened,setWorkshopPanelOpened]=useState(embeddedPanelEnabled);
  const [currentWorkshopView,setCurrentWorkshopView]=useState<typeof WORKSHOP_PANEL_VIEW[keyof typeof WORKSHOP_PANEL_VIEW]>(WORKSHOP_PANEL_VIEW.request);
  const [refiningTabSelected,setRefiningTabSelected]=useState(false);
  const viewingRefiningContracts = currentWorkshopView===WORKSHOP_PANEL_VIEW.contracts && refiningTabSelected;
  const [currentContractKind,setCurrentContractKind]=useState<WorkshopContractKind>('craft');
  const [currentSelectionOptions,setCurrentSelectionOptions]=useState<WorkshopSelectionOption[]>([]);
  const [currentTargetIdentifier,setCurrentTargetIdentifier]=useState('');
  const [currentRequestedQuantity,setCurrentRequestedQuantity]=useState(1);
  const [currentBatchQuantities,setCurrentBatchQuantities]=useState<Record<string,number>>({});
  const [currentMaterialQuantities,setCurrentMaterialQuantities]=useState<Record<string,number>>({});
  const [currentWaterOffer,setCurrentWaterOffer]=useState<WorkshopWaterOffer|null>(null);
  const [currentQuoteResponse,setCurrentQuoteResponse]=useState<WorkshopQuoteResponse|null>(null);
  const [currentContractPage,setCurrentContractPage]=useState<WorkshopContractPage|null>(null);
  const [currentWorkshopNotice,setCurrentWorkshopNotice]=useState<Notice>('');
  const [workshopRequestPending,setWorkshopRequestPending]=useState(false);
  const [workshopCreationUncertain,setWorkshopCreationUncertain]=useState(false);
  const [currentContractCursor,setCurrentContractCursor]=useState<string|null>(null);
  const contractObservedAtReference=useRef(0);
  const attemptedRefreshKeyReference=useRef('');
  const activeWorkshopReference=useRef(false);
  const pendingWorkshopReference=useRef(false);
  const quoteButton = useRef<HTMLButtonElement>(null);
  const quotedRequestReference=useRef<Record<string,unknown>|null>(null);
  const originalSessionReference=useRef(captureFacilitySessionContext(gameSessionClient));
  const workshopRequestBase=workshopFacilityPath(currentFacilityIdentifier);
  function workshopSessionMatches(){return activeWorkshopReference.current&&matchesFacilitySessionContext(gameSessionClient,originalSessionReference.current);}
  async function runWorkshopRequest(currentRequestAction:()=>Promise<void>){
    if(actionsAreDisabled||pendingWorkshopReference.current||!workshopSessionMatches())return;
    pendingWorkshopReference.current=true;setWorkshopRequestPending(true);setCurrentWorkshopNotice('');
    try{await currentRequestAction();}catch(currentRequestError){if(workshopSessionMatches())setCurrentWorkshopNotice(currentRequestError as Error);}
    finally{pendingWorkshopReference.current=false;if(workshopSessionMatches())setWorkshopRequestPending(false);}
  }
  async function loadWorkshopContents(currentRequestedKind:WorkshopContractKind,currentPageCursor:string|null=null,preferredProductId?:string){
    await runWorkshopRequest(async()=>{
      const receivedContractPage=parseWorkshopContracts(await gameSessionClient.request(`${workshopContractPath(currentFacilityIdentifier)}?kind=${currentRequestedKind}${currentPageCursor?'&after='+encodeURIComponent(currentPageCursor):''}`),currentRequestedKind);
      if(!workshopSessionMatches())return;
      let receivedSelectionOptions:WorkshopSelectionOption[]=[];
      const workshopCatalogResponse=currentRequestedKind===REPAIR_CONTRACT_KIND ? null :
        await gameSessionClient.request(`${workshopRequestBase}/catalog?kind=${currentRequestedKind}`);
      if(currentRequestedKind!==REPAIR_CONTRACT_KIND)receivedSelectionOptions=parseWorkshopCatalog(workshopCatalogResponse)
        .map(currentCatalogItem=>({id:currentCatalogItem.id,materialSelection:currentCatalogItem.materialSelection,materialSlots:currentCatalogItem.materialSlots,batchSlots:currentCatalogItem.batchSlots,nameTranslations:{ko:currentCatalogItem.name,en:currentCatalogItem.englishName}}));
      else receivedSelectionOptions = await loadRepairCandidates(gameSessionClient, workshopSessionMatches, receivedContractPage.playerVersion);
      if(workshopSessionMatches()){
        setCurrentWaterOffer(currentRequestedKind===WORKSHOP_CONTRACT_KIND.consumable ? readWorkshopWaterOffer(workshopCatalogResponse) : null);
        setCurrentContractKind(currentRequestedKind);setCurrentContractPage(receivedContractPage);contractObservedAtReference.current=performance.now();setCurrentContractCursor(currentPageCursor);attemptedRefreshKeyReference.current='';setCurrentSelectionOptions(receivedSelectionOptions);
        if (currentRequestedKind !== currentContractKind) setCurrentRequestedQuantity(1);
        const requestedCatalogOption = receivedSelectionOptions.find(currentCatalogOption => currentCatalogOption.id === preferredProductId);
        selectWorkshopProduct(requestedCatalogOption, 1);}
    });
  }
  async function purchaseWorkshopWater() {
    if(!currentWaterOffer || workshopCreationUncertain) return;
    const {unitPriceP,policyVersion,playerVersion,ownedCoins}=currentWaterOffer;
    if(ownedCoins<unitPriceP || gameSessionClient.state?.me.version!==playerVersion) return;
    let purchaseWasAccepted=false;
    await runWorkshopRequest(async()=>{
      clearWorkshopQuote();
      const response=await gameSessionClient.request(workshopRequestBase+WATER_PURCHASE_SUFFIX,{
        quantity:1,unitPriceP,policyVersion,expectedVersion:playerVersion,requestId:crypto.randomUUID(),
      });
      if(!workshopSessionMatches()) return;
      gameSessionClient.accept(response.state);
      setCurrentWaterOffer(null);
      purchaseWasAccepted=true;
    });
    if(purchaseWasAccepted) await loadWorkshopContents(currentContractKind);
  }

  async function requestWorkshopQuote(){await runWorkshopRequest(async()=>{
    setCurrentQuoteResponse(null);quotedRequestReference.current=null;
    const currentSelectedMaterials=(currentMaterialSlots.length?currentMaterialSlots.flatMap(currentMaterialSlot=>currentMaterialSlot.choices):undefined)?.map(currentMaterialChoice=>({materialId:currentMaterialChoice.materialId,quantity:currentMaterialQuantities[currentMaterialChoice.materialId]??0})).filter(currentMaterialEntry=>currentMaterialEntry.quantity>0);
    const currentSelectedBatches=currentBatchSlots.length?currentBatchSlots.flatMap(currentBatchSlot=>currentBatchSlot.choices).map(currentBatchChoice=>({batchId:currentBatchChoice.batchId,quantity:currentBatchQuantities[currentBatchChoice.batchId]??0})).filter(currentBatchInput=>currentBatchInput.quantity>0):undefined;
    if(!currentBatchSelectionValid)throw new Error(translateWorkshopText('workshop.batchRequired'));
    if(!currentMaterialSelectionValid)throw new Error(translateWorkshopText('workshop.materialTotalInvalid'));
    const currentRawQuote=await gameSessionClient.request(currentSelectedMaterials?`${workshopRequestBase}/production-quote`:`${workshopRequestBase}/quote?kind=${currentContractKind}&targetId=${encodeURIComponent(currentTargetIdentifier)}${requiresWorkshopQuantity(currentContractKind)?'&quantity='+currentRequestedQuantity:''}`,
      currentSelectedMaterials?{targetId:currentTargetIdentifier,materialInputs:currentSelectedMaterials,...(currentSelectedBatches?{batchInputs:currentSelectedBatches}:{}),...(requiresWorkshopQuantity(currentContractKind)?{kind:currentContractKind,quantity:currentRequestedQuantity}:{})}:undefined);
    const receivedQuoteResponse=parseWorkshopQuote(currentRawQuote,currentContractKind,{targetId:currentTargetIdentifier,...(currentSelectedMaterials?{materialInputs:currentSelectedMaterials}:{}),...(currentSelectedBatches?{batchInputs:currentSelectedBatches}:{}),...(requiresWorkshopQuantity(currentContractKind)?{quantity:currentRequestedQuantity}:{})});
    if(workshopSessionMatches()){setCurrentQuoteResponse(receivedQuoteResponse);quotedRequestReference.current={kind:currentContractKind,targetId:currentTargetIdentifier,
      ...(currentSelectedMaterials?{materialInputs:currentSelectedMaterials}:{}),...(currentSelectedBatches?{batchInputs:currentSelectedBatches}:{}),
      ...(requiresWorkshopQuantity(currentContractKind)?{quantity:receivedQuoteResponse.quote.quantity}:{}),
      quoteToken:receivedQuoteResponse.quoteToken,expectedVersion:receivedQuoteResponse.playerVersion,requestId:crypto.randomUUID(),
      ...(currentContractKind===REPAIR_CONTRACT_KIND?{expectedInstanceVersion:receivedQuoteResponse.quote.instanceVersion}:{})};}
  });}
  function clearWorkshopQuote() {
    setWorkshopCreationUncertain(false);
    setCurrentQuoteResponse(null);
    quotedRequestReference.current = null;
  }

  async function submitWorkshopContract(currentContractIdentifier?: string) {
    let currentActionSucceeded = false;
    await runWorkshopRequest(async () => {
      let nextPlayerState: State | null;
      if (currentContractIdentifier) {
        const currentClaimResponse = await gameSessionClient.request(
          workshopContractPath(currentFacilityIdentifier, currentContractIdentifier),
          {kind: currentContractKind, expectedVersion: gameSessionClient.state!.me.version},
        );
        nextPlayerState = currentClaimResponse.state;
      } else {
        const currentOriginalRequest = quotedRequestReference.current;
        if (!currentOriginalRequest || workshopCitizenshipNotice(gameSessionClient.state, workshopCreationUncertain)?.blocked) return;
        if (workshopSeasonTiming(gameSessionClient, currentQuoteResponse?.quote.durationSeconds, workshopCreationUncertain)?.blocked) return;
        nextPlayerState = await submitWorkshopCreation({
          currentRequestClient: gameSessionClient, currentOriginalRequest, currentFacilityIdentifier,
          workshopCreationUncertain, workshopSessionMatches, onReceiptConfirmed: clearWorkshopQuote,
          onCreationFailure: setWorkshopCreationUncertain,
        });
      }
      if (!workshopSessionMatches() || nextPlayerState === null) return;
      gameSessionClient.accept(nextPlayerState);
      clearWorkshopQuote();
      currentActionSucceeded = true;
    });
    if (currentActionSucceeded) await loadWorkshopContents(currentContractKind);
  }
  useEffect(()=>{activeWorkshopReference.current=true;return()=>{activeWorkshopReference.current=false;};},[]);
  const repairVersion = gameSessionClient.state?.me.version;
  const repairRefreshAttempt = useRef<number | undefined>(undefined);
  useEffect(()=>{
    if (currentContractKind !== REPAIR_CONTRACT_KIND || !workshopPanelOpened || !currentContractPage ||
        actionsAreDisabled || workshopRequestPending || workshopCreationUncertain || repairVersion == null ||
        currentContractPage.playerVersion >= repairVersion || repairRefreshAttempt.current === repairVersion) return;
    // 장비가 바뀌면 이전 견적과 후보를 먼저 지운다. 실패 시 수동 새로고침은 허용한다.
    repairRefreshAttempt.current = repairVersion;
    clearWorkshopQuote();
    setCurrentSelectionOptions([]);
    setCurrentTargetIdentifier('');
    void loadWorkshopContents(currentContractKind,currentContractCursor);
  },[repairVersion,currentContractKind,workshopPanelOpened,currentContractPage,actionsAreDisabled,workshopRequestPending,workshopCreationUncertain]);
  const initialEmbeddedRequest=useRef(false);
  useEffect(()=>{
    if(!embeddedPanelEnabled||actionsAreDisabled||initialEmbeddedRequest.current)return;
    initialEmbeddedRequest.current=true;void loadWorkshopContents(currentContractKind);
  },[embeddedPanelEnabled,actionsAreDisabled]);
  useEffect(()=>{
    if(!workshopPanelOpened||!currentContractPage||actionsAreDisabled||workshopRequestPending||workshopCreationUncertain)return;
    const pendingContractTimes=currentContractPage.entries.filter(currentContractEntry=>currentContractEntry.status===WORKSHOP_CONTRACT_STATUS.inProgress)
      .map(currentContractEntry=>currentContractEntry.readyAt);
    if(!pendingContractTimes.length)return;
    const nextContractReadyAt=Math.min(...pendingContractTimes);
    const currentRefreshKey=`${currentContractKind}:${currentContractCursor}:${currentContractPage.serverTime}:${nextContractReadyAt}`;
    if(attemptedRefreshKeyReference.current===currentRefreshKey)return;
    const elapsedObservationTime=performance.now()-contractObservedAtReference.current;
    const remainingContractTime=(nextContractReadyAt-currentContractPage.serverTime)*1000-elapsedObservationTime;
    const currentRefreshTimer=window.setTimeout(()=>{
      if(!workshopSessionMatches()||pendingWorkshopReference.current)return;
      attemptedRefreshKeyReference.current=currentRefreshKey;
      void runWorkshopRequest(async()=>{
        const receivedContractPage=parseWorkshopContracts(await gameSessionClient.request(
          `${workshopContractPath(currentFacilityIdentifier)}?kind=${currentContractKind}${currentContractCursor?'&after='+encodeURIComponent(currentContractCursor):''}`),currentContractKind);
        if(workshopSessionMatches()){contractObservedAtReference.current=performance.now();setCurrentContractPage(receivedContractPage);}
      });
    },Math.min(WORKSHOP_REFRESH_MAXIMUM_MS,Math.max(WORKSHOP_REFRESH_MINIMUM_MS,remainingContractTime)));
    return()=>window.clearTimeout(currentRefreshTimer);
  },[workshopPanelOpened,currentContractPage,currentContractKind,currentContractCursor,actionsAreDisabled,workshopRequestPending,workshopCreationUncertain]);
  const currentSelectedOption=currentSelectionOptions.find(currentSelectionOption=>currentSelectionOption.id===currentTargetIdentifier);
  const currentMaterialSlots=currentContractKind===REPAIR_CONTRACT_KIND?[]:(currentSelectedOption?.materialSlots??(currentSelectedOption?.materialSelection?[currentSelectedOption.materialSelection]:[]));
  const currentQuantityMultiplier=requiresWorkshopQuantity(currentContractKind)?currentRequestedQuantity:1;
  const quantityValid = validWorkshopQuantity(currentQuantityMultiplier);
  const currentBatchSlots=['craft','consumable'].includes(currentContractKind)?(currentSelectedOption?.batchSlots??[]):[];
  const currentBatchSelectionValid=currentBatchSlots.every(currentBatchSlot=>currentBatchSlot.choices.reduce((currentTotalQuantity,currentBatchChoice)=>currentTotalQuantity+(currentBatchQuantities[currentBatchChoice.batchId]??0),0)===currentBatchSlot.requiredQuantity*currentQuantityMultiplier
    &&currentBatchSlot.choices.every(currentBatchChoice=>{const currentBatchQuantity=currentBatchQuantities[currentBatchChoice.batchId]??0;return Number.isSafeInteger(currentBatchQuantity)&&currentBatchQuantity>=0&&currentBatchQuantity<=currentBatchChoice.ownedQuantity;}));
  function selectWorkshopProduct(selectedWorkshopOption:WorkshopSelectionOption | undefined, selectedProductQuantity:number) {
    const selectedMaterialSlots = selectedWorkshopOption?.materialSlots ??
      (selectedWorkshopOption?.materialSelection ? [selectedWorkshopOption.materialSelection] : []);
    setCurrentTargetIdentifier(selectedWorkshopOption?.id ?? '');
    setCurrentBatchQuantities({});
    setCurrentMaterialQuantities(Object.fromEntries(selectedMaterialSlots.map(selectedMaterialSlot =>
      [selectedMaterialSlot.defaultMaterialId, selectedMaterialSlot.requiredQuantity * selectedProductQuantity])));
    setCurrentQuoteResponse(null);
    quotedRequestReference.current = null;
  }

  function changeProductionQuantity(quantity: number) {
    setCurrentRequestedQuantity(quantity);
    setCurrentMaterialQuantities(resizeWorkshopMaterials(currentMaterialSlots, currentMaterialQuantities, quantity));
    setCurrentQuoteResponse(null);
    quotedRequestReference.current = null;
  }

  function changeMaterialAmount(materialId:string, quantity:number) {
    setCurrentMaterialQuantities({...currentMaterialQuantities, [materialId]:quantity});
    setCurrentQuoteResponse(null);
    quotedRequestReference.current=null;
  }
  const currentMaterialSelectionValid=currentMaterialSlots.every(currentMaterialSlot=>validateWorkshopMaterialSlot(currentMaterialSlot,currentMaterialQuantities,currentQuantityMultiplier));
  const missingMaterials = currentMaterialSelectionValid && !currentQuoteResponse
    ? workshopMissingMaterials(currentMaterialSlots, currentMaterialQuantities) : 0;
  const currentControlsDisabled=actionsAreDisabled||workshopRequestPending||workshopCreationUncertain;
  const seasonTiming = workshopSeasonTiming(gameSessionClient, currentQuoteResponse?.quote.durationSeconds, workshopCreationUncertain);
  const citizenshipNotice = workshopCitizenshipNotice(gameSessionClient.state, workshopCreationUncertain);
  const guildEntrance = currentWorkshopView === WORKSHOP_PANEL_VIEW.request && citizenshipNotice?.showGuild
    ? localGuildEntrance(gameSessionClient.state?.map.buildings) : undefined;
  function renderWorkshopDurability(durability: ReturnType<typeof workshopDurabilityChange>) {
    return durability && <p class="workshop-durability">
      <span>{translateWorkshopText('workshop.durability', durability.values)}</span>
      {durability.loss > 0 && <strong>{translateWorkshopText('workshop.durabilityLoss', {loss:durability.loss})}</strong>}
    </p>;
  }
  const durability = currentQuoteResponse && workshopDurabilityChange(currentQuoteResponse.quote);
  const balance = currentQuoteResponse && workshopQuoteBalance(currentQuoteResponse.ownedCoins, currentQuoteResponse.quote.costP);
  const saleEntrance = balance?.insufficient && !guildEntrance && !workshopCreationUncertain && onShowGuild
    ? localGuildEntrance(gameSessionClient.state?.map.buildings) : undefined;
  const selectedProductEffect = currentSelectedOption && !currentSelectedOption.repairItem
    ? workshopProductEffect(currentSelectedOption.id, currentWorkshopLocale) : undefined;
  const selectionNotice = workshopEmptyNotice(currentContractKind, currentSelectionOptions.length,
    !!currentContractPage && !workshopRequestPending && !currentWorkshopNotice);
  return <section class="workshop-panel">
    {!embeddedPanelEnabled && <button class="secondary compact" aria-expanded={workshopPanelOpened} disabled={currentControlsDisabled}
      onClick={()=>{setWorkshopPanelOpened(!workshopPanelOpened);if(!workshopPanelOpened)void loadWorkshopContents(currentContractKind);}}>{translateWorkshopText('workshop.title')}</button>}
    {workshopPanelOpened&&<div>
      <nav class="workshop-controls" aria-label={translateWorkshopText('city.workshopNavigation')}>
        <button class="secondary compact" aria-pressed={currentWorkshopView===WORKSHOP_PANEL_VIEW.request} onClick={()=>setCurrentWorkshopView(WORKSHOP_PANEL_VIEW.request)}>{translateWorkshopText('city.workshopRequest')}</button>
        <button class="secondary compact" aria-pressed={currentWorkshopView===WORKSHOP_PANEL_VIEW.refining}
          onClick={()=>setCurrentWorkshopView(WORKSHOP_PANEL_VIEW.refining)}>{translateWorkshopText('workshop.refiningCreate')}</button>
        <button class="secondary compact" aria-pressed={currentWorkshopView===WORKSHOP_PANEL_VIEW.contracts} onClick={()=>setCurrentWorkshopView(WORKSHOP_PANEL_VIEW.contracts)}>{translateWorkshopText('city.workshopContracts')}</button>
      </nav>
      <p>{translateWorkshopText('workshop.citizenship')}</p>
      {currentWaterOffer && currentWorkshopView===WORKSHOP_PANEL_VIEW.request &&
        currentWaterOffer.playerVersion===gameSessionClient.state?.me.version && <div>
          <p>{translateWorkshopText('workshop.waterOffer',{quantity:currentWaterOffer.availableQuantity,balance:currentWaterOffer.ownedCoins})}</p>
          <button class="secondary compact" disabled={currentControlsDisabled||currentWaterOffer.ownedCoins<currentWaterOffer.unitPriceP}
            onClick={()=>void purchaseWorkshopWater()}>{translateWorkshopText('workshop.buyWater',{price:currentWaterOffer.unitPriceP})}</button>
          {currentWaterOffer.ownedCoins<currentWaterOffer.unitPriceP&&<p>{translateWorkshopText('workshop.waterShort',{amount:currentWaterOffer.unitPriceP-currentWaterOffer.ownedCoins})}</p>}
        </div>}
      {guildEntrance && onShowGuild && <button class="secondary compact" disabled={currentControlsDisabled}
        onClick={() => onShowGuild(guildEntrance)}>
        {translateWorkshopText('city.showFacilityEntrance', {name: translateWorkshopText('city.guild')})}
      </button>}
      {currentWorkshopView !== WORKSHOP_PANEL_VIEW.refining && <div class="workshop-controls">{(['craft','consumable','material',REPAIR_CONTRACT_KIND] as const).map(currentKindOption=><button class="secondary compact" aria-pressed={!viewingRefiningContracts && currentContractKind===currentKindOption}
        disabled={currentControlsDisabled} onClick={()=>{setRefiningTabSelected(false);void loadWorkshopContents(currentKindOption);}}>{translateWorkshopText(`workshop.${currentKindOption}`)}</button>)}
        {currentWorkshopView===WORKSHOP_PANEL_VIEW.contracts && <button class="secondary compact"
          aria-pressed={viewingRefiningContracts} disabled={currentControlsDisabled}
          onClick={()=>setRefiningTabSelected(true)}>{translateWorkshopText('workshop.refiningTab')}</button>}
        {!viewingRefiningContracts && <button class="secondary compact" disabled={currentControlsDisabled}
          onClick={()=>void loadWorkshopContents(currentContractKind)}>{translateWorkshopText('journal.refresh')}</button>}</div>}
      {currentWorkshopNotice&&<p role="alert">{noticeText(currentWorkshopNotice,currentWorkshopLocale,translateWorkshopText)}</p>}
      {workshopCreationUncertain&&<p role="status">{translateWorkshopText('workshop.uncertain')}</p>}
      {workshopRequestPending&&<p role="status">{translateWorkshopText('workshop.pending')}</p>}
      <div hidden={currentWorkshopView!==WORKSHOP_PANEL_VIEW.request}>
      <label>{translateWorkshopText('workshop.item')}<select value={currentTargetIdentifier} disabled={currentControlsDisabled} onChange={currentSelectionEvent=>{
        selectWorkshopProduct(currentSelectionOptions.find(currentSelectionOption=>currentSelectionOption.id===currentSelectionEvent.currentTarget.value),
          quantityValid ? currentQuantityMultiplier : 1);}}>
        <option value="">{translateWorkshopText('workshop.choose')}</option>
        {currentSelectionOptions.map(({id, nameTranslations, repairItem}) => <option key={id} value={id}>
          {repairItem
            ? `${formatEquipmentItemName(repairItem, currentWorkshopLocale)} · ${translateWorkshopText('equipment.durability')} ${repairItem.currentDurability}/${repairItem.maxDurability}`
            : nameTranslations[currentWorkshopLocale]}
        </option>)}
      </select></label>
      {selectedProductEffect && <div class="workshop-product-effect" role="status">
        <BagItemIcon itemId={currentTargetIdentifier} kind={currentContractKind === WORKSHOP_CONTRACT_KIND.consumable ? 'consumable' : 'equipment'}/>
        <span>{selectedProductEffect}</span>
      </div>}
      {requiresWorkshopQuantity(currentContractKind)&&<label>{translateWorkshopText('workshop.quantity')}<input type="number" min="1" max={MAX_WORKSHOP_QUANTITY} step="1" aria-invalid={!quantityValid} value={currentRequestedQuantity} disabled={currentControlsDisabled}
        onInput={event => changeProductionQuantity(Number(event.currentTarget.value))}/></label>}
      {!quantityValid && <p role="status" class="is-warning">{translateWorkshopText('workshop.invalidQuantity',{max:MAX_WORKSHOP_QUANTITY})}</p>}
      {quantityValid && currentMaterialSlots.map(currentMaterialSelection=><fieldset key={currentMaterialSelection.defaultMaterialId} disabled={currentControlsDisabled}>
        <legend>{translateWorkshopText('workshop.materialSelection')}</legend>
        {currentMaterialSelection.source===INVENTORY_MATERIAL_SOURCE&&<p>{translateWorkshopText('workshop.ownedMaterialRequired')}</p>}
        {currentMaterialSelection.defaultMaterialId===CLEAN_WATER_MATERIAL &&
          currentMaterialSelection.choices.reduce((total,choice)=>total+choice.ownedQuantity,0)<currentMaterialSelection.requiredQuantity*currentQuantityMultiplier &&
          <p class="is-warning">{translateWorkshopText('workshop.waterSource')}</p>}
        {currentMaterialSelection.choices.map(currentMaterialChoice=><label key={currentMaterialChoice.materialId}>{currentMaterialChoice.nameTranslations[currentWorkshopLocale]} · {translateWorkshopText('workshop.materialOwned',{quantity:currentMaterialChoice.ownedQuantity})}
          <input type="number" min="0" max={currentMaterialSelection.source===INVENTORY_MATERIAL_SOURCE?Math.min(currentMaterialSelection.requiredQuantity*currentQuantityMultiplier,currentMaterialChoice.ownedQuantity):currentMaterialSelection.requiredQuantity*currentQuantityMultiplier} step="1" value={currentMaterialQuantities[currentMaterialChoice.materialId]??0}
            onInput={event=>changeMaterialAmount(currentMaterialChoice.materialId,Number(event.currentTarget.value))}/>
        </label>)}
        <p>{translateWorkshopText('workshop.materialTotal',{selected:currentMaterialSelection.choices.reduce((currentTotalValue,currentChoice)=>currentTotalValue+(currentMaterialQuantities[currentChoice.materialId]??0),0),required:currentMaterialSelection.requiredQuantity*currentQuantityMultiplier})}</p>
        {!validateWorkshopMaterialSlot(currentMaterialSelection,currentMaterialQuantities,currentQuantityMultiplier)&&<p>{translateWorkshopText(currentMaterialSelection.source===INVENTORY_MATERIAL_SOURCE?'workshop.ownedMaterialInvalid':'workshop.materialTotalInvalid')}</p>}
        <div class="workshop-controls">
          {workshopQuantityAdjustments(currentMaterialSelection,currentMaterialQuantities,currentQuantityMultiplier).map(({choice,quantity})=>
            <button type="button" key={choice.materialId} class="secondary compact" onClick={event=>{
              const group = event.currentTarget.closest('fieldset');
              const index = currentMaterialSelection.choices.indexOf(choice);
              group?.querySelectorAll('input')[index]?.focus({preventScroll:true});
              changeMaterialAmount(choice.materialId,quantity);
            }}>{translateWorkshopText('workshop.adjustMaterial',{name:choice.nameTranslations[currentWorkshopLocale],quantity})}</button>)}
        </div>
      </fieldset>)}
      {quantityValid && currentBatchSlots.map(currentBatchSlot=>{
        const missingBatchQuantity = missingWorkshopBatchCount(currentBatchSlot,currentQuantityMultiplier);
        return <fieldset key={currentBatchSlot.materialId} disabled={currentControlsDisabled}>
        <legend>{currentBatchSlot.nameTranslations[currentWorkshopLocale]} · {translateWorkshopText('workshop.batchSelection')}</legend>
        <p>{translateWorkshopText('workshop.batchRequired')}</p>
        {missingBatchQuantity>0 &&
          <div class="is-warning">{currentBatchSlot.materialId===WOVEN_CLOTH_MATERIAL
            ? <><p>{translateWorkshopText('workshop.clothSource',{count:missingBatchQuantity})}</p>
              <button type="button" class="secondary compact" onClick={()=>void loadWorkshopContents(WORKSHOP_CONTRACT_KIND.material,null,WOVEN_CLOTH_MATERIAL)}>
                {translateWorkshopText('workshop.openClothRecipe')}
              </button></>
            : translateWorkshopText('workshop.batchSource',{name:currentBatchSlot.nameTranslations[currentWorkshopLocale]})}</div>}
        {currentBatchSlot.choices.map(currentBatchChoice=><label key={currentBatchChoice.batchId}>Lv.{currentBatchChoice.itemLevel} · {currentBatchChoice.batchId} · {translateWorkshopText('workshop.materialOwned',{quantity:currentBatchChoice.ownedQuantity})}
          <input type="number" min="0" max={Math.min(currentBatchSlot.requiredQuantity*currentQuantityMultiplier,currentBatchChoice.ownedQuantity)} step="1" value={currentBatchQuantities[currentBatchChoice.batchId]??0}
            onInput={currentBatchEvent=>{setCurrentBatchQuantities({...currentBatchQuantities,[currentBatchChoice.batchId]:Number(currentBatchEvent.currentTarget.value)});setCurrentQuoteResponse(null);quotedRequestReference.current=null;}}/>
        </label>)}
        <p>{translateWorkshopText('workshop.materialTotal',{selected:currentBatchSlot.choices.reduce((currentTotalQuantity,currentBatchChoice)=>currentTotalQuantity+(currentBatchQuantities[currentBatchChoice.batchId]??0),0),required:currentBatchSlot.requiredQuantity*currentQuantityMultiplier})}</p>
      </fieldset>;})}
      {quantityValid && missingMaterials > 0 && <p class="is-warning" role="status">
        {translateWorkshopText('workshop.missingPreview', {count:missingMaterials})}
      </p>}
      {currentContractKind === REPAIR_CONTRACT_KIND && currentSelectionOptions.length > 0 && <small>{translateWorkshopText('workshop.noRepairItems')}</small>}
      {selectionNotice && <p>{translateWorkshopText(selectionNotice)}</p>}
      <button ref={quoteButton} class="secondary compact" disabled={currentControlsDisabled||!currentBatchSelectionValid||!currentMaterialSelectionValid||!currentTargetIdentifier||!quantityValid} onClick={()=>void requestWorkshopQuote()}>{translateWorkshopText('workshop.quote')}</button>
      {currentQuoteResponse&&<div class="workshop-quote">
        {currentQuoteResponse.quote.productionResult&&<p>Lv.{currentQuoteResponse.quote.productionResult.itemLevel}</p>}
        {hasWorkshopUnitTime(currentQuoteResponse.quote)&&<p>{translateWorkshopText('workshop.quantityTime',{quantity:currentQuoteResponse.quote.quantity,duration:formatWorkshopDuration(currentQuoteResponse.quote.unitDurationSeconds, currentWorkshopLocale)})}</p>}
        <p class="workshop-price">{translateWorkshopText('workshop.price',{cost:currentQuoteResponse.quote.costP,duration:formatWorkshopDuration(currentQuoteResponse.quote.durationSeconds, currentWorkshopLocale)})}</p>
        {currentQuoteResponse.quote.baseCostP!==undefined&&<>
          <p>{translateWorkshopText('workshop.costBreakdown',{base:currentQuoteResponse.quote.baseCostP,missing:currentQuoteResponse.quote.missingMaterialCostP!})}</p>
          <small>{translateWorkshopText('workshop.substitutionRule')}</small>
        </>}
        {balance && <p class="workshop-balance" data-insufficient={balance.insufficient}>
          {translateWorkshopText(balance.message, balance.values)}
        </p>}
        {saleEntrance && onShowGuild && <div class="workshop-controls">
          <p>{translateWorkshopText('workshop.quoteIncome')}</p>
          <button type="button" class="secondary compact" disabled={currentControlsDisabled}
            onClick={() => {
              if (!pendingWorkshopReference.current && workshopSessionMatches()) onShowGuild(saleEntrance);
            }}>
            {translateWorkshopText('city.showFacilityEntrance', {name: translateWorkshopText('city.guild')})}
          </button>
        </div>}
        {currentQuoteResponse.materials.map(currentMaterialRecord=><p>{currentMaterialRecord.nameTranslations[currentWorkshopLocale]} × {currentMaterialRecord.quantity}{currentMaterialRecord.ownedQuantity!==undefined&&<> · {currentMaterialRecord.missingQuantity!==undefined ? translateWorkshopText('workshop.materialAllocation',{owned:currentMaterialRecord.ownedQuantity,used:currentMaterialRecord.consumedQuantity!,missing:currentMaterialRecord.missingQuantity}) : translateWorkshopText('workshop.materialBalance',{owned:currentMaterialRecord.ownedQuantity,missing:Math.max(0,currentMaterialRecord.quantity-currentMaterialRecord.ownedQuantity)})}</>}</p>)}
        {renderWorkshopDurability(durability)}
        {currentQuoteResponse.quote.requestedBatches?.map(currentBatchInput=><p>{translateWorkshopText('workshop.batchSelection')} · {currentBatchInput.batchId} × {currentBatchInput.quantity}</p>)}
        <p class="workshop-terms"><strong>{translateWorkshopText('workshop.noCancel')}</strong> {translateWorkshopText('workshop.collectionHelp')}</p>
        {seasonTiming && <p>{workshopSeasonMessage(seasonTiming,currentWorkshopLocale,translateWorkshopText)}</p>}
        {citizenshipNotice && <p role="status">{translateWorkshopText(citizenshipNotice.message)}</p>}
        <div class="workshop-quote-actions">
          {!workshopCreationUncertain && <button type="button" class="secondary compact" disabled={workshopRequestPending}
            onClick={() => {
              if (pendingWorkshopReference.current) return;
              clearWorkshopQuote();
              quoteButton.current?.focus();
            }}>{translateWorkshopText('workshop.closeQuote')}</button>}
          <button class="compact" disabled={actionsAreDisabled || workshopRequestPending || seasonTiming?.blocked || citizenshipNotice?.blocked
            || (!workshopCreationUncertain && balance?.insufficient)} onClick={()=>void submitWorkshopContract()}>{translateWorkshopText('workshop.confirm')}</button>
        </div>
    </div>}
      </div>
      <div hidden={currentWorkshopView!==WORKSHOP_PANEL_VIEW.contracts || viewingRefiningContracts}>
      <h3>{translateWorkshopText('workshop.contracts')} · {translateWorkshopText(`workshop.${currentContractKind}`)}</h3>
      {currentContractPage&&!currentContractPage.entries.length&&<p>{translateWorkshopText('workshop.empty')}</p>}
      <ul>{currentContractPage?.entries.map(currentContractEntry=><li key={currentContractEntry.contractId}>
        <strong>{currentContractEntry.kind === REPAIR_CONTRACT_KIND && currentContractEntry.quote.definitionSnapshot &&
          translateWorkshopText('workshop.repair')+' · '}{currentContractEntry.quote.definitionSnapshot?.[currentWorkshopLocale===SUPPORTED_INTERFACE_LOCALE.korean?'name':'englishName']??translateWorkshopText('workshop.repair')}{requiresWorkshopQuantity(currentContractEntry.kind)?' × '+currentContractEntry.quote.quantity:''}{currentContractEntry.quote.productionResult?' · Lv.'+currentContractEntry.quote.productionResult.itemLevel:''}</strong>
        <p>{translateWorkshopText(`workshop.${currentContractEntry.status.toLowerCase().replaceAll('_','')}`)}</p>
        {currentContractEntry.kind===REPAIR_CONTRACT_KIND && renderWorkshopDurability(workshopDurabilityChange(currentContractEntry.quote))}
        <p>{translateWorkshopText('workshop.paidTotal',{cost:currentContractEntry.quote.costP})}</p>
        {currentContractEntry.quote.baseCostP!==undefined&&<small>{translateWorkshopText('workshop.costBreakdown',{
          base:currentContractEntry.quote.baseCostP,missing:currentContractEntry.quote.missingMaterialCostP!})}</small>}
        <small>{translateWorkshopText('workshop.readyAt',{time:new Date(currentContractEntry.readyAt*1000).toLocaleString(currentWorkshopLocale)})}</small>
        {currentContractEntry.status===WORKSHOP_CONTRACT_STATUS.ready&&<button class="compact" disabled={currentControlsDisabled} onClick={()=>void submitWorkshopContract(currentContractEntry.contractId)}>{translateWorkshopText('workshop.claim')}</button>}
      </li>)}</ul>
      {currentContractPage?.nextCursor&&<button class="secondary compact" disabled={currentControlsDisabled} onClick={()=>void loadWorkshopContents(currentContractKind,currentContractPage.nextCursor)}>{translateWorkshopText('workshop.next')}</button>}
      </div>
      <RefiningContractsPanel key={`${currentFacilityIdentifier}:${gameSessionClient.state?.generation}`}
        gameSessionClient={gameSessionClient} currentFacilityIdentifier={currentFacilityIdentifier}
        actionsAreDisabled={currentControlsDisabled}
        showCreate={currentWorkshopView===WORKSHOP_PANEL_VIEW.refining}
        showContracts={viewingRefiningContracts}/>
    </div>}
  </section>;
}

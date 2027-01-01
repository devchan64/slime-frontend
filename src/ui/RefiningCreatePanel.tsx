import {ApiError, isCommandOutcomeUncertain} from '../client/response';
import {PLAYER_RECORD_PATHS} from '../client/player-record-paths.mjs';
import {parseMainEventJournal, type JournalMaterialItem} from '../client/mainEventJournal';
import {guildDeliveryNeed} from '../client/guildTrade';
import {workshopSeasonTiming, workshopSeasonMessage} from './workshopSeasonTiming';
import {formatWorkshopDuration, MAX_WORKSHOP_QUANTITY, validWorkshopQuantity, workshopCitizenshipNotice, workshopQuoteBalance} from '../client/workshop';
import {validateRefiningCreation} from '../client/refining-validation.mjs';
import {refiningFacilityPaths} from '../client/workshop-paths.mjs';
import {captureFacilitySessionContext, matchesFacilitySessionContext} from '../client/facilitySessionContext';
import {ProcessingDetails} from './ProcessingDetails';
import {useEffect,useRef,useState} from 'preact/hooks';
import type {Client} from '../client/api';
import {parseRefiningCatalog,parseRefiningQuote,type RefiningCatalogData,type RefiningQuoteData} from '../client/refining';
import {LocalizedError,noticeText,type Notice} from '../client/notice';
import {useTranslation} from '../i18n';
import {SUPPORTED_INTERFACE_LOCALE} from '../i18n/supportedLocales';

const REFINING_STATE_CHANGED = 'workshop.refiningStateChanged';
const REFINING_RECIPE_MISMATCH = 'workshop.refiningRecipeMismatch';
const REFINING_CREATED_NOTICE = 'workshop.refiningCreated';
export function RefiningCreatePanel({gameSessionClient,currentFacilityIdentifier,actionsAreDisabled,onRefiningCreated,hidden=false}:{hidden?:boolean;gameSessionClient:Client;currentFacilityIdentifier:string;actionsAreDisabled:boolean;onRefiningCreated?:()=>void}){
 const {t:translateRefiningText,locale:currentRefiningLocale}=useTranslation();
 const [currentCatalogData,setCurrentCatalogData]=useState<RefiningCatalogData|null>(null);
 const [selectedRecipeIndex,setSelectedRecipeIndex]=useState(0);
 const [quantityInput,setQuantityInput]=useState('1');
 const requestedOutputQuantity = Number(quantityInput);
 const quantityValid = validWorkshopQuantity(requestedOutputQuantity);
 const [currentQuoteData,setCurrentQuoteData]=useState<RefiningQuoteData|null>(null);
 const [currentRequestNotice,setCurrentRequestNotice]=useState<Notice>('');
 const [currentRequestPending,setCurrentRequestPending]=useState(false);
 const [deliveryNeed,setDeliveryNeed] = useState<number | null | undefined>(undefined);
 const [inputNames,setInputNames] = useState<JournalMaterialItem['nameTranslations']>();
 const quoteButton=useRef<HTMLButtonElement>(null);
 const activePanelReference=useRef(false),pendingRequestReference=useRef(false);
 const currentCommandReference=useRef<{requestId:string;quote:RefiningQuoteData;submitted:boolean}|null>(null);
 const currentRefiningPaths = refiningFacilityPaths(currentFacilityIdentifier);
 const initialSessionReference = useRef(captureFacilitySessionContext(gameSessionClient));
 function matchesRefiningSession() {
   return activePanelReference.current && matchesFacilitySessionContext(gameSessionClient, initialSessionReference.current);
 }
 async function runRefiningRequest(currentRequestAction: () => Promise<void>) {
   if (actionsAreDisabled || pendingRequestReference.current || !matchesRefiningSession()) return;
   pendingRequestReference.current = true;
   setCurrentRequestPending(true);
   setCurrentRequestNotice('');
   try {
     await currentRequestAction();
   } catch (currentRequestError) {
     if (matchesRefiningSession()) {
       // 명시적으로 거절된 계약만 다시 편집한다. 응답 유실 시에는 기존 요청을 보존한다.
       if (currentCommandReference.current?.submitted && !isCommandOutcomeUncertain(currentRequestError)) {
         currentCommandReference.current.submitted = false;
         if (currentRequestError instanceof ApiError && currentRequestError.status === 409) {
           // 거절된 접수는 재전송하지 않고 현재 선택의 가격만 다시 확인한다.
           try {
             await requestRefiningQuote();
           } catch (quoteRefreshError) {
             if (matchesRefiningSession()) setCurrentRequestNotice(quoteRefreshError as Error);
             return;
           }
         }
       }
       if (matchesRefiningSession()) setCurrentRequestNotice(currentRequestError as Error);
     }
   } finally {
     pendingRequestReference.current = false;
     if (matchesRefiningSession()) setCurrentRequestPending(false);
   }
 }

 async function loadRefiningCatalog() {
   setCurrentCatalogData(null);
   clearRefiningQuote();
   const receivedCatalogData = parseRefiningCatalog(await gameSessionClient.request(currentRefiningPaths.catalog));
   if (!matchesRefiningSession()) return;
   if (receivedCatalogData.facilityId !== currentFacilityIdentifier) throw new Error('요청한 작업장과 가공 목록이 일치하지 않습니다.');
   setCurrentCatalogData(receivedCatalogData);
   setSelectedRecipeIndex(0);
 }

 // 의뢰 조회가 늦어져도 새 견적이나 다른 플레이어의 안내를 덮어쓰지 않는다.
 async function checkDeliveryNeed(data: RefiningQuoteData) {
   let required: number | null = null;
   let names: JournalMaterialItem['nameTranslations'] | undefined;
   try {
     const journal = parseMainEventJournal(await gameSessionClient.request(PLAYER_RECORD_PATHS.journal));
     // 견적은 수집품 ID만 주므로 같은 버전의 의뢰장에 있는 이름만 사용한다.
     if (journal.playerVersion === data.playerVersion) {
       names = journal.entries.flatMap(entry => entry.items)
         .find(item => item.itemId === data.quote.collectionId)?.nameTranslations;
     }
     required = guildDeliveryNeed(journal, {
       expectedVersion: data.playerVersion, materialId: data.quote.collectionId,
     }, data.quote.ownedQuantity);
   } catch {
     // 의뢰장을 읽지 못해도 견적은 그대로 사용할 수 있다.
   }
   if (matchesRefiningSession() && currentCommandReference.current?.quote === data) {
     setDeliveryNeed(required);
     setInputNames(names);
   }
 }

 async function requestRefiningQuote() {
   const currentRecipeEntry = currentCatalogData?.entries[selectedRecipeIndex];
   if (!currentRecipeEntry || !quantityValid) return;
   clearRefiningQuote();
   const currentQueryParameters = new URLSearchParams({
     collectionId: currentRecipeEntry.collectionId, grade: currentRecipeEntry.grade, quantity: String(requestedOutputQuantity),
   });
   const receivedQuoteData = parseRefiningQuote(await gameSessionClient.request(currentRefiningPaths.quote(currentQueryParameters)));
   if (!matchesRefiningSession()) return;
   if (receivedQuoteData.quote.collectionId !== currentRecipeEntry.collectionId
       || receivedQuoteData.quote.grade !== currentRecipeEntry.grade
       || receivedQuoteData.quote.outputQuantity !== requestedOutputQuantity) {
     throw new LocalizedError(REFINING_RECIPE_MISMATCH);
   }
   // 견적이 화면보다 앞서면 FP 회복 때 쓰는 전체 상태 조회로 한 번만 동기화한다.
   const before = gameSessionClient.state;
   if (before && receivedQuoteData.playerVersion > before.me.version) {
     await gameSessionClient.refreshFieldPoints(before);
     if (!matchesRefiningSession()) return;
   }
   if (receivedQuoteData.playerVersion !== gameSessionClient.state?.me.version) {
     throw new LocalizedError(REFINING_STATE_CHANGED);
   }
   setCurrentQuoteData(receivedQuoteData);
   currentCommandReference.current = {requestId: crypto.randomUUID(), quote: receivedQuoteData, submitted:false};
   // 재료가 부족한 견적도 납품분을 제외한 제작 수량을 제안하려면 의뢰장 확인이 필요하다.
   void checkDeliveryNeed(receivedQuoteData);
 }

 // 응답이 불명확하면 같은 요청 ID와 견적을 보존한다. 확정 뒤에는 목록만 다시 조회한다.
 async function createRefiningContract() {
   const currentSavedCommand = currentCommandReference.current;
   const originalPlayerState = gameSessionClient.state;
   if (!currentSavedCommand || !originalPlayerState) return;
   if (workshopCitizenshipNotice(originalPlayerState,currentSavedCommand.submitted)?.blocked) return;
   if (workshopSeasonTiming(gameSessionClient, currentSavedCommand.quote.quote.durationSeconds, currentSavedCommand.submitted)?.blocked) return;
   currentSavedCommand.submitted = true;
   const currentSavedQuote = currentSavedCommand.quote;
   const currentResponseData = await gameSessionClient.request(currentRefiningPaths.contracts, {
     requestId: currentSavedCommand.requestId, expectedVersion: currentSavedQuote.playerVersion,
     collectionId: currentSavedQuote.quote.collectionId, grade: currentSavedQuote.quote.grade,
     quantity: currentSavedQuote.quote.outputQuantity, quoteToken: currentSavedQuote.quoteToken,
   });
   if (!matchesRefiningSession()) return;
   validateRefiningCreation(currentResponseData, originalPlayerState, currentFacilityIdentifier, currentSavedQuote, currentSavedCommand.requestId);
   clearRefiningQuote();
   gameSessionClient.accept(currentResponseData.state);
   if (!matchesRefiningSession()) return;
   setCurrentRequestNotice({key: REFINING_CREATED_NOTICE});
   onRefiningCreated?.();
 }
 useEffect(()=>{activePanelReference.current=true;return()=>{activePanelReference.current=false;};},[]);
 const balance = currentQuoteData && workshopQuoteBalance(currentQuoteData.ownedCoins, currentQuoteData.quote.costP);
 const remaining = currentQuoteData ? currentQuoteData.quote.ownedQuantity - currentQuoteData.quote.inputQuantity : 0;
 const required = currentQuoteData?.playerVersion === gameSessionClient.state?.me.version ? deliveryNeed : null;
 const unitInput = currentCatalogData?.entries[selectedRecipeIndex]?.inputQuantity;
 const safeQuantity = currentQuoteData && required != null && required > remaining && unitInput
   ? Math.floor((currentQuoteData.quote.ownedQuantity - required) / unitInput) : 0;
 const seasonTiming = workshopSeasonTiming(gameSessionClient, currentQuoteData?.quote.durationSeconds, currentCommandReference.current?.submitted === true);
 const citizenshipNotice = workshopCitizenshipNotice(gameSessionClient.state,currentCommandReference.current?.submitted === true);
 const currentControlsDisabled=actionsAreDisabled||currentRequestPending;
 const awaitingReceipt = !!currentCommandReference.current?.submitted;
 const staleRefiningQuote = currentQuoteData && !awaitingReceipt && currentQuoteData.playerVersion !== gameSessionClient.state?.me.version;
 const editingDisabled = currentControlsDisabled || awaitingReceipt;
 function clearRefiningQuote(){setInputNames(undefined);setDeliveryNeed(undefined);setCurrentQuoteData(null);currentCommandReference.current=null;}
 return <section class="workshop-panel" hidden={hidden}>
  <h3>{translateRefiningText('workshop.refiningCreate')}</h3>
  <button class="secondary compact" disabled={editingDisabled} onClick={()=>void runRefiningRequest(loadRefiningCatalog)}>{translateRefiningText('workshop.refiningBrowse')}</button>
  {currentCatalogData&&!currentCatalogData.available&&<p>{translateRefiningText('workshop.refiningUnavailable')}</p>}
  {!!currentCatalogData?.entries.length&&<>
   <label>{translateRefiningText('workshop.refiningRecipe')}<select disabled={editingDisabled} value={selectedRecipeIndex} onChange={currentInputEvent=>{setSelectedRecipeIndex(Number(currentInputEvent.currentTarget.value));clearRefiningQuote();}}>
    {currentCatalogData.entries.map((currentRecipeEntry,currentRecipeIndex)=><option value={currentRecipeIndex}>{currentRecipeEntry.outputMaterial[currentRefiningLocale===SUPPORTED_INTERFACE_LOCALE.korean?'name':'englishName']}</option>)}
   </select></label>
   <ProcessingDetails currentProcessingQuote={currentCatalogData.entries[selectedRecipeIndex]}/>
   <label>{translateRefiningText('workshop.refiningQuantity')}
    <input type="number" min={1} max={MAX_WORKSHOP_QUANTITY} step={1} aria-invalid={!quantityValid}
      value={quantityInput} disabled={editingDisabled} onInput={event=>{
        setQuantityInput(event.currentTarget.value);
        clearRefiningQuote();
      }}/>
   </label>
   {!quantityValid && <p role="status" class="is-warning">{translateRefiningText('workshop.invalidQuantity',{max:MAX_WORKSHOP_QUANTITY})}</p>}
   <button ref={quoteButton} class="secondary compact" disabled={editingDisabled||!quantityValid} onClick={()=>void runRefiningRequest(requestRefiningQuote)}>{translateRefiningText('workshop.refiningQuote')}</button>
  </>}
  {currentQuoteData&&<div class="workshop-quote">
   {staleRefiningQuote && <p class="is-warning" role="status">{translateRefiningText('workshop.refreshRefiningQuote')}</p>}
   <strong>{currentQuoteData.quote.outputMaterial[currentRefiningLocale===SUPPORTED_INTERFACE_LOCALE.korean?'name':'englishName']} × {currentQuoteData.quote.outputQuantity}</strong>
   <p>{translateRefiningText(inputNames ? 'workshop.refiningNamedSummary' : 'workshop.refiningSummary',{
     ...(inputNames ? {name:inputNames[currentRefiningLocale]} : {}),
     input:currentQuoteData.quote.inputQuantity,owned:currentQuoteData.quote.ownedQuantity,cost:currentQuoteData.quote.costP,duration:formatWorkshopDuration(currentQuoteData.quote.durationSeconds, currentRefiningLocale)})}</p>
   <p role="status">{remaining < 0
     ? translateRefiningText('workshop.refiningShortfall',{count:-remaining})
     : translateRefiningText('workshop.refiningRemaining',{count:remaining})}</p>
   {required !== 0 && <p role="status" class={required && required > remaining ? 'is-warning' : undefined}>
     {required === undefined ? translateRefiningText('guild.checkingDelivery')
       : required === null ? translateRefiningText('workshop.deliveryUnknown')
       : remaining < 0 ? translateRefiningText('workshop.deliveryReserve', {required})
       : translateRefiningText(required > remaining ? 'workshop.deliveryRisk' : 'workshop.deliveryEnough', {required})}
   </p>}
   {safeQuantity > 0 && safeQuantity < requestedOutputQuantity && <button class="secondary compact"
     disabled={currentControlsDisabled || currentCommandReference.current?.submitted}
     onClick={() => {setQuantityInput(String(safeQuantity)); clearRefiningQuote(); quoteButton.current?.focus();}}>
     {translateRefiningText(required === 0 ? 'workshop.useAvailable' : 'workshop.keepDelivery',{count:safeQuantity})}
   </button>}
   {balance && <p>{translateRefiningText(balance.message, balance.values)}</p>}
   {seasonTiming && <p>{workshopSeasonMessage(seasonTiming,currentRefiningLocale,translateRefiningText)}</p>}
   {citizenshipNotice && <p role="status">{translateRefiningText(citizenshipNotice.message)}</p>}
   <p class="workshop-terms"><strong>{translateRefiningText('workshop.noCancel')}</strong> {translateRefiningText('workshop.collectionHelp')}</p>
   {awaitingReceipt && !currentRequestPending && <p role="status">{translateRefiningText('workshop.uncertain')}</p>}
   <div class="workshop-quote-actions">
    {!awaitingReceipt && <button type="button" class="secondary compact" disabled={currentRequestPending}
      onClick={() => {
        if (pendingRequestReference.current || currentCommandReference.current?.submitted) return;
        clearRefiningQuote();
        quoteButton.current?.focus();
      }}>{translateRefiningText('workshop.closeQuote')}</button>}
    <button class="compact" disabled={currentControlsDisabled||seasonTiming?.blocked||citizenshipNotice?.blocked||currentQuoteData.ownedCoins<currentQuoteData.quote.costP||currentQuoteData.quote.ownedQuantity<currentQuoteData.quote.inputQuantity} onClick={()=>void runRefiningRequest(createRefiningContract)}>{translateRefiningText('workshop.refiningSubmit')}</button>
   </div>
  </div>}
  {currentRequestPending&&<p role="status">{translateRefiningText('workshop.pending')}</p>}
  {currentRequestNotice&&<p role={currentRequestNotice instanceof Error ? 'alert' : 'status'}>
    {noticeText(currentRequestNotice,currentRefiningLocale,translateRefiningText)}
    {currentQuoteData && currentRequestNotice instanceof ApiError && currentRequestNotice.status===409 &&
      <> {translateRefiningText('workshop.refiningQuoteUpdated')}</>}
  </p>}
 </section>;
}

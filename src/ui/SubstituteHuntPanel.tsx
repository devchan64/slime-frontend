import {ConfirmationButton} from './ConfirmationButton';
import {useEffect,useRef,useState} from 'preact/hooks';
import type {Client} from '../client/api';
import {HUNT_COST_PENDING,SUBSTITUTE_HUNT_CATALOG_PATH,parseSubstituteHuntCatalog,type SubstituteHuntCatalog,type SubstituteHuntReceipt} from '../client/substituteHunt';
import {currentHuntSessionIdentity,getSubstituteHuntCommand} from '../client/substituteHuntCommand';
import {noticeText,type Notice} from '../client/notice';
import {useTranslation} from '../i18n';
const SUBSTITUTE_HUNT_PAGE_SIZE=10;
const HUNT_PROGRESS_DELAY_MS = 300;
const HUNT_CONFIRMATION_FP = 10;
const HUNT_UNAVAILABLE_LABELS:Record<string,string>={[HUNT_COST_PENDING]:'hunts.costPending',INVALID_STATE:'hunts.invalidState',FIRST_HUNT_REQUIRED:'hunts.firstRequired',INSUFFICIENT_FP:'hunts.fpRequired'};
export function SubstituteHuntPanel({gameSessionClient,actionsAreDisabled,isHuntPanelActive=true}:{gameSessionClient:Client;actionsAreDisabled:boolean;isHuntPanelActive?:boolean}){
 const {t:translateHuntText,locale:currentHuntLocale}=useTranslation();
 const [currentHuntCatalog,setCurrentHuntCatalog]=useState<SubstituteHuntCatalog|null>(null);
 const [currentTargetPage,setCurrentTargetPage]=useState(0);
 const [currentHuntNotice,setCurrentHuntNotice]=useState<Notice>('');
 const [currentCatalogNotice,setCurrentCatalogNotice]=useState<Notice>('');
 const [currentHuntReceipt,setCurrentHuntReceipt]=useState<SubstituteHuntReceipt|null>(null);
 const [currentRequestPending,setCurrentRequestPending]=useState(false);
 const [showHuntProgress,setShowHuntProgress]=useState(false);
 const currentMountedReference=useRef(true);
 const currentBusyReference=useRef(false);
 const currentSessionReference=useRef(currentHuntSessionIdentity(gameSessionClient));
 const currentHuntController=getSubstituteHuntCommand(gameSessionClient);
 function matchesHuntSession(){return currentMountedReference.current&&currentSessionReference.current===currentHuntSessionIdentity(gameSessionClient);}
 async function loadHuntCatalog(afterCompletedHunt = false){
  if (currentBusyReference.current || !matchesHuntSession()) return;
  currentBusyReference.current=true;setCurrentRequestPending(true);setCurrentCatalogNotice('');
  try {
    const receivedHuntCatalog = parseSubstituteHuntCatalog(await gameSessionClient.request(SUBSTITUTE_HUNT_CATALOG_PATH));
    if (!matchesHuntSession()) return;
    if (receivedHuntCatalog.playerVersion < gameSessionClient.state!.me.version) {
      setCurrentHuntCatalog(null);
      throw new Error('사냥 목록이 현재 상태보다 오래되었습니다. 다시 조회하세요.');
    }
    setCurrentHuntCatalog(receivedHuntCatalog);
    const lastPageIndex = Math.max(0, Math.ceil(receivedHuntCatalog.encounters.length / SUBSTITUTE_HUNT_PAGE_SIZE) - 1);
    if (currentTargetPage > lastPageIndex) setCurrentTargetPage(lastPageIndex);
  }
  catch(currentRequestError){
    if(matchesHuntSession()){
      if(afterCompletedHunt) setCurrentHuntCatalog(null);
      setCurrentCatalogNotice(currentRequestError as Error);
    }
  }
  finally{currentBusyReference.current=false;if(matchesHuntSession())setCurrentRequestPending(false);}
 }
 async function executeHuntSelection(currentEncounterIdentifier:string){
  if(actionsAreDisabled||currentBusyReference.current||!matchesHuntSession()||(!currentHuntCatalog&&!currentHuntController.pendingHuntRequest))return;
  if (!currentHuntController.pendingHuntRequest &&
      !currentHuntCatalog?.encounters.some(entry => entry.encounterId === currentEncounterIdentifier && entry.available)) return;
  currentBusyReference.current=true;setCurrentRequestPending(true);setCurrentHuntNotice('');setCurrentCatalogNotice('');setCurrentHuntReceipt(null);
  try{
   const currentCommandReceipt=await currentHuntController.executeHuntCommand(currentEncounterIdentifier,currentHuntCatalog?.playerVersion??currentHuntController.pendingHuntRequest!.expectedVersion);
   // 결제 후 재조회 동안 현재 행을 잠근 채 유지해 스크롤 위치가 바뀌지 않게 한다.
   if(matchesHuntSession()) setCurrentHuntReceipt(currentCommandReceipt);
  }catch(currentRequestError){if(matchesHuntSession()){setCurrentHuntNotice(currentRequestError as Error);setCurrentHuntCatalog(null);}}
  finally{
   currentBusyReference.current=false;
   if(matchesHuntSession()){
    if(currentHuntController.pendingHuntRequest) setCurrentRequestPending(false);
    else void loadHuntCatalog(true);
   }
  }
 }
 useEffect(()=>()=>{currentMountedReference.current=false;},[]);
 // 짧은 요청마다 FP 표시가 처리 문구로 바뀌지 않게 한다. 입력 잠금은 즉시 적용한다.
 useEffect(()=>{
  if (!currentRequestPending) {
   setShowHuntProgress(false);
   return;
  }
  const progressDelayTimer = setTimeout(()=>setShowHuntProgress(true), HUNT_PROGRESS_DELAY_MS);
  return ()=>clearTimeout(progressDelayTimer);
 },[currentRequestPending]);
 useEffect(()=>{if(isHuntPanelActive)void loadHuntCatalog();},[isHuntPanelActive]);
 const currentTargetPageCount=Math.max(1,Math.ceil((currentHuntCatalog?.encounters.length??0)/SUBSTITUTE_HUNT_PAGE_SIZE));
 const displayedTargetPageIndex=Math.min(currentTargetPage,currentTargetPageCount-1);
 return <section aria-label={translateHuntText('hunts.substituteTitle')}>
  <h3>{translateHuntText('hunts.substituteTitle')}</h3><p>{translateHuntText('hunts.substituteHelp')}</p>
  <button class="secondary compact" disabled={currentRequestPending||actionsAreDisabled} onClick={()=>void loadHuntCatalog()}>{translateHuntText('hunts.refreshTargets')}</button>
  {(currentRequestPending || currentHuntCatalog) && <p role="status">
    {!currentHuntCatalog || (currentRequestPending && showHuntProgress) ? translateHuntText('hunts.processing')
      : translateHuntText('hunts.fpBalance',{amount:currentHuntCatalog.fp})}
  </p>}
  {currentCatalogNotice&&<p role="alert">{noticeText(currentCatalogNotice,currentHuntLocale,translateHuntText)}</p>}
  {currentHuntNotice&&<p role="alert">{noticeText(currentHuntNotice,currentHuntLocale,translateHuntText)}</p>}
  {!currentRequestPending&&currentHuntController.pendingHuntRequest&&<p>{translateHuntText('hunts.uncertain')} <button disabled={currentRequestPending||actionsAreDisabled} onClick={()=>void executeHuntSelection(currentHuntController.pendingHuntRequest!.encounterId)}>{translateHuntText('hunts.retry')}</button></p>}
  {currentHuntCatalog&&<>{currentTargetPageCount>1&&<nav class="record-page-navigation" aria-label={translateHuntText('hunts.targetPagination')}>
   <button class="secondary" disabled={currentRequestPending||displayedTargetPageIndex===0} onClick={()=>setCurrentTargetPage(displayedTargetPageIndex-1)}>{translateHuntText('hunts.previous')}</button>
   <span role="status">{translateHuntText('hunts.targetPageNumber',{page:displayedTargetPageIndex+1,total:currentTargetPageCount})}</span>
   <button class="secondary" disabled={currentRequestPending||displayedTargetPageIndex+1>=currentTargetPageCount} onClick={()=>setCurrentTargetPage(displayedTargetPageIndex+1)}>{translateHuntText('hunts.next')}</button>
  </nav>}<ul class="bag-items">{currentHuntCatalog.encounters.slice(displayedTargetPageIndex*SUBSTITUTE_HUNT_PAGE_SIZE,(displayedTargetPageIndex+1)*SUBSTITUTE_HUNT_PAGE_SIZE).map(currentEncounterEntry=><li key={currentEncounterEntry.encounterId}>
   <strong>{currentEncounterEntry.nameTranslations[currentHuntLocale]} × {currentEncounterEntry.enemyCount}</strong><p>{translateHuntText('hunts.fpCost',{amount:currentEncounterEntry.fpCost})}</p>
   {currentEncounterEntry.unavailableReason&&<p>{translateHuntText(HUNT_UNAVAILABLE_LABELS[currentEncounterEntry.unavailableReason])}</p>}
   {currentEncounterEntry.available && (currentEncounterEntry.fpCost >= HUNT_CONFIRMATION_FP || currentEncounterEntry.fpCost >= currentHuntCatalog.fp)
    ? <ConfirmationButton key={currentHuntCatalog.playerVersion}
        label={translateHuntText('hunts.execute')}
        description={translateHuntText('hunts.confirmSpend',{target:currentEncounterEntry.nameTranslations[currentHuntLocale],
          cost:currentEncounterEntry.fpCost,remaining:currentHuntCatalog.fp-currentEncounterEntry.fpCost})}
        disabled={actionsAreDisabled||!isHuntPanelActive||currentRequestPending||!!currentHuntController.pendingHuntRequest}
        onConfirm={()=>void executeHuntSelection(currentEncounterEntry.encounterId)}/>
    : <button data-hunt-encounter={currentEncounterEntry.encounterId} disabled={actionsAreDisabled||currentRequestPending||!!currentHuntController.pendingHuntRequest||!currentEncounterEntry.available} onClick={()=>void executeHuntSelection(currentEncounterEntry.encounterId)}>{translateHuntText('hunts.execute')}</button>}
  </li>)}</ul></>}
  {currentHuntReceipt&&<div role="status"><p>{translateHuntText('hunts.completed',{amount:currentHuntReceipt.substituteHunt.fpConsumed})}</p>{currentHuntReceipt.substituteHunt.materials.length?<ul>{currentHuntReceipt.substituteHunt.materials.map(currentMaterialEntry=><li key={currentMaterialEntry.materialId}>{gameSessionClient.state?.me.bag?.items.find(currentBagEntry=>currentBagEntry.id===currentMaterialEntry.materialId)?.nameTranslations[currentHuntLocale]??currentMaterialEntry.materialId} × {currentMaterialEntry.quantity}</li>)}</ul>:<p>{translateHuntText('hunts.emptyDrop')}</p>}</div>}
 </section>;
}

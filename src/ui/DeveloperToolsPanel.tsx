import {garamStep} from '../client/garamStep';
import {STORY_PLAYBACK_STATUS, STORY_PROGRESS_STAGE} from '../client/story-playback.mjs';
import {
  DEVELOPER_ADJUSTMENT_PATH, DEVELOPER_ITEM_CATEGORY, DEVELOPER_ADJUSTMENT_OPERATION, matchesDeveloperReceipt,
  type DeveloperAssetName, type DeveloperAdjustmentPayload, type DeveloperReceiptRecord,
} from '../client/developer-adjustment.mjs';
import {FIELD_MODE, GAME_STATE_PATH} from '../client/travelContract';
import {PLAYER_GAME_MODE} from '../client/gameContract';
import {INITIAL_STORY_SEASON, SAENYEOK_SEASON} from '../client/worldSeriesContract';
import {ConfirmationButton} from './ConfirmationButton';
import {confirmedSpVersion} from '../client/developerSkillPoints';
import {isHealthFull} from '../client/health-state.mjs';
import type {ComponentChildren} from 'preact';
import {DeveloperResetPanel} from './DeveloperResetPanel';
import {useEffect,useRef,useState} from 'preact/hooks';
import type {Client} from '../client/api';
import {DEVELOPER_MAP_PATH} from '../client/gameContract';
import {ApiError, isCommandOutcomeUncertain} from '../client/response';
import {noticeText,type Notice} from '../client/notice';
import {useTranslation} from '../i18n';
const DEVELOPER_SELF_SCOPE = 'SELF';
const SKILL_CARD_CATEGORY = 'skill_card';


type DeveloperItemRecord = {category:string;itemId:string;quantity:number;batchId?:string;itemLevel?:number;instanceId?:string;instanceVersion?:number;removable?:boolean;cityId?:string;issuerId?:string;expiresAt?:number};
type DeveloperCatalogEntry = {category:string;itemId:string;nameTranslations:{ko:string;en:string};itemLevels?:number[];supportedOperations:('ADD'|'REMOVE')[]};
type DeveloperInventoryRecord = {playerId:string;version:number;items:DeveloperItemRecord[];balances:Record<DeveloperAssetName,number>};
const DEVELOPER_ITEM_ASSET = 'ITEM';
const HEALTH_HISTORY_KIND = {set:'developer-health', restore:'developer-restore-health'} as const;
const DEVELOPER_HISTORY_PATH = DEVELOPER_ADJUSTMENT_PATH+'?includeHealth=true';
type DeveloperHistoryEntry = DeveloperReceiptRecord | {
  requestId:string; playerId:string; after:number; kind:typeof HEALTH_HISTORY_KIND[keyof typeof HEALTH_HISTORY_KIND];
};
const allowedHealthModes = new Set<string>([FIELD_MODE, PLAYER_GAME_MODE.away]);
const singleItemCategories = new Set<string>([
  DEVELOPER_ITEM_CATEGORY.skillCard, DEVELOPER_ITEM_CATEGORY.equipment, DEVELOPER_ITEM_CATEGORY.permit,
]);
const DEVELOPER_API_PATH = {
  capabilities: '/v1/developer/capabilities',
  catalog: '/v1/developer/catalog',
  health: '/v1/developer/health',
  inventory: '/v1/developer/inventory',
  ...DEVELOPER_MAP_PATH,
  maps: '/v1/developer/maps',
  nickname: '/v1/developer/nickname',
  fillFieldPoints: '/v1/developer/fill-field-points',
  restoreHealth: '/v1/developer/restore-health',
  repairEquipment: '/v1/developer/repair-equipment',
  registerGaramClear: '/v1/developer/garam-clear',
  storyReplay: '/v1/developer/story-replay',
  storyReset: '/v1/developer/story-reset',
  storyScenes: '/v1/developer/story-scenes',
} as const;
const STORY_SEEK = 'SEEK';
type ReviewOption = {startBeatIndex?:number; sceneId:string; fact:string; default:string; value:string};
const SKILL_POINTS='SP';
const DEVELOPER_ASSET_NAMES:DeveloperAssetName[]=['CP','SP','P'];

const REGION_STORY = {garam: 'garam', trace: 'trace'} as const;
type RegionStory = typeof REGION_STORY[keyof typeof REGION_STORY];
type DeveloperMapEntry = {storyId: string; mapId: string; nameTranslations: {ko: string; en: string}};

function isValidMapCatalog(receivedMapEntries: unknown): receivedMapEntries is DeveloperMapEntry[] {
  return Array.isArray(receivedMapEntries) && receivedMapEntries.every(currentMapEntry =>
    typeof currentMapEntry?.storyId === 'string' && currentMapEntry.storyId.trim().length > 0 && typeof currentMapEntry?.mapId === 'string' && typeof currentMapEntry.nameTranslations?.ko === 'string' &&
    typeof currentMapEntry.nameTranslations?.en === 'string');
}

export function DeveloperToolsPanel({onFieldPointsFilled,gameSessionClient,actionsAreDisabled,children,onAccessVerified,onStoryRestarted,onStoryReviewChanged}:{onFieldPointsFilled?:()=>void;onStoryReviewChanged?:(active:boolean,previouslyActive:boolean)=>void;onStoryRestarted?:(generation:number)=>void;onAccessVerified?:()=>void;children?:ComponentChildren;gameSessionClient:Client;actionsAreDisabled:boolean}){
 const {t:translateDeveloperText,locale:currentDisplayLocale}=useTranslation();
 const [canFillFieldPoints,setCanFillFieldPoints]=useState(false);
 const [repairCount,setRepairCount]=useState<number|null>(null);
 const [lastFpFill,setLastFpFill]=useState<{before:number;after:number}|null>(null);
 const [requestedHp,setRequestedHp]=useState('');
 const [requestedNickname,setRequestedNickname]=useState('');
 const [currentStorySceneEntries,setCurrentStorySceneEntries]=useState<{sceneId:string;title:string;reviewOptions?:ReviewOption[];steps?:{beatIndex:number;label:string;slot?:string|null}[]}[]>([]);
 const [currentCompletedStoryScenes,setCurrentCompletedStoryScenes]=useState<string[]>([]);
 const [currentStoryReplayActive,setCurrentStoryReplayActive]=useState(false);
 const [currentReplaySceneId,setCurrentReplaySceneId]=useState('');
 const [reviewStep,setReviewStep]=useState(0);
 const [reviewFact,setReviewFact]=useState('');
 const selectedScene=currentStorySceneEntries.find(entry=>entry.sceneId===currentReplaySceneId);
 const selectedReviewOption=currentStoryReplayActive
  ? selectedScene?.reviewOptions?.find(option=>option.fact===reviewFact) : undefined;
 const supportsSeek=currentStorySceneEntries.some(entry=>entry.steps?.length);
 const storyPosition=gameSessionClient.state?.me.storyPrologue;
 const [currentMapEntries,setCurrentMapEntries]=useState<DeveloperMapEntry[]>([]);
 const [regionStory,setRegionStory]=useState<RegionStory>(REGION_STORY.garam);
 const [traceStarter,setTraceStarter]=useState<Array<{ko:string,en:string}>>([]);
 const [returnMap,setReturnMap]=useState('');
 const regionMaps=currentMapEntries.filter(entry=>entry.storyId===regionStory);
 const [currentSelectedMap,setCurrentSelectedMap]=useState('');
 const [currentResetPending,setCurrentResetPending]=useState(false);
 const [canResetPlayer,setCanResetPlayer]=useState(false);
 const [currentAccessAllowed,setCurrentAccessAllowed]=useState(false);
 const [currentPanelOpened,setCurrentPanelOpened]=useState(false);
 const [currentInventoryRecord,setCurrentInventoryRecord]=useState<DeveloperInventoryRecord|null>(null);
 const [currentHistoryEntries,setCurrentHistoryEntries]=useState<DeveloperHistoryEntry[]>([]);
 const [currentHistoryCursor,setCurrentHistoryCursor]=useState<string|null>(null);
 const [currentSelectedAsset,setCurrentSelectedAsset]=useState<DeveloperAssetName>('CP');
 const [currentCatalogEntries,setCurrentCatalogEntries]=useState<DeveloperCatalogEntry[]>([]);
 const [currentSelectedItem,setCurrentSelectedItem]=useState('');
 const [currentSelectedLevel,setCurrentSelectedLevel]=useState(1);
 const [currentSelectedInstance,setCurrentSelectedInstance]=useState('');
 const [currentPermitIssuers,setCurrentPermitIssuers]=useState<{cityId:string;issuerId:string}[]>([]);
 const [currentSelectedCity,setCurrentSelectedCity]=useState('');
 const [currentSelectedIssuer,setCurrentSelectedIssuer]=useState('');
 const [currentItemSearch,setCurrentItemSearch]=useState('');
 const [currentItemMode,setCurrentItemMode]=useState(false);
 const [currentQuantityInput,setCurrentQuantityInput]=useState('1');
 const [currentOperationKind,setCurrentOperationKind]=useState<'ADD'|'REMOVE'>('ADD');
 const [currentRequestBusy,setCurrentRequestBusy]=useState(false);
 const [currentRequestUncertain,setCurrentRequestUncertain]=useState(false);
 const [mapNotice,setMapNotice]=useState<Notice>('');
 const worldCharacter=gameSessionClient.state?.me.openWorldOnly === true;
 const [currentNoticeMessage,setCurrentNoticeMessage]=useState<Notice>('');
 const [currentConfirmationOpen,setCurrentConfirmationOpen]=useState(false);
 const currentConfirmationDialog=useRef<HTMLDialogElement>(null);
 const currentApplyButton=useRef<HTMLButtonElement>(null);
 useEffect(()=>{if(currentConfirmationOpen)currentConfirmationDialog.current?.showModal();else currentConfirmationDialog.current?.close();},[currentConfirmationOpen]);
 function closeDeveloperConfirmation(){setCurrentConfirmationOpen(false);currentApplyButton.current?.focus();}
 const currentActiveReference=useRef(false);
 const currentBusyReference=useRef(false);
 const currentPendingAdjustment=useRef<{payload:DeveloperAdjustmentPayload;receipt?:DeveloperReceiptRecord}|null>(null);
 const currentOwnerContext=useRef({owner:gameSessionClient.tokens?.user_id,playerId:gameSessionClient.state?.me.id,generation:gameSessionClient.state?.generation,epoch:gameSessionClient.state?.epoch});
 const matchesCurrentDeveloperSession=()=>currentActiveReference.current&&gameSessionClient.tokens?.user_id===currentOwnerContext.current.owner
  &&gameSessionClient.state?.me.id===currentOwnerContext.current.playerId&&gameSessionClient.state?.generation===currentOwnerContext.current.generation
  &&gameSessionClient.state?.epoch===currentOwnerContext.current.epoch;
 async function loadStoryScenes(){
  try {
   const currentStorySceneCatalog=await gameSessionClient.request(DEVELOPER_API_PATH.storyScenes);
   if(!matchesCurrentDeveloperSession())return;
   if(typeof currentStorySceneCatalog.replayActive!=='boolean'||!Array.isArray(currentStorySceneCatalog.completedScenes)||currentStorySceneCatalog.completedScenes.some((currentSceneId:unknown)=>typeof currentSceneId!=='string')||!Array.isArray(currentStorySceneCatalog.entries)||currentStorySceneCatalog.entries.some((currentSceneEntry:{sceneId:string;title:string})=>typeof currentSceneEntry.sceneId!=='string'||typeof currentSceneEntry.title!=='string'))throw new Error(translateDeveloperText('app.developerInvalid'));
   setCurrentStorySceneEntries(currentStorySceneCatalog.entries);
   setCurrentCompletedStoryScenes(currentStorySceneCatalog.completedScenes);
   setCurrentStoryReplayActive(currentStorySceneCatalog.replayActive);
  } catch {
   // 이전 서버에서는 새 목록이 없어도 기존 관리자 기능은 계속 이용한다.
   if(!matchesCurrentDeveloperSession())return;
   setCurrentStorySceneEntries([]);
  }
 }
 async function loadDeveloperPanelData(currentNextCursor?:string){
  // 맵과 아이템 목록의 형식이 바뀌어도 장면 검수는 독립적으로 사용할 수 있다.
  await loadStoryScenes();
  if(!matchesCurrentDeveloperSession())return;
  const currentInventory=await gameSessionClient.request(DEVELOPER_API_PATH.inventory);
  if(!matchesCurrentDeveloperSession())return;
  if(currentInventory.playerId!==currentOwnerContext.current.playerId||!Number.isSafeInteger(currentInventory.version)
   ||!Array.isArray(currentInventory.items)||currentInventory.items.some((currentItemEntry:DeveloperItemRecord)=>typeof currentItemEntry.category!=='string'||typeof currentItemEntry.itemId!=='string'||!Number.isSafeInteger(currentItemEntry.quantity)||currentItemEntry.quantity<1||(currentItemEntry.category===DEVELOPER_ITEM_CATEGORY.batch&&(typeof currentItemEntry.batchId!=='string'||![1,2].includes(currentItemEntry.itemLevel!)))||(currentItemEntry.category===DEVELOPER_ITEM_CATEGORY.permit&&(typeof currentItemEntry.instanceId!=='string'||typeof currentItemEntry.cityId!=='string'||!Number.isFinite(currentItemEntry.expiresAt))))
   ||!DEVELOPER_ASSET_NAMES.every(currentAssetName=>Number.isSafeInteger(currentInventory.balances?.[currentAssetName])&&currentInventory.balances[currentAssetName]>=0))throw new Error(translateDeveloperText('app.developerInvalid'));
  const currentCatalog=await gameSessionClient.request(DEVELOPER_API_PATH.catalog);
  if(!matchesCurrentDeveloperSession())return;
  if(currentCatalog.accountId!==currentOwnerContext.current.owner||currentCatalog.targetScope!==DEVELOPER_SELF_SCOPE||!Array.isArray(currentCatalog.entries)
   ||currentCatalog.entries.some((currentItemEntry:DeveloperCatalogEntry)=>typeof currentItemEntry.category!=='string'||typeof currentItemEntry.itemId!=='string'
    ||typeof currentItemEntry.nameTranslations?.ko!=='string'||typeof currentItemEntry.nameTranslations?.en!=='string'||!Array.isArray(currentItemEntry.supportedOperations)
    ||currentItemEntry.supportedOperations.some(currentOperationName=>!['ADD','REMOVE'].includes(currentOperationName))))throw new Error(translateDeveloperText('app.developerInvalid'));
  if(!Array.isArray(currentCatalog.permitIssuers)||currentCatalog.permitIssuers.some((currentIssuerEntry:{cityId:string;issuerId:string})=>typeof currentIssuerEntry.cityId!=='string'||typeof currentIssuerEntry.issuerId!=='string'))throw new Error(translateDeveloperText('app.developerInvalid'));
  setCurrentPermitIssuers(currentCatalog.permitIssuers);
  if(!Array.isArray(currentCatalog.productionRecipes)||currentCatalog.productionRecipes.some((currentRecipeEntry:DeveloperCatalogEntry)=>typeof currentRecipeEntry.itemId!=='string'||typeof currentRecipeEntry.nameTranslations?.ko!=='string'||typeof currentRecipeEntry.nameTranslations?.en!=='string'||!Array.isArray(currentRecipeEntry.itemLevels)||!currentRecipeEntry.itemLevels.length||currentRecipeEntry.itemLevels.some(currentLevelValue=>![1,2].includes(currentLevelValue))))throw new Error(translateDeveloperText('app.developerInvalid'));
  setCurrentCatalogEntries([...currentCatalog.entries,...currentCatalog.productionRecipes.map((currentRecipeEntry:DeveloperCatalogEntry)=>({...currentRecipeEntry,category:DEVELOPER_ITEM_CATEGORY.batch,supportedOperations:['ADD','REMOVE']}))]);
  const currentMapCatalog=await gameSessionClient.request(DEVELOPER_API_PATH.maps);
  if(!matchesCurrentDeveloperSession())return;
  if (!isValidMapCatalog(currentMapCatalog.entries)) throw new Error(translateDeveloperText('app.developerInvalid'));
  setCurrentMapEntries(currentMapCatalog.entries);
  const currentRegion = Object.values(REGION_STORY).find(id => id === currentMapCatalog.currentStory);
  setRegionStory(currentRegion ?? REGION_STORY.garam);
  setCurrentSelectedMap('');
  setTraceStarter(currentMapCatalog.traceStarterEquipment ?? []);
  setReturnMap(currentMapCatalog.returnMap ?? '');
  const currentHistory=await gameSessionClient.request(DEVELOPER_HISTORY_PATH+(currentNextCursor?'&after='+encodeURIComponent(currentNextCursor):''));
  if(!matchesCurrentDeveloperSession())return;
  if(currentHistory.playerId!==currentOwnerContext.current.playerId||!Array.isArray(currentHistory.entries)
   ||currentHistory.entries.some((entry:DeveloperHistoryEntry)=>{
    if(!entry || entry.playerId!==currentOwnerContext.current.playerId || typeof entry.requestId!=='string' ||
       !Number.isSafeInteger(entry.after))return true;
    if(!('asset' in entry))return entry.after<0 || !Object.values(HEALTH_HISTORY_KIND).includes(entry.kind);
    return !Number.isSafeInteger(entry.before) || (!(DEVELOPER_ASSET_NAMES as string[]).includes(entry.asset) &&
      !(entry.asset===DEVELOPER_ITEM_ASSET && typeof entry.category==='string' && typeof entry.itemId==='string'));
   })
   ||(currentHistory.nextCursor!==null&&typeof currentHistory.nextCursor!=='string'))throw new Error(translateDeveloperText('app.developerInvalid'));
  setCurrentInventoryRecord(currentInventory);setCurrentHistoryEntries(currentHistory.entries);setCurrentHistoryCursor(currentHistory.nextCursor);
 }
 async function runDeveloperPanelAction(currentPanelAction:()=>Promise<void>,reportError:(notice:Notice)=>void=setCurrentNoticeMessage){
  if(currentBusyReference.current||!matchesCurrentDeveloperSession())return;
  currentBusyReference.current=true;setCurrentRequestBusy(true);setCurrentNoticeMessage('');
  setRepairCount(null);
  try{await currentPanelAction();}catch(currentActionError){if(matchesCurrentDeveloperSession())reportError(currentActionError as Error);}
  finally{currentBusyReference.current=false;if(matchesCurrentDeveloperSession())setCurrentRequestBusy(false);}
 }
 useEffect(()=>{
  currentActiveReference.current=true;
  void gameSessionClient.request(DEVELOPER_API_PATH.capabilities).then(currentCapabilities=>{
   if(matchesCurrentDeveloperSession()&&currentCapabilities.accountId===currentOwnerContext.current.owner&&currentCapabilities.targetScope===DEVELOPER_SELF_SCOPE){
    setCanFillFieldPoints(currentCapabilities.fillFieldPoints===true);
    setCanResetPlayer(currentCapabilities.playerReset!==false);
    setCurrentAccessAllowed(true);
    onAccessVerified?.();
   }
  }).catch(currentAccessError=>{if(matchesCurrentDeveloperSession()&&(!(currentAccessError instanceof ApiError)||![403,404].includes(currentAccessError.status)))setCurrentNoticeMessage(currentAccessError as Error);});
  return()=>{currentActiveReference.current=false;};
 },[]);
 const currentQuantityValue=Number(currentQuantityInput);
 const currentQuantityValid=/^[1-9][0-9]*$/.test(currentQuantityInput)&&Number.isSafeInteger(currentQuantityValue)&&currentQuantityValue<=1000000000;
 const searchTerm = currentItemSearch.trim().toLowerCase();
 const matchingItems = currentItemMode ? currentCatalogEntries.filter(entry =>
   entry.supportedOperations.length > 0 &&
   [entry.itemId, entry.nameTranslations[currentDisplayLocale], entry.category].join(' ').toLowerCase().includes(searchTerm)
 ) : [];
 function searchItems(query: string) {
   setCurrentItemSearch(query);
   setCurrentSelectedItem('');
   setCurrentSelectedInstance('');
 }
 const currentSelectedDefinition=currentCatalogEntries.find(currentItemEntry=>currentItemEntry.category+':'+currentItemEntry.itemId===currentSelectedItem);
 const currentBatchMode=currentItemMode&&currentSelectedDefinition?.category===DEVELOPER_ITEM_CATEGORY.batch;
 const currentOwnedBatches=currentInventoryRecord?.items.filter(currentItemEntry=>currentItemEntry.category===DEVELOPER_ITEM_CATEGORY.batch&&currentItemEntry.itemId===currentSelectedDefinition?.itemId)??[];
 const currentSelectedBatch=currentOwnedBatches.find(currentItemEntry=>currentItemEntry.batchId===currentSelectedInstance);
 const currentPermitMode=currentItemMode&&currentSelectedDefinition?.category===DEVELOPER_ITEM_CATEGORY.permit;
 const currentOwnedPermits=currentInventoryRecord?.items.filter(currentItemEntry=>currentItemEntry.category===DEVELOPER_ITEM_CATEGORY.permit)??[];
 const currentSelectedPermit=currentOwnedPermits.find(currentItemEntry=>currentItemEntry.instanceId===currentSelectedInstance);
 const currentPermitIssuer=currentPermitIssuers.find(currentIssuerEntry=>currentIssuerEntry.cityId===currentSelectedCity&&currentIssuerEntry.issuerId===currentSelectedIssuer);
 const currentEquipmentMode=currentItemMode&&currentSelectedDefinition?.category===DEVELOPER_ITEM_CATEGORY.equipment;
 const currentOwnedEquipment=currentInventoryRecord?.items.filter(currentItemEntry=>currentItemEntry.category===DEVELOPER_ITEM_CATEGORY.equipment&&currentItemEntry.itemId===currentSelectedDefinition?.itemId)??[];
 const currentSelectedEquipment=currentOwnedEquipment.find(currentItemEntry=>currentItemEntry.instanceId===currentSelectedInstance);
 const currentItemSupported=!!currentSelectedDefinition?.supportedOperations.includes(currentOperationKind)
  &&(!singleItemCategories.has(currentSelectedDefinition.category)||currentQuantityValue===1)
  &&(!currentEquipmentMode||currentOperationKind===DEVELOPER_ADJUSTMENT_OPERATION.add||currentSelectedEquipment?.removable===true)
  &&(!currentBatchMode||(currentOperationKind===DEVELOPER_ADJUSTMENT_OPERATION.add?currentSelectedDefinition.itemLevels?.includes(currentSelectedLevel):!!currentSelectedBatch))
  &&(!currentPermitMode||(currentOperationKind===DEVELOPER_ADJUSTMENT_OPERATION.add?!!currentPermitIssuer:!!currentSelectedPermit));
 const currentSelectedLabel=currentItemMode&&currentSelectedDefinition?currentSelectedDefinition.nameTranslations[currentDisplayLocale]+' ('+currentSelectedDefinition.itemId+')':currentSelectedAsset;
 const currentBalanceValue=currentBatchMode?(currentOperationKind===DEVELOPER_ADJUSTMENT_OPERATION.remove?currentSelectedBatch?.quantity??0:0):currentPermitMode?(currentOperationKind===DEVELOPER_ADJUSTMENT_OPERATION.remove&&currentSelectedPermit?1:0):currentEquipmentMode?(currentOperationKind===DEVELOPER_ADJUSTMENT_OPERATION.remove&&currentSelectedEquipment?1:0):(currentItemMode?currentInventoryRecord?.items.find(currentItemEntry=>currentItemEntry.category+':'+currentItemEntry.itemId===currentSelectedItem)?.quantity:currentInventoryRecord?.balances[currentSelectedAsset])??0;
 const currentProjectedBalance=currentBalanceValue+(currentOperationKind===DEVELOPER_ADJUSTMENT_OPERATION.add?currentQuantityValue:-currentQuantityValue);
 const currentMutationBlocked=actionsAreDisabled||gameSessionClient.state?.me.mode!==FIELD_MODE||!!gameSessionClient.state?.battle||!!gameSessionClient.state?.reservation;
 const currentAdjustmentIssue=!currentInventoryRecord?'app.developerRefresh':!currentQuantityValid?'app.developerInvalidQuantity':currentItemMode&&!currentItemSupported?'app.developerSelectionRequired':currentProjectedBalance<0?'app.developerInsufficientBalance':null;
 const currentConfirmationText=translateDeveloperText('app.developerConfirm',{asset:currentSelectedLabel+(currentEquipmentMode&&currentOperationKind===DEVELOPER_ADJUSTMENT_OPERATION.remove?' · '+currentSelectedEquipment?.instanceId+' · v'+currentSelectedEquipment?.instanceVersion:'')+(currentBatchMode?' · Lv.'+(currentOperationKind===DEVELOPER_ADJUSTMENT_OPERATION.add?currentSelectedLevel:currentSelectedBatch?.itemLevel)+' · '+(currentOperationKind===DEVELOPER_ADJUSTMENT_OPERATION.remove?currentSelectedBatch?.batchId:''):'')+(currentPermitMode?' · '+(currentOperationKind===DEVELOPER_ADJUSTMENT_OPERATION.add?currentSelectedCity+' · '+currentSelectedIssuer:currentSelectedPermit?.cityId+' · '+currentSelectedPermit?.instanceId):''),before:currentBalanceValue,after:currentProjectedBalance});
 async function submitDeveloperAdjustment(currentRetryRequested:boolean){
  if(!currentRetryRequested){
   if(currentMutationBlocked||currentPendingAdjustment.current||!currentInventoryRecord||!currentQuantityValid||currentProjectedBalance<0||(currentItemMode&&!currentItemSupported))return;
   let expectedVersion=currentInventoryRecord.version;
   // 휴식 정산으로 버전만 바뀐 경우에도 확인한 SP 잔액이 같을 때만 새 버전을 사용한다.
   // 응답이 유실된 재시도에서는 최초 요청 ID와 버전을 그대로 보낸다.
   if(!currentItemMode && currentSelectedAsset===SKILL_POINTS){
    const latest:DeveloperInventoryRecord=await gameSessionClient.request(DEVELOPER_API_PATH.inventory);
    if(!matchesCurrentDeveloperSession())return;
    const version=confirmedSpVersion(currentInventoryRecord,latest);
    if(version===null){
     await loadDeveloperPanelData();
     setCurrentNoticeMessage({key:'app.developerBalanceChanged'});
     return;
    }
    expectedVersion=version;
   }
   const currentAdjustmentPayload: DeveloperAdjustmentPayload = {
     requestId: crypto.randomUUID(), expectedVersion, operation: currentOperationKind,
     asset: currentItemMode ? DEVELOPER_ITEM_ASSET : currentSelectedAsset, quantity: currentQuantityValue,
   };
   if (currentItemMode && currentSelectedDefinition) {
     currentAdjustmentPayload.category = currentSelectedDefinition.category;
     currentAdjustmentPayload.itemId = currentSelectedDefinition.itemId;
     const isRemovalRequest = currentOperationKind === DEVELOPER_ADJUSTMENT_OPERATION.remove;
     if (currentBatchMode) {
       if (isRemovalRequest) currentAdjustmentPayload.batchId = currentSelectedBatch?.batchId;
       else currentAdjustmentPayload.itemLevel = currentSelectedLevel;
     } else if (currentPermitMode) {
       if (isRemovalRequest) currentAdjustmentPayload.instanceId = currentSelectedPermit?.instanceId;
       else {
         currentAdjustmentPayload.cityId = currentSelectedCity;
         currentAdjustmentPayload.issuerId = currentSelectedIssuer;
       }
     } else if (currentEquipmentMode && isRemovalRequest) {
       currentAdjustmentPayload.instanceId = currentSelectedEquipment?.instanceId;
       currentAdjustmentPayload.expectedInstanceVersion = currentSelectedEquipment?.instanceVersion;
     }
   }
   currentPendingAdjustment.current = {payload: currentAdjustmentPayload};
  }
  const currentPendingRecord=currentPendingAdjustment.current;if(!currentPendingRecord)return;
  try{
   const currentReceipt: unknown = currentPendingRecord.receipt ??
     await gameSessionClient.request(DEVELOPER_ADJUSTMENT_PATH, currentPendingRecord.payload);
   if(!matchesCurrentDeveloperSession())return;
   const currentPayload=currentPendingRecord.payload;
   if (!matchesDeveloperReceipt(currentReceipt, currentPayload, currentOwnerContext.current))
     throw new Error(translateDeveloperText('app.developerInvalid'));
   currentPendingRecord.receipt=currentReceipt;
   const currentLatestState=await gameSessionClient.request(GAME_STATE_PATH);
   if(!matchesCurrentDeveloperSession())return;
   if(currentLatestState.me?.id!==currentOwnerContext.current.playerId||currentLatestState.generation!==currentOwnerContext.current.generation||!Number.isSafeInteger(currentLatestState.me.version)||currentLatestState.me.version<currentReceipt.version)throw new Error(translateDeveloperText('app.developerInvalid'));
   gameSessionClient.accept(currentLatestState);
   if(currentPayload.asset===SKILL_POINTS && currentInventoryRecord && currentLatestState.me.version===currentReceipt.version){
    setCurrentInventoryRecord({...currentInventoryRecord,
     balances:{...currentInventoryRecord.balances,SP:currentReceipt.after}});
   }
   currentPendingAdjustment.current=null;setCurrentRequestUncertain(false);
   await loadDeveloperPanelData();setCurrentNoticeMessage({key:'app.developerCompleted'});
  }catch(currentCommandError){
   if(matchesCurrentDeveloperSession()){
    const currentOutcomeUncertain=!!currentPendingRecord.receipt||isCommandOutcomeUncertain(currentCommandError);
    setCurrentRequestUncertain(currentOutcomeUncertain&&currentPendingAdjustment.current!==null);
    if(!currentOutcomeUncertain){currentPendingAdjustment.current=null;setCurrentInventoryRecord(null);}
   }
   throw currentCommandError;
  }
 }
 if(!currentAccessAllowed)return currentNoticeMessage?<p role="status">{noticeText(currentNoticeMessage,currentDisplayLocale,translateDeveloperText)}</p>:null;
 const healthLocked=actionsAreDisabled||currentResetPending||currentRequestBusy||currentRequestUncertain
  ||!gameSessionClient.state||!allowedHealthModes.has(gameSessionClient.state.me.mode)
  ||!!gameSessionClient.state.battle||!!gameSessionClient.state.reservation;
 const fieldPlayer=gameSessionClient.state?.me;
 const fpLocked=!canFillFieldPoints||currentMutationBlocked||currentResetPending||currentRequestBusy||
  currentRequestUncertain||!!gameSessionClient.state?.party||fieldPlayer?.fp==null||
  fieldPlayer.fpMax==null||fieldPlayer.fp>=fieldPlayer.fpMax;

 async function fillFieldPoints(){
  if(fpLocked||fieldPlayer?.fp==null)return;
  const before=fieldPlayer.fp;
  setLastFpFill(null);
  const result=await gameSessionClient.command(DEVELOPER_API_PATH.fillFieldPoints);
  if(!matchesCurrentDeveloperSession())return;
  const updated=result.state?.me;
  if(updated?.id!==fieldPlayer.id||updated.fp!==fieldPlayer.fpMax){
   throw new Error(translateDeveloperText('app.developerInvalid'));
  }
  setLastFpFill({before,after:updated.fp});
  onFieldPointsFilled?.();
 }

 const hpValid=requestedHp!==''&&Number.isInteger(Number(requestedHp))&&Number(requestedHp)>=0
  &&Number(requestedHp)<=(gameSessionClient.state?.me.maxHp??0);
 return <section class="card developer-menu" aria-label={translateDeveloperText('app.developerTitle')}>
  <div class="developer-menu-heading">
  <button class="secondary" aria-expanded={currentPanelOpened} disabled={currentRequestBusy||currentRequestUncertain||currentResetPending} onClick={()=>{
   setCurrentPanelOpened(!currentPanelOpened);if(!currentPanelOpened)void runDeveloperPanelAction(()=>loadDeveloperPanelData());
  }}>{translateDeveloperText('app.developerTitle')}</button>
  {currentPanelOpened&&<button class="secondary" disabled={currentRequestBusy||currentRequestUncertain||currentResetPending} onClick={()=>void runDeveloperPanelAction(()=>loadDeveloperPanelData())}>{translateDeveloperText('app.developerRefresh')}</button>}
  </div>
  {currentPanelOpened&&<div class="developer-menu-body">
   <p class="developer-scope">{gameSessionClient.state?.me.name && <strong>{gameSessionClient.state.me.name} · </strong>}{translateDeveloperText('app.developerSelf')}</p>
   {gameSessionClient.state?.me.achievementSeasonId === INITIAL_STORY_SEASON &&
    (gameSessionClient.state.me.garamClearedForStories
     ? <p role="status">{translateDeveloperText('app.developerGaramCleared')}</p>
     : <ConfirmationButton class="secondary compact"
       disabled={actionsAreDisabled||currentRequestBusy||currentRequestUncertain||currentResetPending}
       label={translateDeveloperText('app.developerGaramClear')}
       description={translateDeveloperText('app.developerGaramClearConfirm')}
       onConfirm={()=>void runDeveloperPanelAction(async()=>{
        await gameSessionClient.command(DEVELOPER_API_PATH.registerGaramClear);
        if(matchesCurrentDeveloperSession()) await loadDeveloperPanelData();
       })}/>)}
   <div class="developer-recovery">
   {gameSessionClient.state&&<div class="developer-resource developer-hp">
    <div aria-live="polite"><strong>HP</strong> {gameSessionClient.state.me.hp} / {gameSessionClient.state.me.maxHp}</div>
    <progress aria-label="HP" value={gameSessionClient.state.me.hp} max={gameSessionClient.state.me.maxHp}/>
    <button type="button" class="secondary compact" disabled={healthLocked||isHealthFull(gameSessionClient.state.me)}
     onClick={()=>void runDeveloperPanelAction(async()=>{
      await gameSessionClient.command(DEVELOPER_API_PATH.restoreHealth);
      if(matchesCurrentDeveloperSession()){
       setRequestedHp('');
       await loadDeveloperPanelData();
      }
     })}>{translateDeveloperText('app.developerRestoreHealth')}</button>
   </div>}
   {fieldPlayer?.fp!=null&&fieldPlayer.fpMax!=null&&<div class="developer-resource">
    <div aria-live="polite"><strong>FP</strong> {fieldPlayer.fp} / {fieldPlayer.fpMax}</div>
    <progress aria-label="FP" value={Math.max(0,fieldPlayer.fp)} max={fieldPlayer.fpMax}/>
    <button type="button" class="secondary compact" disabled={fpLocked}
     onClick={()=>void runDeveloperPanelAction(fillFieldPoints)}>{translateDeveloperText('app.developerFillFp')}</button>
    {!canFillFieldPoints&&<small>{translateDeveloperText('app.developerFpUnavailable')}</small>}
    {lastFpFill&&<small role="status">{translateDeveloperText('app.developerFpFilled',lastFpFill)}</small>}
   </div>}
   </div>
   <div class="developer-repair">
    <button type="button" class="secondary compact"
     disabled={currentMutationBlocked||currentResetPending||currentRequestBusy||currentRequestUncertain||!!gameSessionClient.state?.party}
     onClick={()=>void runDeveloperPanelAction(async()=>{
      const result=await gameSessionClient.command(DEVELOPER_API_PATH.repairEquipment);
      if(!matchesCurrentDeveloperSession())return;
      if(Number.isSafeInteger(result.repairedCount)&&result.repairedCount>=0)setRepairCount(result.repairedCount);
      else setCurrentNoticeMessage({key:'app.developerRepairDone'});
     })}>{translateDeveloperText('app.developerRepairEquipment')}</button>
    <small>{translateDeveloperText('app.developerRepairScope')}</small>
    {repairCount!==null&&<div role="status">{repairCount===0
     ?translateDeveloperText('app.developerNoRepair')
     :translateDeveloperText('app.developerRepairCount',{count:repairCount})}</div>}
   </div>
   {gameSessionClient.state&&<details class="developer-disclosure">
    <summary>{translateDeveloperText('app.developerRename')} · {translateDeveloperText('app.developerSetHealth')}</summary>
   {gameSessionClient.state?.me.name&&<form class="developer-health" onSubmit={event=>{
    event.preventDefault();
    if (!event.currentTarget.checkValidity() || !requestedNickname.trim() || requestedNickname.trim()===gameSessionClient.state?.me.name) return;
    void runDeveloperPanelAction(async()=>{
     await gameSessionClient.command(DEVELOPER_API_PATH.nickname,{nickname:requestedNickname.trim()});
     if(matchesCurrentDeveloperSession()){
      setRequestedNickname('');
      setCurrentNoticeMessage({key:'app.developerNameChanged'});
      await loadDeveloperPanelData();
     }
    });
   }}>
    <label>{translateDeveloperText('app.developerNewName')}<input value={requestedNickname} maxLength={20} required
     disabled={actionsAreDisabled||currentResetPending||currentRequestBusy||currentRequestUncertain}
     onInput={event=>setRequestedNickname(event.currentTarget.value)}/></label>
    <button class="secondary compact" disabled={actionsAreDisabled||currentResetPending||currentRequestBusy||currentRequestUncertain
     ||!['LOBBY','FIELD','AWAY'].includes(gameSessionClient.state.me.mode)||!!gameSessionClient.state.battle||!!gameSessionClient.state.reservation
     ||!requestedNickname.trim()||requestedNickname.trim()===gameSessionClient.state.me.name}>{translateDeveloperText('app.developerRename')}</button>
   </form>}
   {gameSessionClient.state&&<form class="developer-health" onSubmit={event=>{
    event.preventDefault();
    if(healthLocked||!hpValid||!event.currentTarget.checkValidity())return;
    const hp=Number(requestedHp);
    void runDeveloperPanelAction(async()=>{
     await gameSessionClient.command(DEVELOPER_API_PATH.health,{hp});
     if(matchesCurrentDeveloperSession()){
      setRequestedHp('');
      await loadDeveloperPanelData();
     }
    });
   }}>
    <label>{translateDeveloperText('app.developerTargetHealth')}
     <input type="number" inputMode="numeric" required min={0} max={gameSessionClient.state.me.maxHp} step={1}
      placeholder={`0–${gameSessionClient.state.me.maxHp}`} value={requestedHp} disabled={healthLocked}
      onInput={event=>setRequestedHp(event.currentTarget.value)}/>
    </label>
    <button class="compact" type="submit" disabled={healthLocked||!hpValid}>{translateDeveloperText('app.developerSetHealth')}</button>
   </form>}
   </details>}
   <details class="developer-disclosure">
    <summary>{translateDeveloperText('app.developerBalance')}</summary>
    <fieldset aria-label={translateDeveloperText('app.developerBalance')} class="developer-adjustment" disabled={currentResetPending||currentRequestBusy||currentRequestUncertain||currentMutationBlocked}>
      <div class="developer-form-grid">
    <label class="developer-item-mode"><input type="checkbox" checked={currentItemMode} onChange={currentInputEvent=>setCurrentItemMode(currentInputEvent.currentTarget.checked)}/>{translateDeveloperText('app.developerItems')}</label>
    {currentItemMode?<><label>{translateDeveloperText('app.developerSearch')}<input value={currentItemSearch} onInput={currentInputEvent=>searchItems(currentInputEvent.currentTarget.value)}/></label>
     <label>{translateDeveloperText('app.developerAsset')}<select value={currentSelectedItem} onChange={currentInputEvent=>setCurrentSelectedItem(currentInputEvent.currentTarget.value)}>
      <option value="">{translateDeveloperText('app.developerSelectItem')}</option>
      {matchingItems.map(currentItemEntry=><option value={currentItemEntry.category+':'+currentItemEntry.itemId}>{currentItemEntry.nameTranslations[currentDisplayLocale]} · {currentItemEntry.category} · {currentItemEntry.itemId}</option>)}
     </select></label>
     {searchTerm && !matchingItems.length && <p role="status">{translateDeveloperText('app.developerNoItems')}</p>}</>:
    <label>{translateDeveloperText('app.developerAsset')}<select value={currentSelectedAsset} onChange={currentInputEvent=>setCurrentSelectedAsset(currentInputEvent.currentTarget.value as DeveloperAssetName)}>{DEVELOPER_ASSET_NAMES.map(currentAssetName=><option value={currentAssetName}>{currentAssetName}</option>)}</select></label>}
    <label>{translateDeveloperText('app.developerOperation')}<select value={currentOperationKind} onChange={currentInputEvent=>setCurrentOperationKind(currentInputEvent.currentTarget.value as 'ADD'|'REMOVE')}><option value="ADD">{translateDeveloperText('app.developerAdd')}</option><option value="REMOVE">{translateDeveloperText('app.developerRemove')}</option></select></label>
    {currentBatchMode&&(currentOperationKind===DEVELOPER_ADJUSTMENT_OPERATION.add?<label>{translateDeveloperText('app.developerBatchLevel')}<select value={currentSelectedLevel} onChange={currentInputEvent=>setCurrentSelectedLevel(Number(currentInputEvent.currentTarget.value))}>{currentSelectedDefinition?.itemLevels?.map(currentLevelValue=><option value={currentLevelValue}>Lv.{currentLevelValue}</option>)}</select></label>:<label>{translateDeveloperText('app.developerBatchInstance')}<select value={currentSelectedInstance} onChange={currentInputEvent=>setCurrentSelectedInstance(currentInputEvent.currentTarget.value)}><option value="">{translateDeveloperText('app.developerSelectItem')}</option>{currentOwnedBatches.map(currentBatchEntry=><option value={currentBatchEntry.batchId}>Lv.{currentBatchEntry.itemLevel} · {currentBatchEntry.quantity} · {currentBatchEntry.batchId}</option>)}</select></label>)}
    {currentPermitMode&&<><p>{translateDeveloperText('app.developerPermitDuration')}</p>{currentOperationKind===DEVELOPER_ADJUSTMENT_OPERATION.add?<>
     <label>{translateDeveloperText('app.developerPermitCity')}<select value={currentSelectedCity} onChange={currentInputEvent=>{setCurrentSelectedCity(currentInputEvent.currentTarget.value);setCurrentSelectedIssuer('');}}><option value="">{translateDeveloperText('app.developerSelectItem')}</option>{[...new Set(currentPermitIssuers.map(currentIssuerEntry=>currentIssuerEntry.cityId))].map(currentCityIdentifier=><option value={currentCityIdentifier}>{currentCityIdentifier}</option>)}</select></label>
     <label>{translateDeveloperText('app.developerPermitIssuer')}<select value={currentSelectedIssuer} onChange={currentInputEvent=>setCurrentSelectedIssuer(currentInputEvent.currentTarget.value)}><option value="">{translateDeveloperText('app.developerSelectItem')}</option>{currentPermitIssuers.filter(currentIssuerEntry=>currentIssuerEntry.cityId===currentSelectedCity).map(currentIssuerEntry=><option value={currentIssuerEntry.issuerId}>{currentIssuerEntry.issuerId}</option>)}</select></label>
    </>:<label>{translateDeveloperText('app.developerPermitInstance')}<select value={currentSelectedInstance} onChange={currentInputEvent=>setCurrentSelectedInstance(currentInputEvent.currentTarget.value)}><option value="">{translateDeveloperText('app.developerSelectItem')}</option>{currentOwnedPermits.map(currentPermitEntry=><option value={currentPermitEntry.instanceId}>{currentPermitEntry.cityId} · {new Date(currentPermitEntry.expiresAt!*1000).toLocaleString(currentDisplayLocale)} · {currentPermitEntry.instanceId}</option>)}</select></label>}</>}
    {currentEquipmentMode&&<><p>{translateDeveloperText('app.developerEquipmentQuantity')}</p>{currentOperationKind===DEVELOPER_ADJUSTMENT_OPERATION.remove&&<label>{translateDeveloperText('app.developerInstance')}<select value={currentSelectedInstance} onChange={currentInputEvent=>setCurrentSelectedInstance(currentInputEvent.currentTarget.value)}><option value="">{translateDeveloperText('app.developerSelectItem')}</option>{currentOwnedEquipment.map(currentItemEntry=><option value={currentItemEntry.instanceId} disabled={!currentItemEntry.removable}>{currentItemEntry.instanceId} · v{currentItemEntry.instanceVersion}{!currentItemEntry.removable?' · '+translateDeveloperText('app.developerEquipmentLocked'):''}</option>)}</select></label>}</>}
    {currentItemMode&&currentSelectedDefinition?.category===SKILL_CARD_CATEGORY&&<p>{translateDeveloperText('app.developerCardQuantity')}</p>}
    <label>{translateDeveloperText('app.developerQuantity')}<input type="number" min="1" max="1000000000" step="1" value={currentQuantityInput} onInput={currentInputEvent=>setCurrentQuantityInput(currentInputEvent.currentTarget.value)}/></label>
    </div>
    {currentInventoryRecord && (!currentItemMode || currentSelectedDefinition) && <p class="developer-balance-preview">{currentSelectedLabel}: {currentBalanceValue} → {currentAdjustmentIssue?'—':currentProjectedBalance}</p>}
    {currentAdjustmentIssue&&<p role="status" id="developer-adjustment-issue">{translateDeveloperText(currentAdjustmentIssue)}</p>}
    <button ref={currentApplyButton} aria-describedby={currentAdjustmentIssue?"developer-adjustment-issue":undefined} disabled={!!currentAdjustmentIssue} onClick={()=>setCurrentConfirmationOpen(true)}>{translateDeveloperText('app.developerApply')}</button>
   </fieldset>
   </details>
   <dialog ref={currentConfirmationDialog} class="battle-confirm-dialog" aria-labelledby="developer-confirm-title" aria-describedby="developer-confirm-description" onCancel={currentCancelEvent=>{currentCancelEvent.preventDefault();closeDeveloperConfirmation();}}>
    <h2 id="developer-confirm-title">{translateDeveloperText('app.developerApply')}</h2>
    <p id="developer-confirm-description">{currentConfirmationText}</p>
    <p>{translateDeveloperText('app.developerQuantity')}: {currentQuantityValue}</p>
    <button class="secondary" autoFocus onClick={closeDeveloperConfirmation}>{translateDeveloperText('app.developerCancel')}</button>
    <button disabled={currentMutationBlocked||currentRequestBusy} onClick={()=>{closeDeveloperConfirmation();void runDeveloperPanelAction(()=>submitDeveloperAdjustment(false));}}>{translateDeveloperText('app.developerProceed')}</button>
   </dialog>
   {currentRequestBusy && <p role="status">{translateDeveloperText('app.processing')}</p>}
   {currentNoticeMessage&&<p role="status">{noticeText(currentNoticeMessage,currentDisplayLocale,translateDeveloperText)}</p>}
   {currentMutationBlocked&&<p>{translateDeveloperText('app.developerFieldOnly')}</p>}
   {currentRequestUncertain&&<><p role="status">{translateDeveloperText('app.developerUncertain')}</p><button disabled={currentRequestBusy} onClick={()=>void runDeveloperPanelAction(()=>submitDeveloperAdjustment(true))}>{translateDeveloperText('app.developerRetry')}</button></>}

   <details class="developer-disclosure">
    <summary>{translateDeveloperText('app.developerMapMove')} {returnMap&&<small> · {translateDeveloperText('app.developerRestoreMap')}</small>}</summary>
    {worldCharacter ? <p role="status">{translateDeveloperText('app.developerStoryOnly')}</p>
      : mapNotice && <p role="alert">{noticeText(mapNotice,currentDisplayLocale,translateDeveloperText)}</p>}
    <fieldset aria-label={translateDeveloperText('app.developerMapMove')} disabled={worldCharacter||actionsAreDisabled||currentResetPending||currentRequestBusy||currentRequestUncertain||!!gameSessionClient.state?.battle||!!gameSessionClient.state?.reservation||!!gameSessionClient.state?.me.partyId}>
      <p>{translateDeveloperText('app.developerMapMoveDescription')}</p>
    <label>{translateDeveloperText('app.developerReviewStory')}
     <select value={regionStory} onChange={event=>{
      setMapNotice('');
      setRegionStory(event.currentTarget.value as RegionStory);
      setCurrentSelectedMap('');
     }}>
      <option value={REGION_STORY.garam}>{translateDeveloperText('player.garamStory')}</option>
      <option value={REGION_STORY.trace}>{translateDeveloperText('app.trace')}</option>
     </select>
    </label>
    {regionStory===REGION_STORY.trace && traceStarter.length>0 &&
     <p>{translateDeveloperText('app.developerTraceStarter')} {traceStarter.map(item=>item[currentDisplayLocale]).join(' · ')}</p>}
    <label>{translateDeveloperText('app.developerMapDestination')}<select value={currentSelectedMap} onChange={event=>{setMapNotice('');setCurrentSelectedMap(event.currentTarget.value);}}>
     <option value="">{translateDeveloperText('app.developerSelectMap')}</option>
     {regionMaps.map(currentMapEntry=><option value={currentMapEntry.mapId}>{currentMapEntry.nameTranslations[currentDisplayLocale]} · {currentMapEntry.mapId}</option>)}
    </select></label>
    <button disabled={!regionMaps.some(entry=>entry.mapId===currentSelectedMap)} onClick={()=>void runDeveloperPanelAction(async()=>{
     if(gameSessionClient.state?.me.openWorldOnly)return;
     setMapNotice('');
     await gameSessionClient.command(DEVELOPER_API_PATH.mapMove,{mapId:currentSelectedMap,reviewStory:regionStory});
     window.location.hash='/world';
    },setMapNotice)}>{translateDeveloperText('app.developerMapMove')}</button>
    {returnMap && <button onClick={()=>void runDeveloperPanelAction(async()=>{
     if(gameSessionClient.state?.me.openWorldOnly)return;
     setMapNotice('');
     await gameSessionClient.command(DEVELOPER_API_PATH.mapRestore,{});
     window.location.hash='/world';
    },setMapNotice)}>{translateDeveloperText('app.developerRestoreMap')} · {currentMapEntries.find(entry=>entry.mapId===returnMap)?.nameTranslations[currentDisplayLocale] ?? returnMap}</button>}
   </fieldset>
   </details>
   {children}
   <details class="developer-disclosure"><summary>{translateDeveloperText('app.developerHistory')} ({currentHistoryEntries.length})</summary>
   <ul>{currentHistoryEntries.map(currentEntry=><li key={currentEntry.requestId}>{!('asset' in currentEntry)
    ? <>{translateDeveloperText(currentEntry.kind===HEALTH_HISTORY_KIND.restore?'app.developerRestoreHealth':'app.developerSetHealth')} · HP {currentEntry.after} </>
    : <>{currentEntry.asset===DEVELOPER_ITEM_ASSET?currentEntry.category+' '+currentEntry.itemId:currentEntry.asset}: {currentEntry.before} → {currentEntry.after} {currentEntry.batchId&&<small>{currentEntry.batchId} </small>}{currentEntry.instanceId&&<small>{currentEntry.instanceId} </small>}</>}<small>{currentEntry.requestId}</small></li>)}</ul>
   {currentHistoryCursor&&<button disabled={currentRequestBusy||currentRequestUncertain||currentResetPending} onClick={()=>void runDeveloperPanelAction(()=>loadDeveloperPanelData(currentHistoryCursor))}>{translateDeveloperText('app.developerNext')}</button>}
   </details>
    {gameSessionClient.state&&<details class="developer-disclosure">
    <summary>{translateDeveloperText('app.developerStoryReplay')} {storyPosition&&<small> · {storyPosition.sceneId}</small>}</summary>
    <fieldset aria-label={translateDeveloperText('app.developerStoryReplay')} class="developer-adjustment" disabled={actionsAreDisabled||currentResetPending||currentRequestBusy||currentRequestUncertain
     ||!allowedHealthModes.has(gameSessionClient.state.me.mode)||!!gameSessionClient.state.battle||!!gameSessionClient.state.reservation}>
        <p>{translateDeveloperText('app.developerStoryReplayHelp')}</p>
     {storyPosition&&<p role="status">{translateDeveloperText('app.developerStoryPosition')} · {storyPosition.sceneId} · {storyPosition.title} · {storyPosition.stage===STORY_PROGRESS_STAGE.complete||garamStep(storyPosition)?.status===STORY_PLAYBACK_STATUS.completed
       ?translateDeveloperText('app.developerStoryCompleted')
       :(storyPosition.beatIndex??0)+1}</p>}
     {(supportsSeek||!currentStoryReplayActive)&&<>
      <label>{translateDeveloperText('app.developerStoryReplayScene')}
       <select value={currentReplaySceneId} onChange={event=>{setCurrentReplaySceneId(event.currentTarget.value);setReviewStep(0);setReviewFact('');}}>
        <option value="">{translateDeveloperText('app.developerStoryReplaySelect')}</option>
        {currentStorySceneEntries.filter(entry=>supportsSeek||currentCompletedStoryScenes.includes(entry.sceneId)).map(entry=>
         <option value={entry.sceneId} key={entry.sceneId}>{entry.sceneId} · {entry.title}</option>)}
       </select>
      </label>
      {supportsSeek&&<label>{translateDeveloperText('app.developerStoryStep')}
       <select disabled={!selectedScene} value={reviewStep} onChange={event=>setReviewStep(Number(event.currentTarget.value))}>
        {selectedScene?.steps?.map(step=><option value={step.beatIndex} key={step.beatIndex}>{step.beatIndex+1} · {step.label}{step.slot?' · '+step.slot:''}</option>)}
       </select>
      </label>}
      {currentStoryReplayActive && supportsSeek && selectedScene?.reviewOptions?.length ? <label>
       {translateDeveloperText('app.developerReviewCondition')}
       <select value={selectedReviewOption?.fact ?? ''} onChange={event=>{
        const fact=event.currentTarget.value;
        const start=selectedScene.reviewOptions?.find(option=>option.fact===fact)?.startBeatIndex;
        setReviewFact(fact);
        if(start!==undefined)setReviewStep(start);
       }}>
        <option value="">{translateDeveloperText('app.developerReviewDefault')}</option>
        {selectedScene.reviewOptions.map(option=><option key={option.fact} value={option.fact}>
         {option.sceneId} · {option.fact} · {option.default} → {option.value}
        </option>)}
       </select>
       <small>{translateDeveloperText('app.developerReviewConditionHelp')}</small>
      </label> : null}
      <ConfirmationButton class="secondary compact" disabled={!selectedScene||(supportsSeek&&!selectedScene.steps?.[reviewStep])}
       label={translateDeveloperText('app.developerStoryReplayStart')}
       description={[translateDeveloperText('app.developerStoryReplayStartConfirm'), selectedScene?.title,
         selectedScene?.steps?.[reviewStep]?.label,
         selectedReviewOption && selectedReviewOption.sceneId+' · '+selectedReviewOption.fact+' → '+selectedReviewOption.value].filter(Boolean).join('\n')}
       onConfirm={()=>{
       if(!selectedScene)return;
       void runDeveloperPanelAction(async()=>{
        const result=await gameSessionClient.command(DEVELOPER_API_PATH.storyReplay,supportsSeek
         ? {action:STORY_SEEK,sceneId:currentReplaySceneId,beatIndex:reviewStep,
            ...(selectedReviewOption ? {reviewFact:selectedReviewOption.fact} : {})}
         : {action:'START',sceneId:currentReplaySceneId});
        onStoryReviewChanged?.(true,currentStoryReplayActive);
        setCurrentReplaySceneId('');setReviewStep(0);setReviewFact('');
        if(onStoryRestarted)onStoryRestarted(result.state.generation);else await loadDeveloperPanelData();
       });
      }}/>
     </>}
     {currentStoryReplayActive&&<ConfirmationButton class="secondary compact"
      label={translateDeveloperText('app.developerStoryReplayRestore')}
      description={translateDeveloperText('app.developerStoryReplayRestoreConfirm')}
      onConfirm={()=>void runDeveloperPanelAction(async()=>{
       await gameSessionClient.command(DEVELOPER_API_PATH.storyReplay,{action:'RESTORE'});
       onStoryReviewChanged?.(false,currentStoryReplayActive);
       setReviewFact('');
       await loadDeveloperPanelData();
      })}/>}
    </fieldset>
   </details>}
   <details class="developer-disclosure developer-resets"><summary>{translateDeveloperText('app.developerResetGroup')}</summary>
    {gameSessionClient.state&&onStoryRestarted&&<ConfirmationButton class="secondary compact" disabled={actionsAreDisabled||currentResetPending||currentRequestBusy||currentRequestUncertain
     ||currentStoryReplayActive||!gameSessionClient.state.me.name||!['FIELD','AWAY','LOBBY'].includes(gameSessionClient.state.me.mode)||!!gameSessionClient.state.battle||!!gameSessionClient.state.reservation}
     label={translateDeveloperText('app.developerStoryReset')}
     description={translateDeveloperText(gameSessionClient.state.me.achievementSeasonId===SAENYEOK_SEASON
      ? 'app.developerSaenyeokResetConfirm' : 'app.developerStoryResetConfirm')}
     onConfirm={()=>void runDeveloperPanelAction(async()=>{
      const result=await gameSessionClient.command(DEVELOPER_API_PATH.storyReset);
      onStoryRestarted(result.state.generation);
     })}/>}
   {canResetPlayer&&<DeveloperResetPanel currentGameClient={gameSessionClient} onResetPendingChange={setCurrentResetPending} currentActionsDisabled={actionsAreDisabled||currentRequestBusy||currentRequestUncertain}/>}
   </details>
  </div>}
  {!currentPanelOpened&&currentNoticeMessage&&<p role="status">{noticeText(currentNoticeMessage,currentDisplayLocale,translateDeveloperText)}</p>}
 </section>;
}

import {ACCOUNT_CARDS_PATH, bookshopCardPaths} from '../client/account-inventory-paths.mjs';
import {useEffect,useRef,useState} from 'preact/hooks';
import type {Client} from '../client/api';
import {isCommandOutcomeUncertain} from '../client/response';
import {captureFacilitySessionContext,matchesFacilitySessionContext} from '../client/facilitySessionContext';
import {FIELD_MODE} from '../client/travelContract';
import {
 parseSkillCardInventory, prepareSkillCardPurchase, prepareSkillCardUse, SKILL_CARD_COMMAND, validateSkillCardCommandResponse,
 type PreparedSkillCardCommand, type SkillCardInventoryResponse, type SkillCardRequestPayload, type StoredSkillCardEntry,
} from '../client/skill-card-validation.mjs';
import {noticeText,type Notice} from '../client/notice';
import {useTranslation} from '../i18n';

const CARD_REFRESH_FAILED = 'cards.refreshFailed';
type PendingSkillCardCommand=PreparedSkillCardCommand & {epoch:number;payload:SkillCardRequestPayload};

export function SkillCardPanel({gameSessionClient,currentFacilityIdentifier,actionsAreDisabled}:{gameSessionClient:Client;currentFacilityIdentifier?:string;actionsAreDisabled:boolean}){
 const {t:translateCardText,locale:currentCardLocale}=useTranslation();
 const [currentCardInventory,setCurrentCardInventory]=useState<SkillCardInventoryResponse|null>(null);
 const [currentCardNotice,setCurrentCardNotice]=useState<Notice>('');
 const [currentRequestPending,setCurrentRequestPending]=useState(false);
 const [currentUncertainRequest,setCurrentUncertainRequest]=useState(false);
 const [currentSelectedCard,setCurrentSelectedCard]=useState<StoredSkillCardEntry|null>(null);
 const currentActiveReference=useRef(false);
 const currentPendingReference=useRef(false);
 const currentCommandReference=useRef<PendingSkillCardCommand|null>(null);
 // 영수증을 확인한 뒤에는 목록 조회만 허용한다. 확인 전 목록으로는 다음 명령을 만들지 않는다.
 const confirmedCardChange=useRef<{minimumVersion:number; notice:Notice}|null>(null);
 const currentSessionReference=useRef({owner:gameSessionClient.tokens?.user_id,playerId:gameSessionClient.state?.me.id,generation:gameSessionClient.state?.generation,epoch:gameSessionClient.state?.epoch});
 const currentFacilityReference=useRef(currentFacilityIdentifier?captureFacilitySessionContext(gameSessionClient):null);
 function matchesCardSessionContext(){
  return currentActiveReference.current&&gameSessionClient.tokens?.user_id===currentSessionReference.current.owner
   &&gameSessionClient.state?.me.id===currentSessionReference.current.playerId&&gameSessionClient.state?.generation===currentSessionReference.current.generation
   &&gameSessionClient.state?.epoch===currentSessionReference.current.epoch
   &&(!currentFacilityIdentifier||(currentFacilityReference.current!==null&&matchesFacilitySessionContext(gameSessionClient,currentFacilityReference.current)));
 }
 function allowsCardMutationRequest(){return !actionsAreDisabled&&matchesCardSessionContext()&&gameSessionClient.state?.me.mode===FIELD_MODE
  &&!gameSessionClient.state.me.battleId&&!gameSessionClient.state.battle&&!gameSessionClient.state.reservation;}
 async function loadCurrentCardInventory(){
  if(currentPendingReference.current||currentCommandReference.current||!matchesCardSessionContext())return;
  currentPendingReference.current=true;setCurrentRequestPending(true);setCurrentCardNotice('');setCurrentSelectedCard(null);
  try{
   const currentCatalogPath=currentFacilityIdentifier?bookshopCardPaths(currentFacilityIdentifier).catalog:ACCOUNT_CARDS_PATH;
   const currentReceivedInventory=parseSkillCardInventory(await gameSessionClient.request(currentCatalogPath), {requireShopCatalog:!!currentFacilityIdentifier});
   if(!matchesCardSessionContext())return;
   const confirmedCommand=confirmedCardChange.current;
   if(confirmedCommand && currentReceivedInventory.playerVersion < confirmedCommand.minimumVersion){
    setCurrentCardNotice({key:CARD_REFRESH_FAILED});
    return;
   }
   setCurrentCardInventory(currentReceivedInventory);
   if(confirmedCommand){
    confirmedCardChange.current=null;
    setCurrentCardNotice(confirmedCommand.notice);
   }
  }catch(currentRequestError){
   if(matchesCardSessionContext()){
    setCurrentCardNotice(confirmedCardChange.current ? {key:CARD_REFRESH_FAILED} : currentRequestError as Error);
   }
  }
  finally{currentPendingReference.current=false;if(matchesCardSessionContext())setCurrentRequestPending(false);}
 }
 // 목록 조회 뒤 자동 회복 등으로 버전이 바뀔 수 있다. 새 명령만 클릭 시점에 확정하고 재시도는 원본을 쓴다.
 function cardCommandVersion(inventory:SkillCardInventoryResponse):number {
  return Math.max(inventory.playerVersion, gameSessionClient.state?.me.version ?? 0);
 }
 async function executeCurrentCardRequest(currentNewCommand?:PreparedSkillCardCommand){
  if(currentPendingReference.current||confirmedCardChange.current||!allowsCardMutationRequest())return;
  if(currentNewCommand&&currentCommandReference.current)return;
  let currentPendingCommand=currentCommandReference.current;
  if(currentNewCommand && currentCardInventory && gameSessionClient.state){
   currentPendingCommand={
    ...currentNewCommand,
    epoch:gameSessionClient.state.epoch,
    payload:{...currentNewCommand.payload, requestId:crypto.randomUUID(), expectedVersion:cardCommandVersion(currentCardInventory)},
   };
  }
  const currentRequestState=gameSessionClient.state;
  if(!currentPendingCommand||!currentRequestState)return;
  currentCommandReference.current=currentPendingCommand;currentPendingReference.current=true;setCurrentRequestPending(true);setCurrentCardNotice('');
  try{
   const currentCommandResponse=await gameSessionClient.request(currentPendingCommand.path,currentPendingCommand.payload);
   if(!matchesCardSessionContext())return;
   validateSkillCardCommandResponse(currentCommandResponse,{playerId:currentRequestState.me.id,generation:currentRequestState.generation,epoch:currentPendingCommand.epoch,
    expectedVersion:currentPendingCommand.payload.expectedVersion,requestId:currentPendingCommand.payload.requestId,command:currentPendingCommand.identity,learnedLevel:currentPendingCommand.learnedLevel,grantsSkill:currentPendingCommand.grantsSkill});
   gameSessionClient.accept(currentCommandResponse.state);
   confirmedCardChange.current={
    minimumVersion:currentCommandResponse.state.me.version,
    notice:{key:currentPendingCommand.identity.kind===SKILL_CARD_COMMAND.purchase?'cards.purchased':'cards.used'},
   };
   setCurrentCardInventory(null);
   currentCommandReference.current=null;
   setCurrentUncertainRequest(false);
   setCurrentSelectedCard(null);
  }catch(currentRequestError){if(matchesCardSessionContext()){
   const currentOutcomeUncertain=isCommandOutcomeUncertain(currentRequestError);
   setCurrentUncertainRequest(currentOutcomeUncertain);
   if(!currentOutcomeUncertain){currentCommandReference.current=null;setCurrentCardInventory(null);setCurrentSelectedCard(null);}
   setCurrentCardNotice(currentRequestError as Error);
  }}finally{currentPendingReference.current=false;if(matchesCardSessionContext())setCurrentRequestPending(false);}
  if(confirmedCardChange.current)await loadCurrentCardInventory();
 }
 useEffect(()=>{currentActiveReference.current=true;void loadCurrentCardInventory();return()=>{currentActiveReference.current=false;};},[]);
 const currentPlayerState=gameSessionClient.state;
 const currentCardActionBlocked=currentPlayerState?.me.mode!==FIELD_MODE||!!currentPlayerState.me.battleId||!!currentPlayerState.battle||!!currentPlayerState.reservation;
 const currentActionsDisabled=!allowsCardMutationRequest()||currentRequestPending||currentUncertainRequest;
 return <section class="bag-panel" aria-label={translateCardText(currentFacilityIdentifier?'cards.shop':'cards.storage')}>
  {currentFacilityIdentifier && <><h3>{translateCardText('cards.shop')}</h3><p>{translateCardText('cards.policy')}</p></>}
  {currentCardActionBlocked&&<p>{translateCardText('cards.fieldRequired')}</p>}
  {!currentCardActionBlocked&&actionsAreDisabled&&<p>{translateCardText('cards.waitForConnection')}</p>}
  <div class="card-inventory-tools">
   {!currentFacilityIdentifier && <strong>{currentCardInventory
     ? translateCardText('cards.count',{count:currentCardInventory.cards.length})
     : translateCardText('cards.storage')}</strong>}
   <button class="secondary compact" disabled={currentRequestPending||currentUncertainRequest} onClick={()=>void loadCurrentCardInventory()}>{translateCardText('cards.refresh')}</button>
  </div>
  {!currentFacilityIdentifier && !!currentCardInventory?.cards.length && <p class="storage-terms">{translateCardText('cards.policy')}</p>}
  {currentCardInventory&&<ul class="bag-items">{currentFacilityIdentifier?currentCardInventory.catalog?.map(currentCardEntry=><li key={currentCardEntry.cardId}>
   <strong>{currentCardEntry.nameTranslations[currentCardLocale]}</strong><p>{translateCardText('cards.literacy',{level:currentCardEntry.literacyRequired})}</p>
   {!currentCardEntry.learned&&!currentCardEntry.owned&&(gameSessionClient.state?.me.coins??0)<currentCardEntry.priceP&&<p>{translateCardText('cards.insufficientFunds')}</p>}
   {currentCardEntry.learned?<span>{translateCardText('cards.learned')}</span>:currentCardEntry.owned?<span>{translateCardText('cards.owned')}</span>:
    <button disabled={currentActionsDisabled||(gameSessionClient.state?.me.coins??0)<currentCardEntry.priceP} onClick={()=>void executeCurrentCardRequest(prepareSkillCardPurchase(currentFacilityIdentifier, currentCardEntry))}>{translateCardText('cards.buy',{price:currentCardEntry.priceP})}</button>}
  </li>):currentCardInventory.cards.map(currentCardEntry=><li key={currentCardEntry.cardId}>
   <strong>{currentCardEntry.nameTranslations[currentCardLocale]}</strong><p>{translateCardText('cards.requirement',{required:currentCardEntry.literacyRequired,current:currentCardEntry.currentLiteracy})}</p>
   <p>{translateCardText('cards.indefinite')}</p>
   {currentCardEntry.learned?<span>{translateCardText('cards.learned')}</span>:<button disabled={currentActionsDisabled||currentCardEntry.currentLiteracy<currentCardEntry.literacyRequired} onClick={()=>setCurrentSelectedCard(currentCardEntry)}>{translateCardText('cards.use')}</button>}
  </li>)}</ul>}
  {currentCardInventory&&!currentFacilityIdentifier&&!currentCardInventory.cards.length&&<div class="storage-empty">
   <strong>{translateCardText('cards.empty')}</strong>
   <p>{translateCardText('cards.find')}</p>
  </div>}
  {currentSelectedCard&&currentCardInventory&&<div role="group" aria-label={translateCardText('cards.confirmTitle')}>
   <p>{translateCardText(currentSelectedCard.literacyRequired===0?'cards.traceConfirm':'cards.confirm',{name:currentSelectedCard.nameTranslations[currentCardLocale]})}</p>
   <button disabled={currentActionsDisabled} onClick={()=>void executeCurrentCardRequest(prepareSkillCardUse(currentSelectedCard))}>{translateCardText('cards.confirmUse')}</button>
   <button class="secondary" disabled={currentRequestPending||currentUncertainRequest} onClick={()=>setCurrentSelectedCard(null)}>{translateCardText('cards.cancel')}</button>
  </div>}
  {currentUncertainRequest&&<><p>{translateCardText('cards.uncertain')}</p><button disabled={currentRequestPending||!allowsCardMutationRequest()} onClick={()=>void executeCurrentCardRequest()}>{translateCardText('cards.retry')}</button></>}
  {currentRequestPending&&<p role="status">{translateCardText('cards.pending')}</p>}
  {currentCardNotice&&<p role="status">{noticeText(currentCardNotice,currentCardLocale,translateCardText)}</p>}
 </section>;
}

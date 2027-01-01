import {storageRefreshProps} from './storageRefresh';
import { localizedSkill, ownedSkillDefinition } from "../client/skillText";
import {ACCOUNT_CARDS_PATH, bookshopCardPaths} from '../client/account-inventory-paths.mjs';
import {useEffect,useRef,useState} from 'preact/hooks';
import type {Client} from '../client/api';
import {ApiError, BOOKSHOP_ACCESS_REQUIRED, isCommandOutcomeUncertain} from '../client/response';
import {bookshopNeedsCitizenship, localBookshopEntrance, localGuildEntrance} from './cityFacilityServices';
import type {Position} from '../client/types';
import {captureFacilitySessionContext,matchesFacilitySessionContext} from '../client/facilitySessionContext';
import {hasOpenWorldService} from '../client/worldSeriesContract';
import {FIELD_MODE,GAME_STATE_PATH} from '../client/travelContract';
import {
 parseSkillCardInventory, prepareSkillCardPurchase, prepareSkillCardUse, SKILL_CARD_COMMAND, validateSkillCardCommandResponse,
 type PreparedSkillCardCommand, type SkillCardInventoryResponse, type SkillCardRequestPayload, type StoredSkillCardEntry,
} from '../client/skill-card-validation.mjs';
import {noticeText,type Notice} from '../client/notice';
import {useTranslation} from '../i18n';

const DISSECTION_SKILL = 'monster_dissection';
const CARD_REFRESH_FAILED = 'cards.refreshFailed';
type PendingSkillCardCommand=PreparedSkillCardCommand & {epoch:number;payload:SkillCardRequestPayload};

export function SkillCardPanel({pendingSkillReturn,onViewSkills,previewBookshop,gameSessionClient,currentFacilityIdentifier,actionsAreDisabled,onOpenCardStorage,onShowGuild,embeddedPanelEnabled}:{
 gameSessionClient:Client; currentFacilityIdentifier?:string; actionsAreDisabled:boolean;
 pendingSkillReturn?: {current:string|null};
 onViewSkills?: () => void;
 previewBookshop?: (entrance:Position) => void;
 onOpenCardStorage?: () => void;
 onShowGuild?: (entrance:Position) => void;
 embeddedPanelEnabled?:boolean;
}){
 const {t:translateCardText,locale:currentCardLocale}=useTranslation();
 const [currentCardInventory,setCurrentCardInventory]=useState<SkillCardInventoryResponse|null>(null);
 const [currentCardNotice,setCurrentCardNotice]=useState<Notice>('');
 const [currentRequestPending,setCurrentRequestPending]=useState(false);
 const [currentUncertainRequest,setCurrentUncertainRequest]=useState(false);
 const [currentSelectedCard,setCurrentSelectedCard]=useState<StoredSkillCardEntry|null>(null);
 const [hideLearned,setHideLearned]=useState(false);
 const cancelButton=useRef<HTMLButtonElement|null>(null);
 const useTrigger=useRef<HTMLButtonElement|null>(null);
 function cancelCardUse(){
  setCurrentSelectedCard(null);
  requestAnimationFrame(()=>useTrigger.current?.focus());
 }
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
 // 재전송 영수증에는 최초 처리 당시 상태가 담길 수 있다. 목록과 상태가 일치할 때까지 쓰기는 잠근다.
 async function syncConfirmedCardInventory(listVersion:number,minimumVersion:number):Promise<boolean>{
  const playerState=gameSessionClient.state;
  if(!playerState || listVersion<minimumVersion || listVersion<playerState.me.version)return false;
  if(listVersion===playerState.me.version)return true;
  const latest=await gameSessionClient.request(GAME_STATE_PATH);
  const current=gameSessionClient.state;
  if(!matchesCardSessionContext() || !current || latest?.me?.id!==current.me.id
    || latest.generation!==current.generation || latest.epoch!==current.epoch
    || !Number.isSafeInteger(latest.cursor) || latest.cursor<current.cursor
    || !Number.isSafeInteger(latest.me.version) || latest.me.version<listVersion)return false;
  if(latest.me.version>current.me.version)gameSessionClient.accept(latest);
  return gameSessionClient.state?.me.version===listVersion;
 }
 async function loadCurrentCardInventory(){
  if(currentPendingReference.current||currentCommandReference.current||!matchesCardSessionContext())return;
  currentPendingReference.current=true;setCurrentRequestPending(true);setCurrentCardNotice('');setCurrentSelectedCard(null);
  try{
   const currentCatalogPath=currentFacilityIdentifier?bookshopCardPaths(currentFacilityIdentifier).catalog:ACCOUNT_CARDS_PATH;
   const currentReceivedInventory=parseSkillCardInventory(await gameSessionClient.request(currentCatalogPath), {requireShopCatalog:!!currentFacilityIdentifier});
   if(!matchesCardSessionContext())return;
   const confirmedCommand=confirmedCardChange.current;
   if(confirmedCommand && !(await syncConfirmedCardInventory(currentReceivedInventory.playerVersion,confirmedCommand.minimumVersion))){
    if(matchesCardSessionContext())setCurrentCardNotice({key:CARD_REFRESH_FAILED});
    return;
   }
   if(!matchesCardSessionContext())return;
   setCurrentCardInventory(currentReceivedInventory);
   if(confirmedCommand){
    confirmedCardChange.current=null;
    setCurrentCardNotice(confirmedCommand.notice);
   }
  }catch(currentRequestError){
   if(matchesCardSessionContext()){
    // 시민권이 만료된 경우 지난 조회의 구매 버튼을 남기지 않는다.
    if (currentFacilityIdentifier && currentRequestError instanceof ApiError && currentRequestError.code === BOOKSHOP_ACCESS_REQUIRED)
      setCurrentCardInventory(null);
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
   if(currentCommandResponse.state.me.version >= (gameSessionClient.state?.me.version ?? 0)){
    gameSessionClient.accept(currentCommandResponse.state);
   }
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
 const currentBookshopState = gameSessionClient.state;
 const bookshopAccessBlocked = !!currentFacilityIdentifier && !!currentBookshopState?.map &&
   !!currentBookshopState.me.openWorldOnly && bookshopNeedsCitizenship(currentBookshopState);
 useEffect(()=>{
   currentActiveReference.current=true;
   if (!bookshopAccessBlocked) void loadCurrentCardInventory();
   return()=>{currentActiveReference.current=false;};
 },[bookshopAccessBlocked]);
 useEffect(()=>{if(currentSelectedCard)cancelButton.current?.focus();},[currentSelectedCard]);
 const currentPlayerState=gameSessionClient.state;
 const accessDenied = currentCardNotice instanceof ApiError && currentCardNotice.code === BOOKSHOP_ACCESS_REQUIRED;
 const emptyCardStorage = !currentFacilityIdentifier && currentCardInventory?.cards.length === 0;
 const showEmptyStorage = emptyCardStorage && !currentRequestPending && !(currentCardNotice instanceof Error) && !confirmedCardChange.current;
 const bookshop = previewBookshop && showEmptyStorage
   ? localBookshopEntrance(currentPlayerState?.map) : undefined;
 const needsGuild = !!bookshop && !!currentPlayerState && bookshopNeedsCitizenship(currentPlayerState);
 const storageDestination = needsGuild ? localGuildEntrance(currentPlayerState?.map.buildings) : bookshop;
 const guildEntrance = currentFacilityIdentifier && !currentUncertainRequest
   ? localGuildEntrance(currentPlayerState?.map?.buildings) : undefined;
 const owner = currentPlayerState?.me;
 const learnedSkills = !currentFacilityIdentifier && currentCardInventory && owner
  ? Object.entries(owner.skills ?? {}).flatMap(([id, level]) => {
     const definition = ownedSkillDefinition(id, owner.skillDefinitions);
     return definition ? [{ id, level, name: localizedSkill(definition, currentCardLocale).name }] : [];
    })
  : [];
 const catalog = currentCardInventory?.catalog ?? [];
 const unlearned = catalog.filter(card => !card.learned);
 const learnedCount = catalog.length - unlearned.length;
 const canFilter = !!currentFacilityIdentifier && learnedCount > 0 && unlearned.length > 0;
 const visibleCatalog = canFilter && hideLearned ? unlearned : catalog;
 const availableCoins = currentPlayerState?.me.coins ?? 0;
 const player = currentPlayerState?.me;
 const literacyLevel = player?.skills?.literacy;
 const literacy = literacyLevel ?? 0;
 // 미습득과 첫 수업 직후의 0레벨은 다음 행동이 다르다. 보관함은 카드별 사용 판정을 따른다.
 const needsLiteracy = currentFacilityIdentifier
   ? currentCardInventory?.catalog?.some(card => !card.learned && card.literacyRequired > literacy)
   : currentCardInventory?.cards.some(card => !card.learned && card.literacyRequired > card.currentLiteracy);
 const isOpenWorld = player?.openWorldOnly && hasOpenWorldService(player);
 const showLiteracyGuide = isOpenWorld && needsLiteracy;
 // 서점 목록에는 첫 처치 기록과 길드 매각 가능 수량이 없어 수입 경로는 조건부로만 안내한다.
 const showIncomeGuide = isOpenWorld && currentFacilityIdentifier && currentCardInventory?.catalog?.some(
   card => !card.learned && !card.owned && card.priceP > availableCoins
 );
 const currentCardActionBlocked=currentPlayerState?.me.mode!==FIELD_MODE||!!currentPlayerState.me.battleId||!!currentPlayerState.battle||!!currentPlayerState.reservation;
 const currentActionsDisabled=!allowsCardMutationRequest()||currentRequestPending||currentUncertainRequest;
 const season = player?.worldSeason;
 // 카드 목록과 같은 시점의 전용 캐릭터에게만 첫 투자 순서를 안내한다.
 const showWorldTraining = isOpenWorld && !currentActionsDisabled && !player?.borrowedPartyLoanIds?.length
  && currentCardInventory?.playerVersion === player?.version && season && currentPlayerState
  && season.startsAt <= currentPlayerState.serverTime && currentPlayerState.serverTime < season.endsAt;
 // 이미 배웠거나 보관 중인 카드는 새로 살 필요가 없으므로 최저가에서 제외한다.
 const lowestPrice = unlearned.reduce((price,card) => card.owned ? price : Math.min(price,card.priceP), Infinity);
 const showSavingGuide = currentFacilityIdentifier && player && !player.openWorldOnly && !accessDenied &&
   !currentRequestPending && !currentUncertainRequest && Number.isFinite(lowestPrice) && lowestPrice > availableCoins;
 const guildShortcut = guildEntrance && onShowGuild && <button type="button" class="secondary compact" disabled={currentActionsDisabled}
   onClick={() => {
    if (!currentPendingReference.current && allowsCardMutationRequest()) onShowGuild(guildEntrance);
   }}>
   {translateCardText('city.showFacilityEntrance',{name:translateCardText('city.guild')})}
  </button>;
 // 미확정 구매가 있다면 기존 영수증 확인 절차를 유지한다.
 if (bookshopAccessBlocked && !currentUncertainRequest && !confirmedCardChange.current) {
   return <section class="bag-panel">
     <h3>{translateCardText('cards.shop')}</h3>
     <p role="status">{translateCardText('city.bookshopEntryRequirement')}</p>
     {guildShortcut}
   </section>;
 }
 return <section class="bag-panel" aria-label={embeddedPanelEnabled ? undefined : translateCardText(currentFacilityIdentifier?'cards.shop':'cards.storage')}>
  {currentFacilityIdentifier && <h3>{translateCardText('cards.shop')}</h3>}
  {currentFacilityIdentifier && currentCardInventory?.catalog && <p>{translateCardText('cards.policy')}</p>}
  {showSavingGuide && <div>
   <p>{translateCardText('cards.savingGuide',{price:lowestPrice, shortfall:lowestPrice-availableCoins})}</p>
   {guildShortcut}
  </div>}
  {showIncomeGuide && <p>{translateCardText('cards.incomeGuide')}</p>}
  {showLiteracyGuide && <p class="shop-warning">
   {literacyLevel == null && <>{translateCardText('cards.literacyStart')} </>}
   {translateCardText('cards.literacyGrowth')}
  </p>}
  {currentCardActionBlocked&&<p>{translateCardText('cards.fieldRequired')}</p>}
  {!currentCardActionBlocked&&!currentRequestPending&&!!currentCardInventory&&actionsAreDisabled&&<p>{translateCardText('cards.waitForConnection')}</p>}
  <div class="card-inventory-tools">
   {!currentFacilityIdentifier && <strong>{currentCardInventory && (!emptyCardStorage || showEmptyStorage)
     ? translateCardText('cards.count',{count:currentCardInventory.cards.length})
     : translateCardText('cards.storage')}</strong>}
   {currentFacilityIdentifier && onOpenCardStorage && <button type="button" class="secondary compact" aria-haspopup="dialog"
     disabled={currentRequestPending || currentUncertainRequest} onClick={() => onOpenCardStorage()}>
     {translateCardText('rewards.title')}
   </button>}
   <button class="secondary compact" {...storageRefreshProps(!!currentUncertainRequest, currentRequestPending, loadCurrentCardInventory)}>{translateCardText('cards.refresh')}</button>
  </div>
  {canFilter && <label class="shop-skill-filter">
   <input type="checkbox" checked={hideLearned} onChange={event => setHideLearned(event.currentTarget.checked)}/>
   {translateCardText('cards.hideLearned',{count:learnedCount})}
  </label>}
  {currentCardInventory&&<ul class="bag-items">{currentFacilityIdentifier?visibleCatalog.map(card=>{
   const balance = availableCoins - card.priceP;
   const missing = card.literacyRequired - literacy;
   return <li key={card.cardId} class="shop-skill">
    <strong>{card.nameTranslations[currentCardLocale]}</strong>
    {card.learned ? <p>{translateCardText('cards.learned')}</p> : <>
     <p>{translateCardText('cards.requirement',{required:card.literacyRequired,current:literacy})}</p>
     <b class={missing>0?'shop-warning':'shop-ready'}>
      {missing>0 ? translateCardText('cards.storeOnly',{count:missing})
       : translateCardText(card.owned ? 'cards.ready' : 'cards.literacyMet')}
     </b>
     {card.owned ? <p>{translateCardText('cards.owned')}</p> : <>
      <p class={balance<0 ? 'shop-warning' : undefined}>{balance<0 ? translateCardText('cards.shortfall',{coins:availableCoins,count:-balance})
       : translateCardText('cards.balance',{coins:availableCoins,balance})}</p>
      <button disabled={currentActionsDisabled||balance<0}
       onClick={()=>void executeCurrentCardRequest(prepareSkillCardPurchase(currentFacilityIdentifier,card))}>
       {translateCardText('cards.buy',{price:card.priceP})}
      </button>
     </>}
    </>}
   </li>;
  }):currentCardInventory.cards.map(card=>{
   const missingLiteracy = card.literacyRequired - card.currentLiteracy;
   const level = prepareSkillCardUse(card).learnedLevel;
   const player = currentPlayerState?.me.nickname || currentPlayerState?.me.name || translateCardText('cards.recipient');
   const selected = currentSelectedCard === card;
   return <li key={card.cardId} class="stored-skill">
    <section class="skill-folio">
     <svg width="48" height="60" viewBox="0 0 48 60" fill="none" stroke="currentColor" stroke-linejoin="round" aria-hidden="true">
      <rect x="3" y="2" width="42" height="56" rx="6" fill="#103033"/>
      <path d="M8 13l6-6h20l6 6v34l-6 6H14l-6-6Z" opacity=".55"/>
      <path d="M24 24Q19 20 12 21V37Q19 36 24 40Q29 36 36 37V21Q29 20 24 24V40" stroke-width="2"/>
      <path d="M24 10l2 5 4 1-4 1-2 5-2-5-4-1 4-1Z" fill="currentColor"/>
     </svg>
     <section>
      <strong>{card.nameTranslations[currentCardLocale]}</strong>
      <p>{translateCardText('cards.indefinite')}</p>
     </section>
    </section>
    {isOpenWorld && card.grantsSkill===DISSECTION_SKILL && <p>{translateCardText('cards.recovery')}</p>}
    {showWorldTraining && card.grantsSkill===DISSECTION_SKILL && !card.learned && level===0
     && currentPlayerState.me.skills?.[DISSECTION_SKILL] == null && card.literacyRequired===1
     && card.currentLiteracy===literacy && <p>{translateCardText(
      missingLiteracy>0?'cards.dissectionFirst':'cards.dissectionNext'
     )} {translateCardText('cards.dissectionSp')}</p>}
    {card.learned ? <strong>{translateCardText('cards.learned')}</strong> : <>
     <div class="skill-check">
      <b class={missingLiteracy>0?'missing':''}>{missingLiteracy>0?translateCardText('cards.missing',{count:missingLiteracy}):translateCardText('cards.ready')}</b>
      {translateCardText('cards.requirement',{required:card.literacyRequired,current:card.currentLiteracy})}
     </div>
     <p>{translateCardText('cards.preview',{player,level:level??0})}</p>
     <button aria-expanded={selected} disabled={currentActionsDisabled||missingLiteracy>0}
      onClick={event=>{useTrigger.current=event.currentTarget;setCurrentSelectedCard(card);}}>{translateCardText('cards.use')}</button>
     {selected && <div class="skill-confirm" role="group" aria-label={translateCardText('cards.confirmTitle')}
      onKeyDown={event=>{
       if(event.key==='Escape'&&!currentRequestPending&&!currentUncertainRequest){
        event.stopPropagation();
        cancelCardUse();
       }
      }}>
      <p>{translateCardText(level===1?'cards.traceConfirm':'cards.confirm',{name:card.nameTranslations[currentCardLocale]})}</p>
      <button ref={cancelButton} class="secondary" disabled={currentRequestPending||currentUncertainRequest} onClick={cancelCardUse}>{translateCardText('cards.cancel')}</button>
      <button disabled={currentActionsDisabled} onClick={()=>void executeCurrentCardRequest(prepareSkillCardUse(card))}>{translateCardText('cards.confirmUse')}</button>
     </div>}
    </>}
   </li>;
  })}</ul>}
  {showEmptyStorage&&<div class="storage-empty">
   <strong>{translateCardText('cards.empty')}</strong>
   <p>{translateCardText('cards.find')}</p>
   {needsGuild && <p>{translateCardText('city.bookshopEntryRequirement')}</p>}
   {storageDestination && previewBookshop && <button type="button" class="secondary compact" disabled={currentActionsDisabled}
     onClick={() => {
       if (!currentPendingReference.current && allowsCardMutationRequest()) previewBookshop(storageDestination);
     }}>
     {translateCardText('city.showFacilityEntrance',{name:translateCardText(needsGuild ? 'city.guild' : 'city.bookshop')})}
   </button>}
  </div>}
  {learnedSkills.length > 0 && <details class="storage-learned-skills">
   <summary>{translateCardText('cards.learnedSummary', {
    name: owner?.nickname || owner?.name || translateCardText('cards.recipient'),
    count: learnedSkills.length,
   })}</summary>
   <p>{translateCardText('cards.usedHint')}</p>
   {onViewSkills && <button type="button" class="secondary compact" disabled={currentActionsDisabled}
     ref={button=>{
       // 카드 목록 조회 후 최초 복귀 때만 펼친다. 이후 직접 접은 상태는 유지한다.
       if (!button || !pendingSkillReturn?.current || currentActionsDisabled) return;
       const returningPlayer = pendingSkillReturn.current;
       pendingSkillReturn.current = null;
       if (returningPlayer !== owner?.id || !matchesCardSessionContext()) return;
       const details = button.closest('details');
       if (details) details.open = true;
       button.focus();
     }}
     onClick={()=>{
       if (!currentPendingReference.current && allowsCardMutationRequest()) onViewSkills();
     }}>{translateCardText('cards.viewSkills')}</button>}
   <ul>{learnedSkills.map(skill => <li key={skill.id}>{skill.name}<strong>Lv. {skill.level}</strong></li>)}</ul>
  </details>}
  {currentUncertainRequest&&<><p>{translateCardText('cards.uncertain')}</p><button disabled={currentRequestPending||!allowsCardMutationRequest()} onClick={()=>void executeCurrentCardRequest()}>{translateCardText('cards.retry')}</button></>}
  {currentRequestPending&&<p role="status">{translateCardText('cards.pending')}</p>}
  {currentCardNotice&&<p role="status">{noticeText(currentCardNotice,currentCardLocale,translateCardText)}</p>}
  {accessDenied && guildShortcut}
 </section>;
}

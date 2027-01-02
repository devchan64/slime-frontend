import {localizedCityResident} from '../client/mapText';
import {hasLocalCitizenship} from '../client/citizenship-summary-validation.mjs';
import {deliveryPlace} from '../client/delivery-place.mjs';
import {GUILD_FACILITY_KIND,localGuildEntrance} from './cityFacilityServices';
import {rememberDeliveryCities} from '../client/remote-delivery.mjs';
import {DeliveryEntrance} from './DeliveryEntrance';
import {matchesPreference} from "../client/guildPreferences";
import {questMaterialKey,questRewardKey} from './questReward';
import {parseTimedEventPage,validateTimedEventAction,type TimedEventPage,type TimedEventEntry, RANDOM_QUEST_TYPE} from '../client/timed-event-validation.mjs';
import {createPositionIdentity} from '../client/positionIdentity';
import {useEffect,useId,useRef,useState} from 'preact/hooks';
import {canUseTimedEvents} from '../client/timedEvents';
import type {Client} from '../client/api';
import type {Position, State} from '../client/types';
import {parseNpcDialogue,type NpcDialoguePage,type NpcQuestEntry} from '../client/npcDialogue';
import {noticeText,type Notice} from '../client/notice';
import {getLocale,useTranslation} from '../i18n';
import {QUEST_STATUS, QUEST_ACTION, QUEST_JOURNAL_CATEGORY} from '../client/quest-status.mjs';
import {FIELD_MODE} from '../client/travelContract';

const NPC_QUEST_PAGE_SIZE=5;
const RECEIVER_REQUIRED = 'RECEIVER_REQUIRED';
const GIVER_REQUIRED = 'GIVER_REQUIRED';
const CITIZENSHIP_REQUIRED = 'CITIZENSHIP_REQUIRED';

// 조회 당시의 시민권만 안내한다. 납품 가능 여부는 서버가 보낸 차단 조건을 따른다.
export function deliveryCitizenshipLabel(
  state: State | null | undefined, page: Pick<NpcDialoguePage, 'playerVersion' | 'serverTime'> | null,
  cityId: string, blockedReasons: readonly string[],
) {
  const confirmed = state && page && state.me.version === page.playerVersion &&
    !blockedReasons.includes(CITIZENSHIP_REQUIRED) &&
    hasLocalCitizenship(state.me.citizenshipSummary, cityId, state.serverTime) &&
    hasLocalCitizenship(state.me.citizenshipSummary, cityId, Math.max(state.serverTime, page.serverTime));
  return confirmed ? 'npc.citizenshipConfirmed' : 'npc.destinationCitizenship';
}

export function citizenshipGuildGuidance(
  buildings: import('../client/types').CityBuilding[] | undefined,
  displayedDelivery?: {kind: string; column: number; row: number},
) {
  const entrance = localGuildEntrance(buildings);
  if (!entrance) return undefined;
  const alreadyShown = displayedDelivery?.kind === GUILD_FACILITY_KIND && displayedDelivery.column === entrance.column &&
      displayedDelivery.row === entrance.row;
  return {entrance, showCoordinates: !alreadyShown};
}

export function questGiverEntrance(buildings: import('../client/types').CityBuilding[] | undefined, giverId: string) {
  const matches = buildings?.filter(building => building.facilityId && building.npcs?.some(npc => npc.id === giverId));
  if (matches?.length !== 1) return undefined;
  const building = matches[0];
  const name = building.npcs?.find(npc => npc.id === giverId)?.name;
  if (!name) return undefined;
  return {name, column: building.entrance.column, row: building.entrance.row};
}

// 현재 NPC가 보여 준 의뢰만 비교한다. 미수락 의뢰는 진행 중인 의뢰의 필요량에 더하지 않는다.
function sharedDeliveryNeeds(delivery: NpcQuestEntry, entries: NpcQuestEntry[]) {
  return delivery.items.flatMap(item=>{
    const remaining = item.owned - item.required;
    if (remaining < 0) return [];
    const accepted: string[] = [];
    let required = 0;
    const offers = [];
    for (const other of entries) {
      if (other.eventId === delivery.eventId) continue;
      const peer = other.items.find(candidate=>candidate.itemId === item.itemId);
      if (!peer || peer.owned !== item.owned) continue;
      if (other.status === QUEST_STATUS.accepted) {
        accepted.push(other.title);
        required += peer.required;
      } else if (other.status === QUEST_STATUS.available && other.canExecute && remaining < peer.required) {
        offers.push({item,remaining,required:peer.required,title:other.title,optional:true});
      }
    }
    if (Number.isSafeInteger(required) && remaining < required) {
      return [{item,remaining,required,title:accepted.join(', '),optional:false}];
    }
    return offers;
  });
}

// 현재 입구와 이미 표시된 시민권 발급처는 중복 선택하지 않는다.
export function canPreviewGiver(entrance: Position, map: State['map'] | undefined, here?: Position, guild?: Position) {
  return !!map?.safeTown && Number.isSafeInteger(entrance.column) && Number.isSafeInteger(entrance.row) &&
    entrance.column >= 0 && entrance.column < map.columns && entrance.row >= 0 && entrance.row < map.rows &&
    createPositionIdentity(entrance) !== createPositionIdentity(here) &&
    createPositionIdentity(entrance) !== createPositionIdentity(guild);
}

// 다음 페이지가 있거나 기한이 지난 응답은 전체 건수로 단정하지 않는다.
export function timedQuestCount(page: TimedEventPage, serverTime: number) {
  if (page.nextOffset !== null) return null;
  let count = 0;
  for (const entry of page.entries) {
    if (entry.status === QUEST_STATUS.accepted) {
      if (serverTime >= entry.deliveryDeadline) return null;
      count++;
    } else if (entry.status === QUEST_STATUS.available && entry.canExecute) {
      if (serverTime >= entry.acceptanceEndsAt) return null;
      count++;
    }
  }
  return count;
}

export function NpcDialogue({gameSessionClient,currentNpcIdentifier,currentNpcName,actionsAreDisabled,currentPlayerVersion,currentQuestCategory='main',onShowGuild,onShowGiver,embeddedPanelEnabled=false,parentPage}:{
  gameSessionClient:Client;currentNpcIdentifier:string;currentNpcName:string;actionsAreDisabled:boolean;currentPlayerVersion:number;currentQuestCategory?:'main'|'timed';embeddedPanelEnabled?:boolean;parentPage?:NpcDialoguePage|TimedEventPage|null;
  onShowGiver?: (entrance: Position) => void;
  onShowGuild?: (entrance: import('../client/types').Position) => void;
}){
  const {t:translateDialogueText,locale:currentDialogueLocale}=useTranslation();
  const descriptionPrefix=useId();
  const [currentDialoguePage,setCurrentDialoguePage]=useState<NpcDialoguePage|TimedEventPage|null>(null);
  const [currentDialogueNotice,setCurrentDialogueNotice]=useState<Notice>('');
  const [dialogueRequestPending,setDialogueRequestPending]=useState(false);
  const [dialoguePanelOpened,setDialoguePanelOpened]=useState(embeddedPanelEnabled);
  const [pendingDeliveryEntry,setPendingDeliveryEntry]=useState<NpcQuestEntry|TimedEventEntry|null>(null);
  const [selectedQuestIdentifier,setSelectedQuestIdentifier]=useState<string|null>(null);
  const [currentQuestPageIndex,setCurrentQuestPageIndex]=useState(0);
  const deliveryTrigger = useRef<HTMLButtonElement | null>(null);
  const focusDeliveryCancel = useRef(false);
  const confirmedDeliveryReference=useRef<NpcQuestEntry|TimedEventEntry|null>(null);
  // 직접 목록과 상세를 오갈 때만 새로 생성된 버튼에 한 번 초점을 돌려준다.
  const pendingQuestFocus = useRef<{listId:string|null} | null>(null);
  function focusQuestButton(button:HTMLButtonElement|null, listId:string|null) {
    if (!button || pendingQuestFocus.current?.listId !== listId) return;
    pendingQuestFocus.current = null;
    button.focus();
  }
  const activeDialogueReference=useRef(false);
  const pendingDialogueReference=useRef(false);
  const initialSessionReference=useRef({owner:gameSessionClient.tokens?.user_id,generation:gameSessionClient.state?.generation,epoch:gameSessionClient.state?.epoch,
    playerId:gameSessionClient.state?.me.id,location:gameSessionClient.state?.location.id,position:createPositionIdentity(gameSessionClient.state?.me.position)});
  function dialogueSessionMatches(){
    return activeDialogueReference.current&&gameSessionClient.tokens?.user_id===initialSessionReference.current.owner
      &&gameSessionClient.state?.generation===initialSessionReference.current.generation&&gameSessionClient.state?.me.id===initialSessionReference.current.playerId
      &&gameSessionClient.state?.epoch===initialSessionReference.current.epoch
      &&gameSessionClient.state?.location.id===initialSessionReference.current.location&&gameSessionClient.state?.me.mode===FIELD_MODE
      &&createPositionIdentity(gameSessionClient.state?.me.position)===initialSessionReference.current.position;
  }
  async function readTimedPage(requestedDialogueLocale: string,currentPageOffset: number) {
    return parseTimedEventPage(await gameSessionClient.request(`/v1/game/npcs/${encodeURIComponent(currentNpcIdentifier)}/timed-events?language=${requestedDialogueLocale}&offset=${currentPageOffset}`));
  }
  async function loadNpcDialogue(retainedDialogueNotice:Notice='',refreshPlayerState=false,currentPageOffset=0){
    if(pendingDialogueReference.current||!dialogueSessionMatches())return;
    clearDeliveryConfirmation();
    const requestedDialogueLocale=getLocale();
    const requestedPlayerVersion=gameSessionClient.state?.me.version;
    pendingDialogueReference.current=true;setDialogueRequestPending(true);setCurrentDialogueNotice(retainedDialogueNotice);
    try{
      if(refreshPlayerState){
        const refreshedPlayerState=await gameSessionClient.request('/v1/game/state');
        if(!dialogueSessionMatches())return;
        gameSessionClient.accept(refreshedPlayerState);
        if(!dialogueSessionMatches())return;
      }
      const receivedDialoguePage=currentQuestCategory===QUEST_JOURNAL_CATEGORY.timed?await readTimedPage(requestedDialogueLocale,currentPageOffset):parseNpcDialogue(await gameSessionClient.request(`/v1/game/npcs/${encodeURIComponent(currentNpcIdentifier)}/main-events?language=${requestedDialogueLocale}&includeDestination=true`));
      if(receivedDialoguePage.npc?.id!==currentNpcIdentifier)throw new Error('대화 NPC가 요청과 다릅니다.');
      if(dialogueSessionMatches()&&requestedDialogueLocale===getLocale()){
        if(currentQuestCategory===QUEST_JOURNAL_CATEGORY.main)rememberDeliveryCities(gameSessionClient,receivedDialoguePage);
        setCurrentDialoguePage(receivedDialoguePage);
      }
    }catch(currentRequestError){if(dialogueSessionMatches())setCurrentDialogueNotice(currentRequestError as Error);}
    finally{pendingDialogueReference.current=false;if(dialogueSessionMatches()){setDialogueRequestPending(false);if(requestedDialogueLocale!==getLocale()||requestedPlayerVersion!==gameSessionClient.state?.me.version)void loadNpcDialogue(retainedDialogueNotice);}}
  }
  function cancelDeliveryReview() {
    if (pendingDialogueReference.current || !confirmedDeliveryReference.current) return;
    clearDeliveryConfirmation();
    deliveryTrigger.current?.focus();
  }
  function clearDeliveryConfirmation(){
    focusDeliveryCancel.current = false;
    confirmedDeliveryReference.current=null;setPendingDeliveryEntry(null);
  }
  function selectDeliveryEntry(currentQuestEntry:NpcQuestEntry|TimedEventEntry){
    if(actionsAreDisabled||pendingDialogueReference.current||!dialogueSessionMatches()||!currentQuestEntry.canExecute
      ||currentDialoguePage?.playerVersion!==gameSessionClient.state?.me.version)return;
    focusDeliveryCancel.current = true;
    confirmedDeliveryReference.current=currentQuestEntry;setPendingDeliveryEntry(currentQuestEntry);
  }
  async function executeNpcQuest(currentQuestEntry:NpcQuestEntry|TimedEventEntry){
    if(actionsAreDisabled||pendingDialogueReference.current||!currentDialoguePage||!currentQuestEntry.canExecute||!dialogueSessionMatches()
      ||currentDialoguePage.playerVersion!==gameSessionClient.state?.me.version
      ||!currentDialoguePage.entries.some(currentListedEntry=>currentListedEntry===currentQuestEntry)
      ||(currentQuestEntry.action===QUEST_ACTION.complete&&confirmedDeliveryReference.current!==currentQuestEntry))return;
    clearDeliveryConfirmation();
    pendingDialogueReference.current=true;setDialogueRequestPending(true);setCurrentDialogueNotice('');
    const currentOriginalState=gameSessionClient.state;
    let questActionSucceeded=false;
    let failedQuestNotice:Notice='';
    try{
      const currentActionResponse=await gameSessionClient.request(`/v1/game/${currentQuestCategory===QUEST_JOURNAL_CATEGORY.timed?'timed-events':'main-events'}/${encodeURIComponent('offerId' in currentQuestEntry?currentQuestEntry.offerId:currentQuestEntry.eventId)}/${currentQuestEntry.action}`,
        {npcId:currentNpcIdentifier,expectedVersion:currentDialoguePage.playerVersion});
      if('offerId' in currentQuestEntry)validateTimedEventAction(currentActionResponse,currentQuestEntry,currentQuestEntry.action!,currentOriginalState);
      if(dialogueSessionMatches()){gameSessionClient.accept(currentActionResponse.state);questActionSucceeded=true;}
    }catch(currentRequestError){if(dialogueSessionMatches()){failedQuestNotice=currentRequestError as Error;setCurrentDialogueNotice(failedQuestNotice);}}
    finally{pendingDialogueReference.current=false;if(dialogueSessionMatches()){setDialogueRequestPending(false);setCurrentDialoguePage(null);}}
    // 실패 후에는 상태와 대화만 재조회하며 재료 전달 명령을 다시 실행하지 않는다.
    if(questActionSucceeded)await loadNpcDialogue();
    else if(failedQuestNotice&&dialogueSessionMatches())await loadNpcDialogue(failedQuestNotice,true);
  }
  useEffect(()=>{activeDialogueReference.current=true;return()=>{activeDialogueReference.current=false;};},[]);
  useEffect(()=>{if(dialoguePanelOpened&&!pendingDialogueReference.current)void loadNpcDialogue(currentDialogueNotice);},[dialoguePanelOpened,currentPlayerVersion,currentDialogueLocale,parentPage]);
  const [timedPreview,setTimedPreview]=useState<TimedEventPage|null>(null);
  // 접힌 버튼의 읽기 요청은 목록 열기와 분리한다. 실패하거나 다른 세션으로 넘어가면 배지를 생략한다.
  useEffect(()=>{
    if (currentQuestCategory!==QUEST_JOURNAL_CATEGORY.timed || dialoguePanelOpened || embeddedPanelEnabled) return;
    setTimedPreview(null);
    if (parentPage===null || actionsAreDisabled || !dialogueSessionMatches()) return;
    let cancelled=false;
    void readTimedPage(currentDialogueLocale,0).then(page=>{
      if (!cancelled && dialogueSessionMatches() && page.npc?.id===currentNpcIdentifier &&
          page.playerVersion===gameSessionClient.state?.me.version) setTimedPreview(page);
    }).catch(()=>{ /* 목록 버튼으로 다시 조회할 수 있다. */ });
    return ()=>{cancelled=true;};
  },[currentQuestCategory,dialoguePanelOpened,embeddedPanelEnabled,currentNpcIdentifier,currentPlayerVersion,currentDialogueLocale,parentPage,actionsAreDisabled]);
  // 현 버전의 타 도시 메인 납품만 요약한다. 시민권 보유 여부는 추정하지 않는다.
  const state = gameSessionClient.state;
  const previewCount = !dialoguePanelOpened && !actionsAreDisabled && timedPreview?.npc?.id===currentNpcIdentifier &&
    timedPreview.playerVersion===currentPlayerVersion && currentPlayerVersion===state?.me.version && dialogueSessionMatches()
    ? timedQuestCount(timedPreview,Math.max(state.serverTime ?? 0,timedPreview.serverTime)) : null;
  const currentMainDialogue = state?.map?.id && dialogueSessionMatches()
    && !dialogueRequestPending && !currentDialogueNotice && currentQuestCategory===QUEST_JOURNAL_CATEGORY.main
    && currentDialoguePage?.npc?.cityId===state.map.id && currentDialoguePage.npc.id===currentNpcIdentifier
    && currentDialoguePage.playerVersion===currentPlayerVersion && currentPlayerVersion===state.me.version;
  const showDeliverySummary = currentMainDialogue && state.me.openWorldOnly;
  const currentQuestEntries=currentDialoguePage?.entries??[];
  function questStatusLabel(entry: (typeof currentQuestEntries)[number]) {
    if (entry.status === QUEST_STATUS.locked && 'giverNpcId' in entry &&
        entry.blockedReasons.length === 1 && entry.blockedReasons[0] === GIVER_REQUIRED) {
      const giver = questGiverEntrance(gameSessionClient.state?.map?.buildings, entry.giverNpcId);
      if (giver) return translateDialogueText('npc.acceptFrom', {name: giver.name});
    }
    return translateDialogueText(entry.status === QUEST_STATUS.expired ? 'timedquests.expired' : `npc.${entry.status.toLowerCase()}`);
  }
  const currentQuestPageCount=Math.max(1,Math.ceil(currentQuestEntries.length/NPC_QUEST_PAGE_SIZE));
  const resolvedQuestPageIndex=Math.min(currentQuestPageIndex,currentQuestPageCount-1);
  const selectedQuestEntry=currentQuestEntries.find(currentQuestEntry=>('offerId' in currentQuestEntry?currentQuestEntry.offerId:currentQuestEntry.eventId)===selectedQuestIdentifier);
  // 현재 NPC의 최신 응답에서 실제로 수락 가능한 의뢰만 이어서 살펴본다.
  const followUpQuests = showDeliverySummary && selectedQuestEntry?.status===QUEST_STATUS.completed
    ? currentQuestEntries.filter(entry=>entry.status===QUEST_STATUS.available && entry.canExecute) : [];
  return <section class="npc-dialogue">
    {!embeddedPanelEnabled && <button class="secondary compact" disabled={actionsAreDisabled||dialogueRequestPending} aria-expanded={dialoguePanelOpened}
      onClick={()=>{clearDeliveryConfirmation();setDialoguePanelOpened(!dialoguePanelOpened);}}>{translateDialogueText(currentQuestCategory===QUEST_JOURNAL_CATEGORY.timed?'timedquests.talk':'npc.talk',{name:currentNpcName})}
      {previewCount!==null && <span class="timed-quest-count">{translateDialogueText('timedquests.offerCount',{count:previewCount})}</span>}
    </button>}
    {dialoguePanelOpened&&<div>
      {parentPage===undefined && <div class="npc-dialogue-heading">
        <div><h3>{localizedCityResident(currentNpcIdentifier,currentDialoguePage?.npc?.name ?? currentNpcName,currentDialogueLocale)}</h3>
          {currentDialoguePage&&<p>{translateDialogueText('npc.capacity',{count:currentDialoguePage.acceptedCount,max:currentDialoguePage.maximumAcceptedCount})}</p>}</div>
        <button class="secondary compact" disabled={actionsAreDisabled||dialogueRequestPending} onClick={()=>void loadNpcDialogue('',true)}>{translateDialogueText('journal.refresh')}</button></div>}
      {currentDialogueNotice&&<p role="alert">{noticeText(currentDialogueNotice,currentDialogueLocale,translateDialogueText)}</p>}
      {dialogueRequestPending&&<p role="status">{translateDialogueText('npc.pending')}</p>}
      {!dialogueRequestPending&&!currentDialoguePage&&<p>{translateDialogueText('npc.reload')}</p>}
      {currentDialoguePage&&!currentDialoguePage.entries.length&&<p>{translateDialogueText(currentQuestCategory===QUEST_JOURNAL_CATEGORY.timed?'timedquests.empty':'npc.empty')}</p>}
      {!selectedQuestEntry&&<>
        <ul class="npc-quest-summary-list">{currentQuestEntries.slice(resolvedQuestPageIndex*NPC_QUEST_PAGE_SIZE,(resolvedQuestPageIndex+1)*NPC_QUEST_PAGE_SIZE).map((currentQuestEntry,index)=>{
          const currentQuestIdentifier='offerId' in currentQuestEntry?currentQuestEntry.offerId:currentQuestEntry.eventId;
          const statusLabel = questStatusLabel(currentQuestEntry);
          const remoteDestination = showDeliverySummary && 'receiverNpcId' in currentQuestEntry &&
            currentQuestEntry.giverNpcId===currentNpcIdentifier && currentQuestEntry.items.length>0 &&
            currentQuestEntry.destination && currentQuestEntry.destination.cityId!==state.map.id &&
            (currentQuestEntry.status===QUEST_STATUS.available || currentQuestEntry.status===QUEST_STATUS.accepted)
            ? currentQuestEntry.destination : undefined;
          // 이야기 모드에서는 진행 중인 납품의 목적지만 표시한다. 입장·시민권 조건은 상세에서 확인한다.
          const storyDestination = currentMainDialogue && !state.me.openWorldOnly &&
            'receiverNpcId' in currentQuestEntry && currentQuestEntry.status===QUEST_STATUS.accepted &&
            currentQuestEntry.items.length>0 && currentQuestEntry.destination &&
            currentQuestEntry.destination.cityId!==state.map.id ? currentQuestEntry.destination : undefined;
          const descriptionId = remoteDestination || storyDestination ? `${descriptionPrefix}-delivery-${resolvedQuestPageIndex}-${index}` : undefined;
          return <li key={currentQuestIdentifier} style={descriptionId ? {minWidth:0,overflowWrap:'anywhere'} : undefined}>
          <button class="secondary" aria-describedby={descriptionId} aria-label={`${currentQuestEntry.title} · ${statusLabel}`}
            ref={button=>focusQuestButton(button,currentQuestIdentifier)}
            disabled={dialogueRequestPending} onClick={()=>{
              clearDeliveryConfirmation();
              pendingQuestFocus.current = {listId:null};
              setSelectedQuestIdentifier(currentQuestIdentifier);
            }}>
            {matchesPreference(currentQuestEntry,gameSessionClient.state?.map?.id,gameSessionClient.state?.me.worldGuild?.benefits?.preferences) && <span>{translateDialogueText("guild.preferred")}</span>}
            <strong>{currentQuestEntry.title}</strong><span>{statusLabel}</span>
          </button>
          {storyDestination && <small id={descriptionId}>{translateDialogueText('npc.destination',{
            city:storyDestination.cityNameTranslations[currentDialogueLocale],name:storyDestination.name,
          })}</small>}
          {remoteDestination && <div id={descriptionId}>
            {currentQuestEntry.items.map(item=><div key={item.itemId}><small>{translateDialogueText('npc.deliveryQuantity',{
              name:item.nameTranslations[currentDialogueLocale],owned:item.owned,required:item.required,
            })}</small></div>)}
            <small>{translateDialogueText('npc.deliveryCondition',{city:remoteDestination.cityNameTranslations[currentDialogueLocale]})}</small>
          </div>}
          </li>;
        })}</ul>
        {currentQuestPageCount>1&&<nav class="npc-quest-pages" aria-label={translateDialogueText('npc.questPages')}>
          <button class="secondary" disabled={dialogueRequestPending||resolvedQuestPageIndex===0} onClick={()=>setCurrentQuestPageIndex(resolvedQuestPageIndex-1)}>{translateDialogueText('npc.previousPage')}</button>
          <span>{translateDialogueText('npc.pageNumber',{current:resolvedQuestPageIndex+1,total:currentQuestPageCount})}</span>
          <button class="secondary" disabled={dialogueRequestPending||resolvedQuestPageIndex+1>=currentQuestPageCount} onClick={()=>setCurrentQuestPageIndex(resolvedQuestPageIndex+1)}>{translateDialogueText('npc.nextPage')}</button>
        </nav>}
      </>}
      {selectedQuestEntry&&<section class="npc-quest-detail" aria-label={translateDialogueText('npc.questDetail')}>
        <button key={selectedQuestIdentifier} class="secondary npc-quest-back" ref={button=>focusQuestButton(button,null)} disabled={dialogueRequestPending} onClick={()=>{
          clearDeliveryConfirmation();
          pendingQuestFocus.current = {listId:selectedQuestIdentifier};
          setSelectedQuestIdentifier(null);
        }}>{translateDialogueText('npc.backToList')}</button>
        {[selectedQuestEntry].map(currentQuestEntry=><div key={'offerId' in currentQuestEntry?currentQuestEntry.offerId:currentQuestEntry.eventId}>
        <div class="npc-quest-title">
          <h4>{currentQuestEntry.title}</h4>
          <small class={currentQuestEntry.canExecute ? 'is-ready' : undefined}>{questStatusLabel(currentQuestEntry)}</small>
        </div>
        <p class="npc-quest-speech">{currentQuestEntry.dialogue}</p>
        {'deliveryDeadline' in currentQuestEntry&&<><p>{translateDialogueText(currentQuestEntry.acceptedAt===null?'timedquests.acceptBefore':'timedquests.deliverBefore',{time:new Date((currentQuestEntry.acceptedAt===null?currentQuestEntry.acceptanceEndsAt:currentQuestEntry.deliveryDeadline)*1000).toLocaleString(currentDialogueLocale)})}</p>{currentQuestEntry.acceptedAt===null&&<p>{currentQuestEntry.type===RANDOM_QUEST_TYPE?translateDialogueText('timedquests.randomDeadline'):translateDialogueText('timedquests.seasonDeadline',{time:new Date(currentQuestEntry.deliveryDeadline*1000).toLocaleString(currentDialogueLocale)})}</p>}</>}
        <div class="npc-quest-terms">
        {'receiverNpcId' in currentQuestEntry && currentQuestEntry.status!==QUEST_STATUS.completed && <DeliveryEntrance map={gameSessionClient.state?.map} receiver={currentQuestEntry.destination ?? {npcId:currentQuestEntry.receiverNpcId}}/>}
        {currentQuestEntry.destination&&'cityNameTranslations' in currentQuestEntry.destination&&<p>{translateDialogueText('npc.destination',{city:currentQuestEntry.destination.cityNameTranslations[currentDialogueLocale],name:currentQuestEntry.destination.name})}</p>}
        {currentQuestEntry.destination&&'cityNameTranslations' in currentQuestEntry.destination&&currentQuestEntry.status!==QUEST_STATUS.completed&&currentQuestEntry.status!==QUEST_STATUS.expired&&
          !(currentQuestEntry.destination.cityId === gameSessionClient.state?.map?.id &&
            currentQuestEntry.blockedReasons.includes(CITIZENSHIP_REQUIRED)) &&
          <p>{translateDialogueText(deliveryCitizenshipLabel(
            state, currentDialoguePage, currentQuestEntry.destination.cityId, currentQuestEntry.blockedReasons,
          ), {city:currentQuestEntry.destination.cityNameTranslations[currentDialogueLocale]})}</p>}
        {currentQuestEntry.items.map(currentMaterialItem=><p class="npc-quest-material" key={currentMaterialItem.itemId}>{translateDialogueText(questMaterialKey(currentQuestEntry.status),{
          name:currentMaterialItem.nameTranslations[currentDialogueLocale],owned:currentMaterialItem.owned,required:currentMaterialItem.required})}</p>)}
        {currentQuestEntry.status!==QUEST_STATUS.expired&&<p class="npc-quest-reward">{translateDialogueText(questRewardKey(currentQuestEntry),{amount:currentQuestEntry.moneyP})}</p>}
        </div>
        {currentQuestEntry.blockedReasons.length>0&&<div class="npc-quest-requirements">
          <strong>{translateDialogueText('npc.requirementsTitle')}</strong>
        {currentQuestEntry.blockedReasons.map(reason => {
          const map = gameSessionClient.state?.map;
          const displayedDelivery = (reason === CITIZENSHIP_REQUIRED || reason === RECEIVER_REQUIRED) && 'receiverNpcId' in currentQuestEntry &&
            currentQuestEntry.status !== QUEST_STATUS.completed
            ? deliveryPlace(map, currentQuestEntry.destination ?? {npcId:currentQuestEntry.receiverNpcId}) : undefined;
          const guildGuide = reason === CITIZENSHIP_REQUIRED
            ? citizenshipGuildGuidance(map?.buildings, displayedDelivery) : undefined;
          const guild = guildGuide?.entrance;
          const giver = reason === GIVER_REQUIRED && 'giverNpcId' in currentQuestEntry
            ? questGiverEntrance(gameSessionClient.state?.map?.buildings, currentQuestEntry.giverNpcId)
            : undefined;
          const receiver = reason === RECEIVER_REQUIRED && currentQuestEntry.status === QUEST_STATUS.accepted
            ? displayedDelivery : undefined;
          const target = receiver ? {...receiver, name: receiver.npc} : giver;
          return <p class="is-warning" key={reason}>{giver
            ? translateDialogueText('npc.giverEntrance', giver)
            : translateDialogueText(`npc.${reason.toLowerCase().replaceAll('_','')}`)}
            {target && onShowGiver && canPreviewGiver(target, gameSessionClient.state?.map, gameSessionClient.state?.me.position,
              onShowGuild && currentQuestEntry.blockedReasons.includes(CITIZENSHIP_REQUIRED)
                ? localGuildEntrance(gameSessionClient.state?.map?.buildings) : undefined) &&
              <button class="secondary compact"
                disabled={actionsAreDisabled || dialogueRequestPending || currentDialoguePage?.playerVersion !== currentPlayerVersion}
                onClick={() => {
                  if (dialogueSessionMatches() && currentDialoguePage?.playerVersion === gameSessionClient.state?.me.version)
                    onShowGiver({column:target.column, row:target.row});
                }}>
                {translateDialogueText('npc.showGiver', {name:target.name})}
              </button>}
            {guild && guildGuide.showCoordinates && <strong> {translateDialogueText('city.guideEntrance',{
              name:translateDialogueText('city.guild'),column:guild.column,row:guild.row,
            })}</strong>}
            {guild && onShowGuild && <button class="secondary compact"
              disabled={actionsAreDisabled || dialogueRequestPending || currentDialoguePage?.playerVersion !== currentPlayerVersion}
              onClick={() => onShowGuild(guild)}>
              {translateDialogueText('city.showFacilityEntrance', {name: translateDialogueText('city.guild')})}
            </button>}
          </p>;
        })}
        </div>}
        {currentQuestEntry.action&&<button ref={deliveryTrigger} class="compact" disabled={actionsAreDisabled||dialogueRequestPending||!currentQuestEntry.canExecute||currentDialoguePage?.playerVersion!==currentPlayerVersion}
          onClick={()=>currentQuestEntry.action===QUEST_ACTION.complete?selectDeliveryEntry(currentQuestEntry):void executeNpcQuest(currentQuestEntry)}>{translateDialogueText(`npc.${currentQuestEntry.action}`)}</button>}
        {followUpQuests.length>0 && <div class="npc-quest-terms">
          <strong>{translateDialogueText('npc.nextOffer')}</strong>
          {followUpQuests.map(entry=>'eventId' in entry && <button key={entry.eventId} class="secondary compact"
            disabled={actionsAreDisabled || dialogueRequestPending} onClick={()=>{
              clearDeliveryConfirmation();
              setCurrentQuestPageIndex(Math.floor(currentQuestEntries.findIndex(candidate=>candidate===entry)/NPC_QUEST_PAGE_SIZE));
              pendingQuestFocus.current={listId:null};
              setSelectedQuestIdentifier(entry.eventId);
            }}>{entry.title} · {translateDialogueText(questRewardKey(entry),{amount:entry.moneyP})}</button>)}
        </div>}
      </div>)}
      </section>}
      {!selectedQuestEntry&&currentDialoguePage&&'nextOffset' in currentDialoguePage&&currentDialoguePage.nextOffset!==null&&<button disabled={actionsAreDisabled||dialogueRequestPending} onClick={()=>{setCurrentQuestPageIndex(0);void loadNpcDialogue('',false,(currentDialoguePage as TimedEventPage).nextOffset!);}}>{translateDialogueText('timedquests.next')}</button>}
      {pendingDeliveryEntry&&currentDialoguePage?.playerVersion===currentPlayerVersion&&<section aria-label={translateDialogueText('npc.deliveryReview')}
        onKeyDown={event => {
          if (event.key !== 'Escape' || event.isComposing) return;
          event.preventDefault();
          event.stopPropagation();
          cancelDeliveryReview();
        }}>
        <h4>{translateDialogueText('npc.deliveryReview')}: {pendingDeliveryEntry.title}</h4>
        <p>{translateDialogueText('npc.deliveryPlayer',{name:gameSessionClient.state?.me.name??''})}</p>
        {pendingDeliveryEntry.items.map(currentMaterialItem=><p key={currentMaterialItem.itemId}>{translateDialogueText('npc.deliveryMaterial',{
          name:currentMaterialItem.nameTranslations[currentDialogueLocale],quantity:currentMaterialItem.required})}
          {currentMaterialItem.owned >= currentMaterialItem.required && <> · {translateDialogueText('npc.deliveryRemaining',{
            remaining:currentMaterialItem.owned - currentMaterialItem.required})}</>}
        </p>)}
        {showDeliverySummary && currentDialoguePage && !('nextOffset' in currentDialoguePage) &&
          !('offerId' in pendingDeliveryEntry) && sharedDeliveryNeeds(pendingDeliveryEntry,currentDialoguePage.entries)
            .map(({item,remaining,required,title,optional})=>
              <p class={item.owned>=required?'is-warning':undefined}>
                {translateDialogueText(optional?'npc.optionalMaterial':'npc.activeMaterial',{title,required})}{' '}
                {translateDialogueText(item.owned>=required?'npc.materialShortAfter':'npc.materialAlreadyShort',{
                  name:item.nameTranslations[currentDialogueLocale],owned:item.owned,remaining,
                })}
              </p>)}
        <p>{translateDialogueText(questRewardKey(pendingDeliveryEntry),{amount:pendingDeliveryEntry.moneyP})}</p>
        <button disabled={actionsAreDisabled||dialogueRequestPending} onClick={()=>void executeNpcQuest(pendingDeliveryEntry)}>{translateDialogueText('npc.deliveryConfirm')}</button>
        <button class="secondary" disabled={dialogueRequestPending} onClick={cancelDeliveryReview}
          ref={button => {
            if (!button || !focusDeliveryCancel.current) return;
            focusDeliveryCancel.current = false;
            button.focus();
          }}>{translateDialogueText('npc.deliveryCancel')}</button>
      </section>}
      {!selectedQuestEntry&&currentQuestCategory===QUEST_JOURNAL_CATEGORY.main&&canUseTimedEvents(gameSessionClient.state?.me)&&<NpcDialogue parentPage={currentDialoguePage} gameSessionClient={gameSessionClient} currentNpcIdentifier={currentNpcIdentifier} currentNpcName={currentNpcName} actionsAreDisabled={actionsAreDisabled||dialogueRequestPending} currentPlayerVersion={currentPlayerVersion} currentQuestCategory="timed" onShowGiver={onShowGiver} onShowGuild={onShowGuild}/>}
    </div>}
  </section>;
}

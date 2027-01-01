import {journalReceiverName} from './journalReceiver';
import {JournalEntranceButton, type EntrancePreview} from './JournalEntranceButton';
import {CITIZENSHIP_STATUS,hasLocalCitizenship,validateCitizenshipSummary} from '../client/citizenship-summary-validation.mjs';
import {deliveryCityNames,requestMissingCities} from '../client/remote-delivery.mjs';
import {DeliveryEntrance} from './DeliveryEntrance';
import {detailedJournalPath} from '../client/player-record-paths.mjs';
import {questMaterialBalance,questMaterialKey,questRewardKey} from './questReward';
import {orderMainJournalEntries, renderJournalRecords, renderStoryRecords} from './journalRecords';
import {RefiningMissionPanel} from './RefiningMissionPanel';
import {TimedEventJournal} from './TimedEventJournal';
import {useEffect,useRef,useState} from 'preact/hooks';
import {canUseTimedEvents} from '../client/timedEvents';
import type {Client} from '../client/api';
import {parseMainEventJournal,type MainJournalPage} from '../client/mainEventJournal';
import {noticeText,type Notice} from '../client/notice';
import {getLocale,useTranslation} from '../i18n';
import {QUEST_STATUS, QUEST_JOURNAL_CATEGORY} from '../client/quest-status.mjs';

const DELIVERY_CITIZENSHIP = {
  unknown: 'journal.remoteDelivery',
  valid: 'journal.deliveryValid',
  inactive: 'journal.deliveryInactive',
  pending: 'journal.deliveryPending',
} as const;

// 시각 경계를 지난 오래된 기록으로 발급 여부를 추정하지 않는다.
function deliveryCitizenship(client: Client, cityId: string, page: MainJournalPage, serverNow?: number) {
  const state = client.state;
  const unknown = DELIVERY_CITIZENSHIP.unknown;
  if (!state?.me.citizenshipSummary || state.me.version !== page.playerVersion ||
      !Number.isFinite(state.serverTime) || serverNow === undefined || !Number.isFinite(serverNow)) return unknown;
  const now = Math.max(serverNow,state.serverTime,page.serverTime);
  try {
    const summary = validateCitizenshipSummary(state.me.citizenshipSummary);
    if (hasLocalCitizenship(summary,cityId,state.serverTime) && hasLocalCitizenship(summary,cityId,now)) {
      return DELIVERY_CITIZENSHIP.valid;
    }
    const records = summary.records.filter(record=>record.cityId===cityId);
    if (records.some(record=>record.startsAt<=now && now<record.expiresAt)) return unknown;
    if (records.some(record=>record.status===CITIZENSHIP_STATUS.pending && now<record.startsAt)) return DELIVERY_CITIZENSHIP.pending;
    if (records.every(record=>record.status===CITIZENSHIP_STATUS.expired && record.expiresAt<=state.serverTime)) {
      return DELIVERY_CITIZENSHIP.inactive;
    }
  } catch {
    return unknown;
  }
  return unknown;
}

export function MainEventJournal({serverNow,playerStateVersion,gameSessionClient,actionsAreDisabled,onShowDestinationCity,previewEntrance}:{serverNow?:number;playerStateVersion?:number;gameSessionClient:Client;actionsAreDisabled:boolean;previewEntrance?:EntrancePreview;onShowDestinationCity?:(currentCityIdentifier:string)=>void}) {
  const {t:translateJournalText,locale:currentJournalLocale}=useTranslation();
  const [,refreshNames]=useState(0);
  const deliveryNames=deliveryCityNames(gameSessionClient);
  const recordInput = useRef<HTMLInputElement>(null);
  const [recordQuery,setRecordQuery]=useState('');
  const timedAvailable=canUseTimedEvents(gameSessionClient.state?.me);
  const [selectedCategory,setCurrentJournalCategory]=useState<'main'|'timed'|'refining'>('main');
  const currentJournalCategory=selectedCategory===QUEST_JOURNAL_CATEGORY.timed&&!timedAvailable?'main':selectedCategory;
  // 한 번 연 목록은 지도 왕복과 분류 전환 중에도 페이지와 미확정 요청을 유지한다.
  const [openedJournalCategories,setOpenedJournalCategories]=useState({timed:false,refining:false});
  function selectJournalCategory(nextJournalCategory:typeof currentJournalCategory) {
    setCurrentJournalCategory(nextJournalCategory);
    if(nextJournalCategory!==QUEST_JOURNAL_CATEGORY.main)setOpenedJournalCategories(previousJournalCategories=>({...previousJournalCategories,[nextJournalCategory]:true}));
  }
  const [currentJournalPage,setCurrentJournalPage]=useState<MainJournalPage|null>(null);
  const [currentJournalNotice,setCurrentJournalNotice]=useState<Notice>('');
  const [journalRequestPending,setJournalRequestPending]=useState(false);
  const activeJournalReference=useRef(false);
  const pendingRequestReference=useRef(false);
  const initialSessionReference=useRef({owner:gameSessionClient.tokens?.user_id,generation:gameSessionClient.state?.generation,playerId:gameSessionClient.state?.me.id});
  function journalSessionMatches() {
    return activeJournalReference.current && gameSessionClient.tokens?.user_id===initialSessionReference.current.owner
      && gameSessionClient.state?.generation===initialSessionReference.current.generation
      && gameSessionClient.state?.me.id===initialSessionReference.current.playerId;
  }
  function deliveryGuidance(cityId: string, page: MainJournalPage) {
    const key = actionsAreDisabled || journalRequestPending || currentJournalNotice || !journalSessionMatches()
      ? DELIVERY_CITIZENSHIP.unknown
      : deliveryCitizenship(gameSessionClient, cityId, page, serverNow);
    if (key === DELIVERY_CITIZENSHIP.unknown) return translateJournalText(key);
    return <>{translateJournalText(key)} {translateJournalText('journal.deliveryArrival')}</>;
  }
  async function loadJournalEntries() {
    if(pendingRequestReference.current||!journalSessionMatches())return;
    const requestedJournalLocale=getLocale();
    pendingRequestReference.current=true;setJournalRequestPending(true);setCurrentJournalNotice('');
    try {
      const receivedJournalPage=parseMainEventJournal(await gameSessionClient.request(detailedJournalPath(requestedJournalLocale)));
      if (!journalSessionMatches() || requestedJournalLocale!==getLocale()) return;
      setCurrentJournalPage(receivedJournalPage);
      requestMissingCities(gameSessionClient,receivedJournalPage,()=>{
        if(journalSessionMatches())refreshNames(value=>value+1);
      });
    } catch(currentRequestError) {
      if(journalSessionMatches())setCurrentJournalNotice(currentRequestError as Error);
    } finally {
      pendingRequestReference.current=false;
      if(journalSessionMatches()){setJournalRequestPending(false);if(requestedJournalLocale!==getLocale())void loadJournalEntries();}
    }
  }
  useEffect(()=>{activeJournalReference.current=true;void loadJournalEntries();return()=>{activeJournalReference.current=false;};},[currentJournalLocale]);
  return <section class="quest-journal" aria-label={translateJournalText('journal.title')}>
    <div class="quest-categories" role="group" aria-label={translateJournalText('journal.title')}>
      {(['main','timed','refining'] as const).filter(key=>key!==QUEST_JOURNAL_CATEGORY.timed||timedAvailable).map(journalCategoryKey=>
        <button key={journalCategoryKey} class="secondary" aria-pressed={currentJournalCategory===journalCategoryKey}
          onClick={()=>selectJournalCategory(journalCategoryKey)}>
          {translateJournalText(journalCategoryKey===QUEST_JOURNAL_CATEGORY.main?'journal.mainCategory':journalCategoryKey===QUEST_JOURNAL_CATEGORY.timed?'journal.timedCategory':'journal.refiningCategory')}
        </button>)}
    </div>
    <div hidden={currentJournalCategory!==QUEST_JOURNAL_CATEGORY.main}>
    <div class="quest-journal-toolbar">
      {currentJournalPage?.acceptedCount!==undefined && <div class="quest-capacity">
        <strong role="status">{translateJournalText('journal.capacity',{count:currentJournalPage.acceptedCount,limit:currentJournalPage.maximumAcceptedCount!})}</strong>
        <progress aria-label={translateJournalText('journal.capacityHelp')} max={currentJournalPage.maximumAcceptedCount} value={currentJournalPage.acceptedCount}/>
      </div>}
      <button class="secondary compact" disabled={actionsAreDisabled||journalRequestPending} onClick={()=>void loadJournalEntries()}>{translateJournalText('journal.refresh')}</button>
    </div>
    {currentJournalPage?.acceptedCount!==undefined && <small>{translateJournalText('journal.capacityHelp')}</small>}
    {currentJournalPage?.acceptedCount!==undefined && currentJournalPage.acceptedCount>=currentJournalPage.maximumAcceptedCount! && <p>{translateJournalText('journal.capacityFull')}</p>}
    {!!currentJournalPage?.entries.length && <p><small>{translateJournalText('journal.help')}</small></p>}
    {currentJournalNotice && <p role="alert">{noticeText(currentJournalNotice,currentJournalLocale,translateJournalText)}</p>}
    {journalRequestPending && <p role="status">{translateJournalText('journal.loading')}</p>}
    {currentJournalPage && !currentJournalPage.storyScenes?.length && !currentJournalPage.entries.length && <p class="quest-empty-state">{translateJournalText('journal.empty')}</p>}
    {currentJournalPage && renderJournalRecords(orderMainJournalEntries(currentJournalPage.entries),translateJournalText('journal.pastRecords'),currentJournalEntry=><li key={currentJournalEntry.eventId}>
      <strong>{currentJournalEntry.title}</strong>
      <p>{translateJournalText(currentJournalEntry.status===QUEST_STATUS.completed?'journal.completed':'journal.accepted')}</p>
      <p>{translateJournalText('journal.receiver',{name:journalReceiverName(gameSessionClient.state?.me,currentJournalEntry.receiver)})}</p>
      {currentJournalEntry.status===QUEST_STATUS.accepted && gameSessionClient.state?.me.openWorldOnly &&
        currentJournalEntry.receiver.cityId!==gameSessionClient.state.map.id && <>
          {deliveryNames?.has(currentJournalEntry.receiver.cityId) && <p>{deliveryNames.get(currentJournalEntry.receiver.cityId)?.[currentJournalLocale]}</p>}
          <p>{deliveryGuidance(currentJournalEntry.receiver.cityId,currentJournalPage)}</p>
        </>}
      {currentJournalEntry.status===QUEST_STATUS.accepted&&<DeliveryEntrance map={gameSessionClient.state?.map} receiver={currentJournalEntry.receiver}/>}
      {currentJournalEntry.status===QUEST_STATUS.accepted && <JournalEntranceButton position={gameSessionClient.state?.me.position} map={gameSessionClient.state?.map}
        receiver={currentJournalEntry.receiver} disabled={actionsAreDisabled||journalRequestPending} preview={previewEntrance}/>}
      {currentJournalEntry.status===QUEST_STATUS.accepted&&onShowDestinationCity&&<button class="secondary compact" disabled={actionsAreDisabled} onClick={()=>onShowDestinationCity(currentJournalEntry.receiver.cityId)}>{translateJournalText('journal.showDestination')}</button>}
      {currentJournalEntry.items.map(currentMaterialItem=><p key={currentMaterialItem.itemId}>
        {currentJournalEntry.status===QUEST_STATUS.accepted && <strong>{questMaterialBalance(currentMaterialItem,translateJournalText)} · </strong>}{translateJournalText(questMaterialKey(currentJournalEntry.status),{name:currentMaterialItem.nameTranslations[currentJournalLocale],owned:currentMaterialItem.owned,required:currentMaterialItem.required})}
      </p>)}
      <p>{translateJournalText(questRewardKey(currentJournalEntry),{amount:currentJournalEntry.moneyP})}</p>
      <small>{translateJournalText(currentJournalEntry.status===QUEST_STATUS.completed?'journal.finishedAt':'journal.startedAt',
        {time:new Date((currentJournalEntry.completedAt??currentJournalEntry.acceptedAt)*1000).toLocaleString(currentJournalLocale)})}</small>
      {currentJournalEntry.materialsSufficient && <p>{translateJournalText('journal.materialsReady')}</p>}
    </li>)}
    {renderStoryRecords(currentJournalPage?.storyScenes, translateJournalText('journal.storyRecords'), translateJournalText('journal.storyRecordTime'), {
      input:recordInput, resetLabel:translateJournalText('journal.showAllRecords'),
      query:recordQuery, update:setRecordQuery, label:translateJournalText('journal.searchRecords'),
      resultCount:count=>count ? translateJournalText('journal.matchingScenes',{count})
        : translateJournalText('journal.noMatchingRecords'),
    })}
    </div>
    {timedAvailable && openedJournalCategories.timed && <div hidden={currentJournalCategory!==QUEST_JOURNAL_CATEGORY.timed}>
      <TimedEventJournal previewEntrance={previewEntrance} gameSessionClient={gameSessionClient} actionsAreDisabled={actionsAreDisabled} onShowDestinationCity={onShowDestinationCity}/>
    </div>}
    {openedJournalCategories.refining && <div hidden={currentJournalCategory!==QUEST_JOURNAL_CATEGORY.refining}>
      <RefiningMissionPanel gameSessionClient={gameSessionClient} actionsAreDisabled={actionsAreDisabled}
        playerStateVersion={playerStateVersion ?? gameSessionClient.state?.me.version ?? -1}/>
    </div>}
  </section>;
}

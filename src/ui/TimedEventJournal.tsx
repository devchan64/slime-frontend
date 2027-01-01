import {JournalEntranceButton, type EntrancePreview} from './JournalEntranceButton';
import {questMaterialBalance,questMaterialKey} from './questReward';
import {renderJournalRecords} from './journalRecords';
import {useEffect,useRef,useState} from 'preact/hooks';
import type {Client} from '../client/api';
import {parseTimedEventPage,type TimedEventPage} from '../client/timed-event-validation.mjs';
import {noticeText} from '../client/notice';
import {getLocale,useTranslation} from '../i18n';
import {QUEST_STATUS} from '../client/quest-status.mjs';

export function TimedEventJournal({gameSessionClient,actionsAreDisabled,onShowDestinationCity,previewEntrance}:{gameSessionClient:Client;actionsAreDisabled:boolean;previewEntrance?:EntrancePreview;onShowDestinationCity?:(currentCityIdentifier:string)=>void}){
 const {t:translateTimedText,locale:currentDisplayLocale}=useTranslation();
 const [journalPageOffsetHistory,setJournalPageOffsetHistory]=useState<number[]>([0]);
 const [currentJournalPage,setCurrentJournalPage]=useState<TimedEventPage|null>(null);
 const [currentRequestBusy,setCurrentRequestBusy]=useState(false);
 const [currentRequestError,setCurrentRequestError]=useState<Error|null>(null);
 const currentRequestActive=useRef(false);
 const currentComponentAlive=useRef(false);
 const currentOriginalSession=useRef([gameSessionClient.tokens?.user_id,gameSessionClient.state?.me.id,gameSessionClient.state?.generation]);
 function matchesTimedJournalSession(){return currentComponentAlive.current&&JSON.stringify(currentOriginalSession.current)===JSON.stringify([gameSessionClient.tokens?.user_id,gameSessionClient.state?.me.id,gameSessionClient.state?.generation]);}
 async function loadTimedJournalPage(requestedOffsetHistory:number[]=[0]){
  if(currentRequestActive.current||!matchesTimedJournalSession())return;
  const currentRequestedLocale=getLocale();currentRequestActive.current=true;setCurrentRequestBusy(true);setCurrentRequestError(null);
  try{
   const currentPageOffset=requestedOffsetHistory[requestedOffsetHistory.length-1];
   const currentReceivedPage=parseTimedEventPage(await gameSessionClient.request(`/v1/game/timed-events?language=${currentRequestedLocale}&offset=${currentPageOffset}`));
   if(currentReceivedPage.npc!==null)throw new Error('개인 기간 의뢰 기록이 아닙니다.');
   if(matchesTimedJournalSession()&&currentRequestedLocale===getLocale()){setCurrentJournalPage(currentReceivedPage);setJournalPageOffsetHistory(requestedOffsetHistory);}
  }catch(currentFailure){if(matchesTimedJournalSession())setCurrentRequestError(currentFailure as Error);}
  finally{currentRequestActive.current=false;if(matchesTimedJournalSession()){setCurrentRequestBusy(false);if(currentRequestedLocale!==getLocale())void loadTimedJournalPage();}}
 }
 useEffect(()=>{currentComponentAlive.current=true;return()=>{currentComponentAlive.current=false;};},[]);
 useEffect(()=>{void loadTimedJournalPage();},[currentDisplayLocale]);
 return <section aria-label={translateTimedText('timedquests.title')}>
  <div class="quest-journal-toolbar">
   <strong>{translateTimedText('timedquests.title')}</strong>
   <button class="secondary compact" disabled={actionsAreDisabled||currentRequestBusy} onClick={()=>void loadTimedJournalPage()}>{translateTimedText('journal.refresh')}</button>
  </div>
   {currentRequestError&&<p role="alert">{noticeText(currentRequestError,currentDisplayLocale,translateTimedText)}</p>}
   {currentRequestBusy&&<p role="status">{translateTimedText('journal.loading')}</p>}
   {currentJournalPage&&!currentJournalPage.entries.length&&<p class="quest-empty-state">{translateTimedText('timedquests.empty')}</p>}
   {currentJournalPage && renderJournalRecords(currentJournalPage.entries,translateTimedText('journal.pastRecords'),currentQuestEntry=><li key={currentQuestEntry.offerId}>
    <strong>{currentQuestEntry.title}</strong><p>{translateTimedText(currentQuestEntry.status===QUEST_STATUS.expired?'timedquests.expired':currentQuestEntry.status===QUEST_STATUS.completed?'journal.completed':'journal.accepted')}</p>
    <p>{translateTimedText('npc.destination',{city:currentQuestEntry.destination.cityNameTranslations[currentDisplayLocale],name:currentQuestEntry.destination.name})}</p>
    {currentQuestEntry.status===QUEST_STATUS.accepted && <JournalEntranceButton position={gameSessionClient.state?.me.position} map={gameSessionClient.state?.map}
      receiver={currentQuestEntry.destination} disabled={actionsAreDisabled||currentRequestBusy} preview={previewEntrance}/>}
    {currentQuestEntry.status===QUEST_STATUS.accepted&&onShowDestinationCity&&<button class="secondary compact" disabled={actionsAreDisabled||currentRequestBusy} onClick={()=>onShowDestinationCity(currentQuestEntry.destination.cityId)}>{translateTimedText('journal.showDestination')}</button>}
    <p>{translateTimedText('timedquests.deliverBefore',{time:new Date(currentQuestEntry.deliveryDeadline*1000).toLocaleString(currentDisplayLocale)})}</p>
    {currentQuestEntry.items.map(currentItemEntry=><p key={currentItemEntry.itemId}>{currentQuestEntry.status===QUEST_STATUS.accepted && <strong>{questMaterialBalance(currentItemEntry,translateTimedText)} · </strong>}{translateTimedText(questMaterialKey(currentQuestEntry.status),{name:currentItemEntry.nameTranslations[currentDisplayLocale],owned:currentItemEntry.owned,required:currentItemEntry.required})}</p>)}
    {currentQuestEntry.status!==QUEST_STATUS.expired&&<p>{translateTimedText(currentQuestEntry.status===QUEST_STATUS.completed?'journal.paid':'journal.reward',{amount:currentQuestEntry.moneyP})}</p>}
   </li>)}
   {currentJournalPage&&(currentJournalPage.nextOffset!=null||journalPageOffsetHistory.length>1)&&<nav class="record-page-navigation" aria-label={translateTimedText('timedquests.pagination')}>
    <button disabled={actionsAreDisabled||currentRequestBusy||journalPageOffsetHistory.length<=1} onClick={()=>void loadTimedJournalPage(journalPageOffsetHistory.slice(0,-1))}>{translateTimedText('timedquests.previous')}</button>
    <span role="status">{translateTimedText('timedquests.page',{page:journalPageOffsetHistory.length})}</span>
    <button disabled={actionsAreDisabled||currentRequestBusy||currentJournalPage.nextOffset===null} onClick={()=>void loadTimedJournalPage([...journalPageOffsetHistory,currentJournalPage.nextOffset!])}>{translateTimedText('timedquests.next')}</button>
   </nav>}
 </section>;
}

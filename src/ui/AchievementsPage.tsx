import {INITIAL_STORY_SEASON} from '../client/worldSeriesContract';
import {PLAYER_RECORD_PATHS} from '../client/player-record-paths.mjs';
import {characterStoryTitle} from '../client/protagonist';
import {SubstituteHuntPanel} from './SubstituteHuntPanel';
import { useEffect, useState } from 'preact/hooks';
import type { Client } from '../client/api';
import { noticeText, type Notice } from '../client/notice';
import { useTranslation } from '../i18n';
import { localizedSkill, type SkillDefinition } from '../client/skillText';
import { validateAchievementRewardLedger, validateAchievementCatalogRecords, validateAchievementSeasonHistory, localizedAchievement, type AchievementDefinition as Definition } from '../client/achievementText';
const ACHIEVEMENT_DISPLAY_SCOPE = {
  GENERAL: 'GENERAL',
  SEASONAL: 'SEASONAL',
  WORLD: 'WORLD',
} as const;
const DAILY_LOGIN_ACHIEVEMENT = 'login_today';
const MIGRATED_ACHIEVEMENT_SOURCE = 'achievement_migration';

const ACHIEVEMENT_LIST_PAGE_SIZE = 10;
const ACHIEVEMENT_HISTORY_PAGE_SIZE = 20;
type Scope = 'GENERAL' | 'SEASONAL';
type Progress = {completedAt:number|null;checklist:Record<string,{count:number}>};
type Ledger = {id:string;achievementId:string;scope:Scope;seasonId:string|null;amount:number;createdAt:number;sourceType:string};
type ArchivedAchievementSeason = {catalog:Record<string,Definition>;achievements:Record<string,Progress>;seasonalAchievements:Record<string,Progress>;cpLedger:Ledger[];spLedger:Ledger[]};
type Data = {history:Record<string,ArchivedAchievementSeason>;catalog:Record<string,Definition>;progress:Record<string,Progress>;season:string;storyProgress?:{percent:number}|null;seasonDisplay?:{number:number;names:Record<'ko'|'en',string>}|null;skills:Record<string,SkillDefinition>;cp:number;sp?:number;cpLedger:Ledger[];spLedger:Ledger[]};
export function AchievementsPage({client,disabled,onReturn}:{client:Client;disabled:boolean;onReturn:()=>unknown}){
  const {t,locale}=useTranslation();
  const [data,setData]=useState<Data|null>(null);
  const [currentAchievementNotice,setAchievementRequestNotice]=useState<Notice>('');
  const [attempt,setAttempt]=useState(0);
  const [selectedHistorySeason,setSelectedHistorySeason]=useState<string>('');
  const [currentAchievementPage,setCurrentAchievementPage]=useState(0);
  const [currentHistoryPage,setCurrentHistoryPage]=useState(0);
  const resetAchievementPages=()=>{setCurrentAchievementPage(0);setCurrentHistoryPage(0);};
  const [selectedScope,setScope]=useState<Scope|'WORLD'>(ACHIEVEMENT_DISPLAY_SCOPE.GENERAL);
  const [currentHuntMenuOpen,setCurrentHuntMenuOpen]=useState(false);
  useEffect(()=>{
    let cancelled=false;setAchievementRequestNotice('');setData(null);setSelectedHistorySeason('');resetAchievementPages();
    Promise.all([client.request(PLAYER_RECORD_PATHS.achievementCatalog),client.request(PLAYER_RECORD_PATHS.achievements)])
      .then(([catalog,progress])=>{validateAchievementCatalogRecords(catalog.achievements);validateAchievementRewardLedger(progress.cpLedger);validateAchievementRewardLedger(progress.spLedger === undefined ? [] : progress.spLedger);const currentHistoryRecords=progress.history === undefined ? {} : progress.history;validateAchievementSeasonHistory(currentHistoryRecords);if(!cancelled)setData({history:currentHistoryRecords,catalog:catalog.achievements,progress:progress.achievements,season:progress.seasonId,seasonDisplay:progress.seasonDisplay,storyProgress:progress.storyProgress,skills:catalog.skillDefinitions ?? {},cp:progress.cp,sp:progress.sp,cpLedger:progress.cpLedger,spLedger:progress.spLedger ?? []});})
      .catch(currentRequestError=>{if(!cancelled)setAchievementRequestNotice(currentRequestError as Error);});
    return ()=>{cancelled=true;};
  },[client,attempt]);
  const number=(value:number)=>value.toLocaleString(locale);
  const selectedHistoryRecord=selectedHistorySeason?data?.history[selectedHistorySeason]:undefined;
  const displayedProgressRecords=selectedHistoryRecord?{...selectedHistoryRecord.achievements,...selectedHistoryRecord.seasonalAchievements}:data?.progress;
  const displayedCatalogRecords=selectedHistoryRecord?selectedHistoryRecord.catalog:data?.catalog;
  const displayedRewardLedgers=selectedHistoryRecord??data;
  const catalog=displayedCatalogRecords?Object.fromEntries(Object.entries(displayedCatalogRecords).map(([id,d])=>[id,localizedAchievement(d,locale)])):{};
  const loginId='seasonal_daily_login';
  const seasonLabel = (seasonId:string) => client.state?.me.openWorldOnly && seasonId===INITIAL_STORY_SEASON
    ? t('achievements.world') : seasonId;
  const showWorld=!selectedHistoryRecord && !!catalog[loginId];
  const scope=selectedScope===ACHIEVEMENT_DISPLAY_SCOPE.WORLD&&!showWorld?ACHIEVEMENT_DISPLAY_SCOPE.GENERAL:selectedScope;
  const category=(id:string,stored:Scope)=>showWorld&&id===loginId?ACHIEVEMENT_DISPLAY_SCOPE.WORLD:stored;
  const items=Object.entries(catalog).filter(([id,d])=>category(id,d.scope)===scope);
  const completed=items.filter(([id])=>displayedProgressRecords?.[id]?.completedAt!=null).length;
  const ledger=displayedRewardLedgers?[...displayedRewardLedgers.cpLedger.map(entry=>({...entry,currency:'CP'})),...displayedRewardLedgers.spLedger.map(entry=>({...entry,currency:'SP'}))]
    .filter(entry=>category(entry.achievementId,entry.scope)===scope).sort((a,b)=>b.createdAt-a.createdAt||a.id.localeCompare(b.id)||a.currency.localeCompare(b.currency)):[];
  const achievementPageCount=Math.max(1,Math.ceil(items.length/ACHIEVEMENT_LIST_PAGE_SIZE));
  const historyPageCount=Math.max(1,Math.ceil(ledger.length/ACHIEVEMENT_HISTORY_PAGE_SIZE));
  return <main class="achievements-page"><div class="achievement-heading"><div><h1>{t('achievements.title')}</h1><p>{t('achievements.away')}</p></div><button disabled={disabled} onClick={onReturn}>{t('achievements.return')}</button></div>
    <button class="secondary" aria-expanded={currentHuntMenuOpen} onClick={()=>setCurrentHuntMenuOpen(!currentHuntMenuOpen)}>{t('hunts.substituteTitle')}</button>
    {currentHuntMenuOpen&&<SubstituteHuntPanel key={`${client.tokens?.user_id}:${client.state?.generation}:${client.state?.me.id}`} gameSessionClient={client} actionsAreDisabled={disabled}/>}
    {currentAchievementNotice?<p role="alert">{noticeText(currentAchievementNotice,locale,t)} <button class="secondary" onClick={()=>setAttempt(v=>v+1)}>{t('achievements.retry')}</button></p>:!data?<p role="status">{t('achievements.loading')}</p>:<>
      <section class="card achievement-overview" aria-label={t('achievements.balance')}>
        <div><strong>{t('achievements.balance')}</strong><p>{number(data.cp)} CP · {data.sp===undefined?t('achievements.unsupported'):number(data.sp)} SP</p></div>
        <p>{t('achievements.balanceHelp')}</p>
        <div class="growth-categories" role="group" aria-label={t('achievements.category')}>
          {Object.values(ACHIEVEMENT_DISPLAY_SCOPE).filter(value=>value!==ACHIEVEMENT_DISPLAY_SCOPE.WORLD||showWorld).map(value=><button key={value} class="secondary" aria-pressed={scope===value} onClick={()=>{setScope(value);resetAchievementPages();}}>{t(`achievements.${value.toLowerCase()}`)}</button>)}
        </div>
      </section>
      {Object.keys(data.history).length>0&&<label>{t('achievements.viewSeason')}
        <select value={selectedHistorySeason} onChange={currentSelectionEvent=>{setSelectedHistorySeason(currentSelectionEvent.currentTarget.value);resetAchievementPages();}}>
          <option value="">{t('achievements.currentSeason')}</option>
          {Object.keys(data.history).map(currentSeasonIdentifier=><option key={currentSeasonIdentifier} value={currentSeasonIdentifier}>{seasonLabel(currentSeasonIdentifier)}</option>)}
        </select>
      </label>}
      {selectedHistoryRecord&&<p role="status">{t('achievements.archivedHelp')}</p>}
      <section class="card" aria-label={t(`achievements.${scope.toLowerCase()}`)}>
        <h2>{t(`achievements.${scope.toLowerCase()}`)} <small>{t('achievements.completedCount',{done:completed,total:items.length})}</small></h2>
        {scope===ACHIEVEMENT_DISPLAY_SCOPE.SEASONAL&&!selectedHistoryRecord&&<p>{client.state?.me.openWorldOnly && data.season===INITIAL_STORY_SEASON ? t('achievements.world') : t('achievements.season',{season:data.seasonDisplay ? `${characterStoryTitle(data.seasonDisplay.number, t)}${data.storyProgress ? " · "+data.storyProgress.percent+"%" : ""}` : data.season})}</p>}
        {achievementPageCount>1&&<nav class="record-page-navigation" aria-label={t('achievements.pagination')}>
          <button class="secondary" disabled={currentAchievementPage===0} onClick={()=>setCurrentAchievementPage(currentPageIndex=>currentPageIndex-1)}>{t('achievements.previous')}</button>
          <span role="status">{t('achievements.page',{page:currentAchievementPage+1,total:achievementPageCount})}</span>
          <button class="secondary" disabled={currentAchievementPage+1>=achievementPageCount} onClick={()=>setCurrentAchievementPage(currentPageIndex=>currentPageIndex+1)}>{t('achievements.next')}</button>
        </nav>}
        {!items.length?<p>{t('achievements.empty')}</p>:items.slice(currentAchievementPage*ACHIEVEMENT_LIST_PAGE_SIZE,(currentAchievementPage+1)*ACHIEVEMENT_LIST_PAGE_SIZE).map(([id,d])=>{
          const progress=displayedProgressRecords?.[id];
          return <article class="achievement-item" key={id}><h3>{showWorld&&id===loginId?t('achievements.dailyLogin'):d.name} <small>{t(progress?.completedAt!=null?'achievements.complete':'achievements.inProgress')}</small></h3>
            {(d.cp>0||(d.sp??0)>0||(d.skills?.length??0)>0)&&<p>{t('achievements.reward')} · {[d.cp>0?`${number(d.cp)} CP`:null,d.sp?`${number(d.sp)} SP`:null].filter(Boolean).join(' · ')}{(d.skills??[]).map(id=>{
              const skill=data.skills[id];
              if(!skill)throw new Error(`업적 보상 지식 정의가 없습니다: ${id}`);
              return <span key={id}> · {t('achievements.skill',{name:localizedSkill(skill,locale).name})}</span>;
            })}</p>}
            <ul>{Object.entries(d.checklist).map(([key,c])=>{
              const description=showWorld&&id===loginId&&key===DAILY_LOGIN_ACHIEVEMENT?t('achievements.dailyLoginCondition'):c.description;
              const count=progress?.checklist[key]?.count??0;
              return <li key={key}><div class="achievement-progress-label"><span>{description}</span><strong>{number(count)} / {number(c.target)}</strong></div><progress value={count} max={c.target} aria-label={description} /></li>;
            })}</ul>
          </article>;
        })}

      </section>
      <details class="card achievement-history"><summary>{t('achievements.history',{count:ledger.length})}</summary>
        <p>{t('achievements.historyHelp')}</p>
        {historyPageCount>1&&<nav class="record-page-navigation" aria-label={t('achievements.historyPagination')}>
          <button class="secondary" disabled={currentHistoryPage===0} onClick={()=>setCurrentHistoryPage(currentPageIndex=>currentPageIndex-1)}>{t('achievements.previous')}</button>
          <span role="status">{t('achievements.page',{page:currentHistoryPage+1,total:historyPageCount})}</span>
          <button class="secondary" disabled={currentHistoryPage+1>=historyPageCount} onClick={()=>setCurrentHistoryPage(currentPageIndex=>currentPageIndex+1)}>{t('achievements.next')}</button>
        </nav>}
        {!ledger.length?<p>{t('achievements.noHistory')}</p>:<ul>{ledger.slice(currentHistoryPage*ACHIEVEMENT_HISTORY_PAGE_SIZE,(currentHistoryPage+1)*ACHIEVEMENT_HISTORY_PAGE_SIZE).map(entry=><li key={`${entry.currency}:${entry.id}`}>
          <div><strong>{!selectedHistoryRecord&&entry.achievementId===loginId?t('achievements.dailyLogin'):catalog[entry.achievementId]?.name??entry.achievementId}</strong><span>+{number(entry.amount)} {entry.currency}</span></div>
          <small>{entry.sourceType===MIGRATED_ACHIEVEMENT_SOURCE?t('achievements.supplement'):t('achievements.awarded')}{scope!==ACHIEVEMENT_DISPLAY_SCOPE.WORLD&&entry.seasonId?` · ${seasonLabel(entry.seasonId)}`:''} · {new Date(entry.createdAt*1000).toLocaleString(locale)}</small>
        </li>)}</ul>}

      </details>
    </>}
  </main>;
}

import {StoryCharacterPortrait} from './StoryCharacterPortrait';
import type {State} from '../client/types';
import {WorldSeasonNotice} from './WorldSeasonNotice';
import {EquipmentPreview} from './EquipmentPreview';
import {SeasonPoints} from './SeasonPoints';
import {ApiError} from '../client/response';
import {GAME_API_PATH,GAME_ERROR_CODE} from '../client/gameContract';
import {STORY_CHARACTER_TARGET_KEY} from '../client/storyCharacterContract';
import {characterStoryTitle} from '../client/protagonist';
import {useEffect,useState} from 'preact/hooks';
import type {Client} from '../client/api';
import {useTranslation} from '../i18n';

import {TRACE_SEASON, SAENYEOK_SEASON, FEINN_SEASON, INITIAL_STORY_SEASON, STORY_MODE, WORLD_STORY_MODE} from '../client/worldSeriesContract';

const WORLD_LABELS = {
  [TRACE_SEASON]: 'app.trace', [SAENYEOK_SEASON]: 'app.saenyeok', [FEINN_SEASON]: 'app.feinn',
  [INITIAL_STORY_SEASON]: 'player.garamStory',
} as const;

type Choice = {seasonId:string; number?:number;worldSeries?:{transitionPending?:boolean;equipmentPending?:boolean;worldStartingPoints?:{cp:number;sp:number};qualified:boolean;unlocked:boolean;progress?:{number:number}}; name:string|null; selected:boolean; created:boolean; worldStory:boolean; worldBound:boolean; dedicated?:boolean; [STORY_CHARACTER_TARGET_KEY]?:string};

export function StoryCharacterSelection({client,disabled,onWorld,serverNow}:{client:Client;serverNow?:number;disabled:boolean;onWorld?:()=>void}) {
  const {t,locale}=useTranslation();
  const [choices,setChoices]=useState<Choice[]>([]);
  const [busy,setBusy]=useState(false);
  const [failed,setFailed]=useState(false);
  const [deleteId,setDeleteId]=useState('');
  const [confirmation,setConfirmation]=useState('');
  const [deleteNotice,setDeleteNotice]=useState<'player.worldDeleted'|'player.worldDeleteError'|'player.worldWorkshopPending'|'player.worldSettlementPending'>();
  const [nickname,setNickname]=useState('');
  const [creating,setCreating]=useState<Choice>();
  const [creation,setCreation]=useState<{seasonActive:boolean;equipmentReady:boolean}|null>(null);
  const [rosterWorldSeason,setRosterWorldSeason]=useState<State['me']['worldSeason']>();
  const outsideSeasonWindow = rosterWorldSeason && serverNow !== undefined &&
    (serverNow < rosterWorldSeason.startsAt || serverNow >= rosterWorldSeason.endsAt);
  const creationNotice = outsideSeasonWindow || creation?.seasonActive === false
    ? 'player.worldCreationClosed'
    : creation?.equipmentReady === false ? 'player.worldEquipmentPending' : undefined;
  const bound=choices.find(choice=>choice.dedicated && choice.worldBound);
  const available=choices.filter(choice=>!choice.dedicated && choice.worldSeries?.qualified);
  useEffect(()=>{if(onWorld) void select();},[]);
  async function refreshCharacterRoster() {
    const roster=await client.request(GAME_API_PATH.switchStoryCharacter);
    if (roster.playerId!==client.state?.me.id || roster.generation!==client.state?.generation ||
        !Array.isArray(roster.characters)) throw new Error();
    const registeredCharacterChoices:Choice[] = roster.characters;
    setRosterWorldSeason(roster.worldSeason ?? undefined);
    setCreation(roster.worldCreation ?? null);
    setCreating(undefined);
    setNickname('');
    setChoices(onWorld ? [...registeredCharacterChoices, ...(roster.unplayedWorldCharacters ?? [])] : registeredCharacterChoices);
    return registeredCharacterChoices;
  }
  async function enterWorld(choice:Choice) {
    if (busy || disabled || !choice.worldSeries?.unlocked || (!choice.dedicated && creationNotice)) return;
    const previousPlayerGeneration = client.state?.generation;
    setBusy(true);
    setFailed(false);
    try {
      if (!choice.selected || !choice.dedicated) {
        await client.switchStoryCharacter(choice.seasonId,WORLD_STORY_MODE,choice.dedicated?undefined:nickname.trim());
      }
      if(client.state?.me.worldInheritance) setChoices(rows=>rows.map(row=>({...row,selected:!!row.dedicated})));
      else if(client.state?.me.openWorldOnly) onWorld?.();
      else setFailed(true);
    } catch {
      // 응답 유실 뒤 세대가 바뀌면 이전 생성 양식을 폐기하고 실제 선택 명단만 다시 읽는다.
      if (client.state?.generation !== previousPlayerGeneration) {
        setChoices([]);
        setCreating(undefined);
        setNickname('');
        try {
          await refreshCharacterRoster();
          return;
        } catch {
          setFailed(true);
        }
      } else {
        setFailed(true);
      }
    } finally {
      setBusy(false);
    }
  }
  function resetDelete(){
    setDeleteId('');
    setConfirmation('');
  }
  // 스토리에서 삭제하면 세대가 그대로이므로 현재 명단에서 대상 ID가 사라졌는지 확인한다.
  async function recoverDeletionResult(deletedPlayerId:string) {
    setChoices([]);
    try {
      const currentCharacterChoices = await refreshCharacterRoster();
      const selectedCharacterExists = currentCharacterChoices.some(row =>
        row.selected && row[STORY_CHARACTER_TARGET_KEY] === client.state?.me.id);
      const deletedCharacterAbsent = currentCharacterChoices.every(row =>
        row[STORY_CHARACTER_TARGET_KEY] && row[STORY_CHARACTER_TARGET_KEY] !== deletedPlayerId);
      return selectedCharacterExists && deletedCharacterAbsent;
    } catch {
      return false;
    }
  }
  async function removeCharacter(choice:Choice) {
    if (busy || disabled || !choice[STORY_CHARACTER_TARGET_KEY] || choice[STORY_CHARACTER_TARGET_KEY]!==deleteId || confirmation!==choice.name) return;
    setBusy(true);
    setDeleteNotice(undefined);
    setFailed(false);
    try {
      await client.deleteWorldCharacter(choice[STORY_CHARACTER_TARGET_KEY],confirmation);
      setDeleteNotice('player.worldDeleted');
      setChoices([]);
      // 삭제는 확정됐다. 명단 조회 실패 시 삭제를 반복하지 않고 새로고침을 제공한다.
      if (onWorld) {
        try { await refreshCharacterRoster(); }
        catch { setFailed(true); }
      }
    } catch (error) {
      if (error instanceof ApiError && error.code === GAME_ERROR_CODE.worldWorkshopPending) {
        setDeleteNotice('player.worldWorkshopPending');
      } else if (error instanceof ApiError && error.code === GAME_ERROR_CODE.worldSettlementPending) {
        setDeleteNotice('player.worldSettlementPending');
      } else {
        const deletionWasConfirmed = await recoverDeletionResult(choice[STORY_CHARACTER_TARGET_KEY]);
        setDeleteNotice(deletionWasConfirmed ? 'player.worldDeleted' : 'player.worldDeleteError');
      }
    } finally {
      resetDelete();
      setBusy(false);
    }
  }
  async function select(choice?:Choice) {
    if (busy || disabled) return;
    resetDelete();
    setDeleteNotice(undefined);
    if (choice && (choice.dedicated || choice.seasonId !== INITIAL_STORY_SEASON)) return;
    setBusy(true);
    setFailed(false);
    try {
      if (choice) {
        await client.switchStoryCharacter(choice.seasonId,STORY_MODE);
        setChoices([]);
        if (client.state?.me.achievementSeasonId===choice.seasonId) window.location.hash="#/players";
      } else {
        await refreshCharacterRoster();
      }
    } catch {
      setChoices([]);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  const characterManagementControls = <>
    <SeasonPoints key={JSON.stringify([client.state?.generation,client.state?.me.id,client.state?.me.worldSeason?.startsAt])} client={client} disabled={disabled||busy}/>
    {client.state?.me.openWorldOnly && <EquipmentPreview key={JSON.stringify([client.state.generation,client.state.me.id,client.state.me.worldSeason?.startsAt])} client={client} disabled={disabled||busy}/>}
    <button class="secondary compact" disabled={disabled || busy} onClick={()=>select()}>{t(onWorld ? 'player.refreshWorldRoster' : 'player.storyChoose')}</button>
  </>;
  return <section aria-busy={busy}>
    {!onWorld && characterManagementControls}
    {onWorld && rosterWorldSeason && serverNow !== undefined &&
      <WorldSeasonNotice season={rosterWorldSeason} now={serverNow} locale={locale} t={t}/>}
    {deleteNotice && <p role="status">{t(deleteNotice)}</p>}
    {failed && <p role="alert">{t('player.storyError')}</p>}
    {onWorld && !bound && choices.length>0 && <>
      <h2 class="story-heading">{t('player.worldChooseBase')}</h2>
      <p class="world-choice-hint">{t('player.worldSeparateCharacter')}</p>
      {creationNotice && <p role="status">{t(creationNotice)}</p>}
      {!available.length && <p>{t('player.seriesIncomplete')}</p>}
      <div class="start-roster world-base-options">
        {available.map(choice=>{
          const portraitStoryKey = WORLD_LABELS[choice.seasonId as keyof typeof WORLD_LABELS];
          const isCurrentChoice = creating?.seasonId === choice.seasonId;
          return <button key={choice.seasonId} disabled={disabled||busy||!!creationNotice||!!client.state?.me.worldInheritance||!choice.worldSeries?.unlocked}
            aria-pressed={isCurrentChoice}
            onClick={()=>{if (!isCurrentChoice) {setCreating(choice);setNickname('')}}}>
            <StoryCharacterPortrait story={portraitStoryKey}/>
            <strong>{t(choice.seasonId===INITIAL_STORY_SEASON ? 'player.worldBaseGaram' : portraitStoryKey)}</strong>
            {choice.worldSeries?.worldStartingPoints && <span>{t('player.worldPoints',choice.worldSeries.worldStartingPoints)}</span>}
          </button>;
        })}
      </div>
      <details class="world-choice-details"><summary>{t('player.worldBonusGuide')}</summary>
        <p>{t('player.worldHelp')}</p>
      </details>
      {creating && !creationNotice && <form onSubmit={event=>{event.preventDefault();if(nickname.trim()) void enterWorld(creating)}}>
        <label>{t('player.worldName')}<input required maxLength={20} value={nickname} disabled={disabled||busy}
          onInput={event=>setNickname(event.currentTarget.value)}/></label>
        <p role="status">{t(creating.seasonId===INITIAL_STORY_SEASON ? 'player.worldBaseGaram' : WORLD_LABELS[creating.seasonId as keyof typeof WORLD_LABELS])}
          {creating.worldSeries?.worldStartingPoints && ` · ${t('player.worldPoints',creating.worldSeries.worldStartingPoints)}`}</p>
        {nickname.trim() && <p>{t('player.worldConfirm',{name:nickname.trim()})}</p>}
        <button disabled={disabled||busy||!nickname.trim()}>{t('player.worldCreate')}</button>
      </form>}
    </>}
    {choices.filter(choice=>!onWorld||choice.dedicated).map(choice=>choice.dedicated ? <div key="dedicated">
      <h3 class="story-heading">{t('player.worldBound')}</h3>
      <p class="world-current-name">{choice.name}</p>
      {onWorld && choice.worldSeries?.transitionPending && <p role="status">
        {t(choice.worldSeries.equipmentPending ? 'player.seasonEquipmentPending' : 'player.seasonTransitionPending')}
      </p>}
      {onWorld && <button disabled={disabled||busy||!!client.state?.me.worldInheritance||!choice.worldSeries?.unlocked} onClick={()=>void enterWorld(choice)}>{t('player.worldEnter')}</button>}
      {choice.created && choice.worldBound && choice[STORY_CHARACTER_TARGET_KEY] && (deleteId===choice[STORY_CHARACTER_TARGET_KEY] ?
        <fieldset disabled={busy||disabled}>
          <legend>{t('player.worldDelete')}</legend>
          <p>{t('player.worldDeleteWarning')}</p>
          <label>{t('player.worldDeleteName',{name:choice.name??''})}
            <input autoComplete="off" maxLength={20} value={confirmation}
              onInput={event=>setConfirmation(event.currentTarget.value)}/>
          </label>
          <button class="secondary" onClick={resetDelete}>{t('player.worldDeleteCancel')}</button>
          <button disabled={!confirmation||confirmation!==choice.name}
            onClick={()=>void removeCharacter(choice)}>{t('player.worldDeleteConfirm')}</button>
        </fieldset> :
        <button class="secondary" disabled={busy||disabled} onClick={()=>setDeleteId(choice[STORY_CHARACTER_TARGET_KEY]!)}>
          {t('player.worldDelete')}
        </button>)}
    </div> : <div key={choice.seasonId}>
      <button disabled={choice.seasonId !== INITIAL_STORY_SEASON || disabled || busy} onClick={()=>select(choice)}>
        {characterStoryTitle(choice.number??choice.worldSeries?.progress?.number??1, t)} · {choice.seasonId === INITIAL_STORY_SEASON ? choice.name || t('player.storyNew') : t('app.startLocked')}
      </button>
    </div>)}
    {onWorld && <div class="world-roster-tools">{characterManagementControls}</div>}
  </section>;
}

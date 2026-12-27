import {ConfirmationButton} from './ConfirmationButton';
import {STORY_CHARACTER_TARGET_KEY} from '../client/storyCharacterContract';
import {characterStoryTitle} from '../client/protagonist';
import {useState} from 'preact/hooks';
import type {Client} from '../client/api';
import {useTranslation} from '../i18n';

import {WORLD_STORY_MODE as WORLD_STORY} from '../client/worldSeriesContract';

type Choice = {seasonId:string; number:number; name:string|null; selected:boolean; created:boolean; worldStory:boolean; worldBound:boolean; dedicated?:boolean; [STORY_CHARACTER_TARGET_KEY]?:string};

export function StoryCharacterSelection({client,disabled,world}:{client:Client;disabled:boolean;world:boolean}) {
  const {t}=useTranslation();
  const [choices,setChoices]=useState<Choice[]>([]);
  const [name,setName]=useState('');
  const [busy,setBusy]=useState(false);
  const [failed,setFailed]=useState(false);
  const [deleteId,setDeleteId]=useState('');
  const [confirmation,setConfirmation]=useState('');
  const [deleteNotice,setDeleteNotice]=useState<'player.worldDeleted'|'player.worldDeleteError'>();
  function resetDelete(){
    setDeleteId('');
    setConfirmation('');
  }
  async function removeCharacter(choice:Choice) {
    if (busy || disabled || !choice[STORY_CHARACTER_TARGET_KEY] || choice[STORY_CHARACTER_TARGET_KEY]!==deleteId || confirmation!==choice.name) return;
    setBusy(true);
    try {
      await client.deleteWorldCharacter(choice[STORY_CHARACTER_TARGET_KEY],confirmation);
      setDeleteNotice('player.worldDeleted');
    } catch {
      setDeleteNotice('player.worldDeleteError');
    } finally {
      resetDelete();
      setChoices([]);
      setBusy(false);
    }
  }
  async function select(choice?:Choice,mode:'SEASON'|'WORLD_STORY'='SEASON') {
    if (busy || disabled) return;
    resetDelete();
    setDeleteNotice(undefined);
    const nickname=choice?.dedicated && !choice.created ? name.trim() : undefined;
    if (nickname==='') return;
    setBusy(true);
    setFailed(false);
    try {
      if (choice) {
        await client.switchStoryCharacter(choice.seasonId,mode,nickname);
        setChoices([]);
        setName('');
        if (choice.dedicated || client.state?.me.achievementSeasonId===choice.seasonId) window.location.hash="#/players";
      } else {
        const roster=await client.request('/v2/players/me/story-characters');
        if (roster.playerId!==client.state?.me.id || roster.generation!==client.state?.generation ||
            !Array.isArray(roster.characters)) throw new Error();
        setChoices(roster.characters);
      }
    } catch {
      setChoices([]);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return <section aria-busy={busy}>
    <button disabled={disabled || busy} onClick={()=>select()}>{t('player.storyChoose')}</button>
    {deleteNotice && <p role="status">{t(deleteNotice)}</p>}
    {failed && <p role="alert">{t('player.storyError')}</p>}
    {!!choices.length && <p>{t('player.storyHelp')}</p>}
    {choices.map(choice=>choice.dedicated ? <div key="dedicated">
      <h3>{t('player.seriesTitle')}</h3>
      {choice.created ? <p>{t('player.worldBound')} · {choice.name}</p> : <>
        <p>{t('player.worldHelp')}</p>
        <label>{t('player.worldName')} <input maxLength={20} value={name} disabled={disabled||busy}
          onInput={event=>setName(event.currentTarget.value)}/></label>
      </>}
      {choice.created
        ? <button disabled={disabled||busy||choice.selected||!choice.worldStory}
            onClick={()=>select(choice,WORLD_STORY)}>{t('player.worldEnter')}</button>
        : <ConfirmationButton disabled={disabled||busy||choice.selected||!choice.worldStory||!name.trim()}
            label={t('player.worldCreate')} description={t('player.worldConfirm',{name:name.trim()})}
            onConfirm={()=>void select(choice,WORLD_STORY)}/>}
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
      <button disabled={disabled || busy || (choice.selected && !world)} onClick={()=>select(choice)}>
        {characterStoryTitle(choice.number, t)} · {choice.name || t('player.storyNew')}
      </button>
    </div>)}
  </section>;
}

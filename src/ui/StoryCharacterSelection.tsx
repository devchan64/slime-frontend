import {useState} from 'preact/hooks';
import type {Client} from '../client/api';
import {useTranslation} from '../i18n';

type Choice = {seasonId:string; number:number; name:string|null; selected:boolean; created:boolean; worldStory:boolean; worldBound:boolean};

export function StoryCharacterSelection({client,disabled,world}:{client:Client;disabled:boolean;world:boolean}) {
  const {t}=useTranslation();
  const [choices,setChoices]=useState<Choice[]>([]);
  const [busy,setBusy]=useState(false);
  const [failed,setFailed]=useState(false);
  async function select(choice?:Choice,mode:'SEASON'|'WORLD_STORY'='SEASON') {
    if (busy || disabled) return;
    if (choice && mode==='WORLD_STORY' && !choice.worldBound &&
        !window.confirm(t('player.worldConfirm',{name:choice.name || t('player.storySeason',{number:choice.number})}))) return;
    setBusy(true);
    setFailed(false);
    try {
      if (choice) {
        await client.switchStoryCharacter(choice.seasonId,mode);
        if (client.state?.me.achievementSeasonId===choice.seasonId) window.location.hash="#/players";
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
    {failed && <p role="alert">{t('player.storyError')}</p>}
    {!!choices.length && <p>{t('player.storyHelp')}</p>}
    {choices.map(choice=><div key={choice.seasonId}>
      <button disabled={disabled || busy || (choice.selected && !world)} onClick={()=>select(choice)}>
        {t('player.storySeason',{number:choice.number})} · {choice.name || t('player.storyNew')}
      </button>
      {choice.worldBound && <small>{t('player.worldBound')}</small>}
      {choice.worldStory && <button disabled={disabled || busy || (choice.selected && world)}
        onClick={()=>select(choice,'WORLD_STORY')}>{t('player.seriesTitle')} · {choice.name}</button>}
    </div>)}
  </section>;
}

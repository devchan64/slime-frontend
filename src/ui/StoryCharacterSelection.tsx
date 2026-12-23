import {useState} from 'preact/hooks';
import type {Client} from '../client/api';
import {useTranslation} from '../i18n';

type Choice = {seasonId:string; number:number; name:string|null; selected:boolean; created:boolean; worldStory:boolean; worldBound:boolean; dedicated?:boolean};

export function StoryCharacterSelection({client,disabled,world}:{client:Client;disabled:boolean;world:boolean}) {
  const {t}=useTranslation();
  const [choices,setChoices]=useState<Choice[]>([]);
  const [name,setName]=useState('');
  const [busy,setBusy]=useState(false);
  const [failed,setFailed]=useState(false);
  async function select(choice?:Choice,mode:'SEASON'|'WORLD_STORY'='SEASON') {
    if (busy || disabled) return;
    const nickname=choice?.dedicated && !choice.created ? name.trim() : undefined;
    if (nickname!==undefined && (!nickname || !window.confirm(t('player.worldConfirm',{name:nickname})))) return;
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
    {failed && <p role="alert">{t('player.storyError')}</p>}
    {!!choices.length && <p>{t('player.storyHelp')}</p>}
    {choices.map(choice=>choice.dedicated ? <div key="dedicated">
      <h3>{t('player.seriesTitle')}</h3>
      {choice.created ? <p>{t('player.worldBound')} · {choice.name}</p> : <>
        <p>{t('player.worldHelp')}</p>
        <label>{t('player.worldName')} <input maxLength={20} value={name} disabled={disabled||busy}
          onInput={event=>setName(event.currentTarget.value)}/></label>
      </>}
      <button disabled={disabled||busy||choice.selected||!choice.worldStory||(!choice.created&&!name.trim())}
        onClick={()=>select(choice,'WORLD_STORY')}>{t(choice.created?'player.worldEnter':'player.worldCreate')}</button>
    </div> : <div key={choice.seasonId}>
      <button disabled={disabled || busy || (choice.selected && !world)} onClick={()=>select(choice)}>
        {t('player.storySeason',{number:choice.number})} · {choice.name || t('player.storyNew')}
      </button>
    </div>)}
  </section>;
}

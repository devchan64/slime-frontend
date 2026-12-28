import type {ComponentChildren} from 'preact';
import {useState} from 'preact/hooks';
import type {Client} from '../client/api';
import type {State} from '../client/types';
import {GAME_API_PATH} from '../client/gameContract';
import {TRACE_SEASON, INITIAL_STORY_SEASON, STORY_MODE, WORLD_STORY_MODE} from '../client/worldSeriesContract';
import {useTranslation} from '../i18n';

const PAGE = {createTrace:'createTrace',home: 'home', stories: 'stories', settings: 'settings', player: 'player'} as const;
const LOCKED_STORIES = ['app.meari', 'app.saenyeok', 'app.feinn', 'app.signa'] as const;

type Props = {
  client: Client;
  me: State['me'];
  disabled: boolean;
  settings: ComponentChildren;
  children: ComponentChildren;
};

// 공개 샘플은 시즌 정보가 없으므로 현재 플레이어로 계속한다.
function isGaram(me: State['me']) {
  return me.playMode !== WORLD_STORY_MODE &&
    (me.achievementSeasonId === undefined || me.achievementSeasonId === INITIAL_STORY_SEASON);
}

export function StartMenu({client, me, disabled, settings, children}: Props) {
  const {t} = useTranslation();
  const [page, setPage] = useState<typeof PAGE[keyof typeof PAGE]>(PAGE.home);
  const [switching, setSwitching] = useState(false);
  const [failed, setFailed] = useState(false);

  const [nickname,setNickname]=useState('');
  async function chooseTrace(create=false) {
    if (disabled || switching) return;
    setFailed(false);
    setSwitching(true);
    try {
      if (me.achievementSeasonId !== TRACE_SEASON) {
        if (!create) {
          const roster=await client.request(GAME_API_PATH.switchStoryCharacter);
          if (!roster.characters.some((entry:{seasonId:string})=>entry.seasonId===TRACE_SEASON)) {
            setPage(PAGE.createTrace);
            return;
          }
        }
        await client.switchStoryCharacter(TRACE_SEASON, STORY_MODE, create ? nickname.trim() : undefined);
      }
      if (client.state?.me.achievementSeasonId===TRACE_SEASON) setPage(PAGE.player);
      else setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setSwitching(false);
    }
  }

  async function chooseGaram() {
    if (disabled || switching) return;
    setFailed(false);
    if (isGaram(me)) {
      setPage(PAGE.player);
      return;
    }
    setSwitching(true);
    try {
      await client.switchStoryCharacter(INITIAL_STORY_SEASON, STORY_MODE);
      if (client.state && isGaram(client.state.me)) setPage(PAGE.player);
      else setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setSwitching(false);
    }
  }

  const lock = <small><span aria-hidden="true">🔒 </span>{t('app.startLocked')}</small>;
  if (page===PAGE.createTrace) return <main class="lobby start-menu">
    <form class="card" onSubmit={event=>{event.preventDefault(); if(nickname.trim()) void chooseTrace(true);}}>
      <h1>{t('app.trace')}</h1>
      <p>{t('player.traceStart')}</p>
      <label>{t('auth.firstNickname')}<input required maxLength={20} value={nickname}
        onInput={event=>setNickname(event.currentTarget.value)} disabled={switching}/></label>
      <button disabled={disabled||switching||!nickname.trim()}>{t('app.playerCreate')}</button>
      <button type="button" class="secondary" disabled={switching} onClick={()=>{setFailed(false);setPage(PAGE.stories)}}>{t('app.back')}</button>
      {failed && <p role="alert">{t('player.storyError')}</p>}
    </form>
  </main>;
  if (page === PAGE.player && (isGaram(me)||me.achievementSeasonId===TRACE_SEASON)) return <>
    <div class="start-return"><button class="secondary" disabled={disabled}
      onClick={() => setPage(PAGE.stories)}>← {t('app.startStories')}</button></div>
    {children}
  </>;

  return <main class="lobby start-menu">
    <section class="card" key={page} aria-busy={switching}>
      {page === PAGE.home ? <>
        <h1>SLIME</h1>
        <button autoFocus onClick={() => setPage(PAGE.stories)}>{t('app.startStories')}</button>
        <button class="secondary" disabled>{t('app.startWorld')} {lock}</button>
        <button class="secondary" onClick={() => setPage(PAGE.settings)}>{t('app.startSettings')}</button>
      </> : <>
        {page === PAGE.settings ? <>
          <h1>{t('app.gameSettings')}</h1>
          {settings}
        </> : <>
          <h1>{t('app.startStories')}</h1>
          <div class="start-roster">
            <button autoFocus disabled={disabled || switching} onClick={chooseGaram}>{t('player.garamStory')}</button>
            <button disabled={disabled||switching||!me.traceAvailable} onClick={me.traceAvailable ? ()=>chooseTrace() : undefined}>
              {t('app.trace')}{!me.traceAvailable && lock}
            </button>
            {LOCKED_STORIES.map(label => <button key={label} class="secondary" disabled>{t(label)}{lock}</button>)}
          </div>
          {failed && <p role="alert">{t('player.storyError')}</p>}
        </>}
        <button autoFocus={page === PAGE.settings} class="secondary" disabled={switching}
          onClick={() => { setFailed(false); setPage(PAGE.home); }}>← {t('app.back')}</button>
      </>}
    </section>
  </main>;
}

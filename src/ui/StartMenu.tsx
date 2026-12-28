import type {ComponentChildren} from 'preact';
import {useState} from 'preact/hooks';
import type {Client} from '../client/api';
import type {State} from '../client/types';
import {INITIAL_STORY_SEASON, STORY_MODE, WORLD_STORY_MODE} from '../client/worldSeriesContract';
import {useTranslation} from '../i18n';

const PAGE = {home: 'home', stories: 'stories', settings: 'settings', player: 'player'} as const;
const LOCKED_STORIES = ['app.meari', 'app.saenyeok', 'app.feinn', 'app.trace', 'app.signa'] as const;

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
  if (page === PAGE.player && isGaram(me)) return <>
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

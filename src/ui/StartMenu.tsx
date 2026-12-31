import type {ComponentChildren} from 'preact';
import {useState} from 'preact/hooks';
import type {Client} from '../client/api';
import type {State} from '../client/types';
import {GAME_API_PATH} from '../client/gameContract';
import {FEINN_SEASON, SAENYEOK_SEASON, TRACE_SEASON, INITIAL_STORY_SEASON, STORY_MODE, WORLD_STORY_MODE, WORLD_SERVICE_STATUS} from '../client/worldSeriesContract';
import {StoryCharacterSelection} from './StoryCharacterSelection';
import {SaenyeokStory} from './SaenyeokStory';
import {useTranslation} from '../i18n';

const PAGE = {world:'world',create:'create', home: 'home', stories: 'stories', settings: 'settings', player: 'player'} as const;
const CREATION_COPY = {
  [TRACE_SEASON]: ['app.trace', 'player.traceStart'],
  [SAENYEOK_SEASON]: ['app.saenyeok', 'app.saenyeokStart'],
  [FEINN_SEASON]: ['app.feinn', 'app.feinnStart'],
} as const;

// 2160×1080 원화의 얼굴 중심을 기준으로 180px 정사각형만 노출한다.
const PORTRAITS = {
  'player.garamStory': [570, 326],
  'app.trace': [230, 337],
  'app.saenyeok': [1242, 292],
  'app.meari': [905, 328],
  'app.feinn': [1920, 263],
  'app.signa': [1580, 310],
} as const;

function StoryPortrait({story}: {story: keyof typeof PORTRAITS}) {
  const [x, y] = PORTRAITS[story];
  return <span aria-hidden="true" class="story-face" style={{
    backgroundPosition: ((x - 90) / 1980 * 100) + '% ' + ((y - 90) / 900 * 100) + '%',
  }} />;
}

type Props = {
  serverNow: number;
  openCommunity: () => void;
  resumePlayerSelection?: boolean;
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

export function StartMenu({client, serverNow, me, disabled, settings, children, resumePlayerSelection, openCommunity}: Props) {
  const {t} = useTranslation();
  const [page, setPage] = useState<typeof PAGE[keyof typeof PAGE]>(resumePlayerSelection ? PAGE.player : PAGE.home);
  const [switching, setSwitching] = useState(false);
  const [failed, setFailed] = useState(false);

  const [nickname,setNickname]=useState('');
  type Season = keyof typeof CREATION_COPY;
  const [creating, setCreating] = useState<Season>(TRACE_SEASON);

  async function chooseStory(season: Season, create = false) {
    if (disabled || switching) return;
    setFailed(false);
    setSwitching(true);
    try {
      if (me.achievementSeasonId !== season) {
        if (!create) {
          const roster = await client.request(GAME_API_PATH.switchStoryCharacter);
          if (!roster.characters.some((entry: {seasonId: string}) => entry.seasonId === season)) {
            setCreating(season);
            setNickname('');
            setPage(PAGE.create);
            return;
          }
        }
        await client.switchStoryCharacter(season, STORY_MODE, create ? nickname.trim() : undefined);
      }
      if (client.state?.me.achievementSeasonId === season) setPage(PAGE.player);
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

  const lock = (reason = t('app.startLocked')) => <small><svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5">
    <rect x="3" y="7" width="10" height="8" rx="2" /><path d="M5 7 V5 a3 3 0 0 1 6 0 V7 M8 10 V12" />
  </svg> {reason}</small>;
  const enter = <span aria-hidden="true" class="story-enter">→</span>;
  if (page===PAGE.world) return <main class="lobby start-menu world-start-menu">
    <section class="card">
      <h1>{t('app.startWorld')}</h1>
      {me.worldSeries?.serviceStatus===WORLD_SERVICE_STATUS.preparing && <p>{t('player.seriesPreparing')}</p>}
      {me.worldSeries?.qualified && !me.openWorldOnly && <p>{t('player.seriesQualified')}</p>}
      <StoryCharacterSelection serverNow={serverNow} client={client} disabled={disabled} onWorld={()=>setPage(PAGE.player)}/>
      <button class="secondary" onClick={()=>setPage(PAGE.home)}>{t('app.back')}</button>
    </section>
  </main>;
  if (page===PAGE.create) return <main class="lobby start-menu">
    <form class="card" onSubmit={event=>{event.preventDefault(); if(nickname.trim()) void chooseStory(creating, true);}}>
      <h1>{t(CREATION_COPY[creating][0])}</h1>
      <p>{t(CREATION_COPY[creating][1])}</p>
      <label>{t('auth.firstNickname')}<input required maxLength={20} value={nickname}
        onInput={event=>setNickname(event.currentTarget.value)} disabled={switching}/></label>
      <button disabled={disabled||switching||!nickname.trim()}>{t('app.playerCreate')}</button>
      <button type="button" class="secondary" disabled={switching} onClick={()=>{setFailed(false);setPage(PAGE.stories)}}>{t('app.back')}</button>
      {failed && <p role="alert">{t('player.storyError')}</p>}
    </form>
  </main>;
  if (page === PAGE.player && me.achievementSeasonId === SAENYEOK_SEASON && me.saenyeokStory) {
    return <SaenyeokStory client={client} step={me.saenyeokStory} disabled={disabled} back={() => setPage(PAGE.stories)} />;
  }
  // 지역 검수 중에는 서버가 전용 대본을 보내지 않으므로 공통 입장 카드와 복귀 메뉴를 유지한다.
  if (page === PAGE.player && me.achievementSeasonId === SAENYEOK_SEASON &&
      !me.storyPrologue && me.regionReviewActive !== true) return <main class="lobby start-menu">
    <section class="card story-waiting">
      <StoryPortrait story="app.saenyeok" />
      <h1>{t('app.saenyeok')} · {me.name}</h1>
      <p>{t('app.storyPreparing')}</p>
      <button autoFocus class="secondary" onClick={() => setPage(PAGE.stories)}>← {t('app.startStories')}</button>
    </section>
  </main>;
  if (page === PAGE.player && (me.openWorldOnly || isGaram(me) || Object.hasOwn(CREATION_COPY, me.achievementSeasonId ?? ''))) return <>
    <div class="start-return"><button class="secondary" disabled={disabled}
      onClick={() => setPage(me.openWorldOnly ? PAGE.world : PAGE.stories)}>
      ← {t(me.openWorldOnly ? 'app.startWorld' : 'app.startStories')}
    </button></div>
    {children}
  </>;

  return <main class="lobby start-menu">
    <section class="card" key={page} aria-busy={switching}>
      {page === PAGE.home ? <>
        <h1>SLIME</h1>
        <button autoFocus onClick={() => setPage(PAGE.stories)}>{t('app.startStories')}</button>
        <button class="secondary" disabled={disabled||!me.worldSeries} onClick={me.worldSeries?()=>setPage(PAGE.world):undefined}>
          {t('app.startWorld')} {me.worldSeries?.serviceStatus===WORLD_SERVICE_STATUS.open ? enter : lock(t('player.seriesPreparing'))}
        </button>
        <button class="secondary" onClick={() => setPage(PAGE.settings)}>{t('app.startSettings')}</button>
        <button class="secondary" aria-haspopup="dialog" onClick={openCommunity}>{t("auth.community")}</button>
        <small class="ai-creation-notice">{t('common.aiCreationNotice')}</small>
      </> : <>
        {page === PAGE.settings ? <>
          <h1>{t('app.gameSettings')}</h1>
          {settings}
        </> : <>
          <h1 class="story-heading">{t('app.startStories')}</h1>
          <div class="start-roster">
            <button autoFocus disabled={disabled || switching} onClick={chooseGaram}>
              <StoryPortrait story="player.garamStory" />{t('player.garamStory')}{enter}
            </button>
            <button disabled={disabled||switching||!me.traceAvailable} onClick={me.traceAvailable ? () => chooseStory(TRACE_SEASON) : undefined}>
              <StoryPortrait story="app.trace" />{t('app.trace')}{me.traceAvailable ? enter : lock(me.garamClearedForStories === false ? t('app.requiresGaram') : t('app.storyPreparing'))}
            </button>
            <button disabled={disabled || switching || !me.saenyeokAvailable}
              onClick={me.saenyeokAvailable ? () => chooseStory(SAENYEOK_SEASON) : undefined}>
              <StoryPortrait story="app.saenyeok" />{t('app.saenyeok')}
              {me.saenyeokAvailable ? enter : lock(t('app.requiresGaram'))}
            </button>
            <button class="secondary" disabled>
              <StoryPortrait story="app.meari" />{t('app.meari')}{lock(t('app.storyPreparing'))}
            </button>
            <button disabled={disabled || switching || !me.feinnAvailable}
              onClick={me.feinnAvailable ? () => chooseStory(FEINN_SEASON) : undefined}>
              <StoryPortrait story="app.feinn" />{t('app.feinn')}
              {me.feinnAvailable ? enter : lock(t(me.garamClearedForStories === false ? 'app.requiresGaram' : 'app.storyPreparing'))}
            </button>
            <button class="secondary" disabled>
              <StoryPortrait story="app.signa" />{t('app.signa')}{lock(t('app.storyPreparing'))}
            </button>
          </div>
          {failed && <p role="alert">{t('player.storyError')}</p>}
        </>}
        <button autoFocus={page === PAGE.settings} class="secondary" disabled={switching}
          onClick={() => { setFailed(false); setPage(PAGE.home); }}>← {t('app.back')}</button>
      </>}
    </section>
  </main>;
}

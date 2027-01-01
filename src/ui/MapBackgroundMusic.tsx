import {useAccountMusicVolume, type MusicAccountClient} from './useAccountMusicVolume';
import {createMusicPlayer, MusicStatus} from '@slime/engine/audio';
import {useEffect, useRef, useState} from 'preact/hooks';
import {useTranslation} from '../i18n';
import registeredMapMusic from '../../../slime-assets/assets/audio/map-bgm.yaml';

import {depotRoom, DEPOT_PASSAGE_SCENE} from '../game/battle/battleBackgroundSelection.mjs';
import type {State} from '../client/types';
import type {GaramStep} from '../client/garamStep';
const DEPOT_SECOND_STEP = 'step-02';
const DEPOT_FIRST_STEP_PREFIX = 'step-01';

const DEPOT_MUSIC = 'depot-maze';
// 창고 안에서는 미로 좌표와 별개로 공유 필드 위치가 입구에 고정된다 (story_depot.ENTRY).
const DEPOT_ENTRY = {mapId:'meadow', column:23, row:15};
const DEPOT_INTERIOR_SCENES = new Set(['CS-GARAM-SC0010', 'CS-GARAM-SC0011', 'CS-GARAM-SC0012']);

// 서버는 마지막 타격 연출 전에 필드 상태를 보낸다. 리포트가 열릴 때까지 화면에 남은 전투의 맵과 장면을 함께 사용한다.
export function playbackMusicKey(state: State, outcomeScene: State | null, reportOpened: boolean,
  storyMusic: string | null | undefined, step?: GaramStep) {
  if (!state.battle && !reportOpened && outcomeScene?.battle && outcomeScene.generation === state.generation) {
    return fieldMusicKey(outcomeScene, null);
  }
  return fieldMusicKey(state, storyMusic, step);
}

// 대화와 연출 중에는 eventMaze가 빠진다. 단계 이름의 정렬 순서는 진행 순서와 무관하다.
function insideDepot(state: State, step?: GaramStep) {
  if (!step?.stepId || state.map.id !== DEPOT_ENTRY.mapId) return false;
  const {column, row} = state.me.position;
  if (column !== DEPOT_ENTRY.column || row !== DEPOT_ENTRY.row) return false;
  if (step.sceneId === DEPOT_PASSAGE_SCENE) {
    return !step.stepId.startsWith(DEPOT_FIRST_STEP_PREFIX) && step.stepId !== DEPOT_SECOND_STEP;
  }
  return DEPOT_INTERIOR_SCENES.has(step.sceneId);
}

export function fieldMusicKey(state: State, storyMusic?: string | null, step?: GaramStep) {
  const {battle, map: {id: mapId}} = state;
  if (battle) {
    const location = depotRoom(battle.storySceneId) ? DEPOT_MUSIC : mapId;
    const battleKey = location + '-battle';
    return registeredMapMusic[battleKey] ? battleKey : mapId;
  }
  if (insideDepot(state, step)) return DEPOT_MUSIC;
  return storyMusic ?? mapId;
}

const MUSIC_MUTE_STORAGE = 'slime.map-music.muted.v1';
const MUSIC_PREFERENCE_STORAGE = 'slime.map-music.v1';
const DEFAULT_MUSIC_PREFERENCE = {volume: 30, variant: 'instrumental' as const};
type MapMusicPreference = {volume: number; variant: 'vocal' | 'instrumental'};
function readMapMusicPreference(): MapMusicPreference {
  const currentStoredValue = localStorage.getItem(MUSIC_PREFERENCE_STORAGE);
  if (currentStoredValue === null) return DEFAULT_MUSIC_PREFERENCE;
  const currentStoredRecord = JSON.parse(currentStoredValue);
  if (!currentStoredRecord || Object.keys(currentStoredRecord).sort().join() !== 'variant,volume' || !Number.isInteger(currentStoredRecord.volume) || currentStoredRecord.volume < 0 || currentStoredRecord.volume > 100 || !['vocal','instrumental'].includes(currentStoredRecord.variant)) throw Error('배경음악 설정 형식 오류');
  return currentStoredRecord;
}
export function useMapBackgroundMusic(currentMapIdentifier: string | null, accountMusicClient?: MusicAccountClient) {
  const [browserMusicPreference, setBrowserMusicPreference] = useState<MapMusicPreference | null>(() => {
    try { return readMapMusicPreference(); } catch { return null; }
  });
  const {accountMusicVolume, accountVolumeFailed, retryVolumeRead, saveAccountMusicVolume} = useAccountMusicVolume(accountMusicClient);
  const currentMusicPreference = accountMusicVolume === undefined ? browserMusicPreference :
    accountMusicVolume === null ? null : {...(browserMusicPreference ?? DEFAULT_MUSIC_PREFERENCE), volume: accountMusicVolume};
  // 계정 음량은 이야기 효과음에도 쓰이므로 배경음악의 음소거만 브라우저에 따로 보관한다.
  const [muted, setMuted] = useState(() => {
    try { return localStorage.getItem(MUSIC_MUTE_STORAGE) === String(true); }
    catch { return false; }
  });
  const [muteStorageFailed, setMuteStorageFailed] = useState(false);
  function toggleMute() {
    const nextMuted = !muted;
    setMuted(nextMuted);
    try {
      localStorage.setItem(MUSIC_MUTE_STORAGE, String(nextMuted));
      setMuteStorageFailed(false);
    } catch {
      setMuteStorageFailed(true);
    }
  }
  const [currentPlaybackStatus, setCurrentPlaybackStatus] = useState<MusicStatus>(MusicStatus.idle);
  const [currentStorageFailure, setCurrentStorageFailure] = useState(false);
  const player = useRef<ReturnType<typeof createMusicPlayer> | null>(null);
  const tracks = currentMapIdentifier ? registeredMapMusic[currentMapIdentifier] : undefined;
  // 미로와 전투에 MR만 등록된 동안에도 사용자의 보컬 선호 설정은 그대로 유지한다.
  const allowInstrumental = currentMapIdentifier === DEPOT_MUSIC || currentMapIdentifier?.endsWith('-battle');
  const currentTrackUrl = currentMusicPreference && tracks
    ? tracks[currentMusicPreference.variant] ?? (allowInstrumental ? tracks.instrumental : undefined) ?? ''
    : '';
  const resumeMusicPlayback = () => player.current?.resume();
  useEffect(() => {
    const music = createMusicPlayer(setCurrentPlaybackStatus);
    player.current = music;
    return () => {
      player.current = null;
      music.dispose();
    };
  }, []);

  const volume = muted ? 0 : (currentMusicPreference?.volume ?? 0) / 100;
  useEffect(() => {
    player.current?.update(currentTrackUrl, volume);
  }, [currentTrackUrl, volume]);

  const updateMusicPreference = (nextMusicPreference: MapMusicPreference) => {
    if (accountMusicVolume === null) return;
    if (accountMusicVolume !== undefined) {
      if (currentMusicPreference?.variant === nextMusicPreference.variant) {
        void saveAccountMusicVolume(nextMusicPreference.volume);
        return;
      }
      nextMusicPreference = {...nextMusicPreference, volume: browserMusicPreference?.volume ?? DEFAULT_MUSIC_PREFERENCE.volume};
    }
    setBrowserMusicPreference(nextMusicPreference);
    try { localStorage.setItem(MUSIC_PREFERENCE_STORAGE, JSON.stringify(nextMusicPreference)); setCurrentStorageFailure(false); }
    catch { setCurrentStorageFailure(true); }
  };
  return {muted, toggleMute, muteStorageFailed, accountMusicVolume, accountVolumeFailed, retryVolumeRead, currentMusicPreference, currentPlaybackStatus, currentStorageFailure, currentTrackUrl, updateMusicPreference, resumeMusicPlayback};
}
export function MusicMuteButton({controller, compact = false}: {
  controller: ReturnType<typeof useMapBackgroundMusic>;
  compact?: boolean;
}) {
  const {t} = useTranslation();
  const {muted, toggleMute} = controller;
  const action = t(muted ? 'music.unmute' : 'music.mute');
  return <button type="button" class="secondary music-mute" onClick={toggleMute}
    aria-label={compact ? t('music.mute') : undefined} aria-pressed={compact ? muted : undefined} title={action}>
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M3 9h4l5-4v14l-5-4H3z"/>
      {muted ? <path d="m16 10 5 5m0-5-5 5"/> : <path d="M16 9a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12"/>}
    </svg>
    {!compact && action}
  </button>;
}

export function MapMusicSettingsControl({currentMusicController}: {currentMusicController: ReturnType<typeof useMapBackgroundMusic>}) {
  const {t: translateMusicLabel} = useTranslation();
  const {accountMusicVolume, accountVolumeFailed, retryVolumeRead, currentMusicPreference, currentPlaybackStatus, currentStorageFailure, currentTrackUrl, updateMusicPreference, resumeMusicPlayback} = currentMusicController;
  return <section><h2>{translateMusicLabel('music.title')}</h2>
    <MusicMuteButton controller={currentMusicController}/>
    {accountMusicVolume === null ? (accountVolumeFailed
      ? <button onClick={retryVolumeRead}>{translateMusicLabel('music.retry')}</button>
      : <p role="status">{translateMusicLabel('music.loading')}</p>) : !currentMusicPreference ? <><p role="alert">{translateMusicLabel('music.invalid')}</p><button onClick={() => updateMusicPreference(DEFAULT_MUSIC_PREFERENCE)}>{translateMusicLabel('music.reset')}</button></> : <>
      <label>{translateMusicLabel('music.variant')}<select value={currentMusicPreference.variant} onChange={currentSelectEvent => updateMusicPreference({...currentMusicPreference, variant: currentSelectEvent.currentTarget.value as MapMusicPreference['variant']})}>
        <option value="instrumental">{translateMusicLabel('music.instrumental')}</option><option value="vocal">{translateMusicLabel('music.vocal')}</option>
      </select></label>
      <label>{translateMusicLabel('music.volume', {volume: currentMusicPreference.volume})}<input type="range" min="0" max="100" step="1" value={currentMusicPreference.volume} onInput={currentVolumeEvent => updateMusicPreference({...currentMusicPreference, volume: Number(currentVolumeEvent.currentTarget.value)})}/></label>
      <p>{translateMusicLabel('music.help')}</p>
      {!currentTrackUrl && <p>{translateMusicLabel('music.unassigned')}</p>}
      {currentPlaybackStatus === MusicStatus.blocked && <button onClick={resumeMusicPlayback}>{translateMusicLabel('music.play')}</button>}
      {currentPlaybackStatus === MusicStatus.error && <p role="alert">{translateMusicLabel('music.error')}</p>}
    </>}
    {(currentMusicController.muteStorageFailed || currentStorageFailure || (accountVolumeFailed && currentMusicPreference)) && <p role="alert">{translateMusicLabel('music.storage')}</p>}
  </section>;
}

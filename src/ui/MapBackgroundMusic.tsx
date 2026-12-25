import {useEffect, useRef, useState} from 'preact/hooks';
import {useTranslation} from '../i18n';
import registeredMapMusic from '../../../slime-assets/assets/audio/map-bgm.yaml';

import {depotRoom} from '../game/battle/battleBackgroundSelection.mjs';
import type {State} from '../client/types';
import type {GaramStep} from '../client/garamStep';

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
  if (step.sceneId === 'CS-GARAM-SC0009') {
    return !step.stepId.startsWith('step-01') && step.stepId !== 'step-02';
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

const MUSIC_PREFERENCE_STORAGE = 'slime.map-music.v1';
const DEFAULT_MUSIC_PREFERENCE = {volume: 50, variant: 'instrumental' as const};
type MapMusicPreference = {volume: number; variant: 'vocal' | 'instrumental'};
function readMapMusicPreference(): MapMusicPreference {
  const currentStoredValue = localStorage.getItem(MUSIC_PREFERENCE_STORAGE);
  if (currentStoredValue === null) return DEFAULT_MUSIC_PREFERENCE;
  const currentStoredRecord = JSON.parse(currentStoredValue);
  if (!currentStoredRecord || Object.keys(currentStoredRecord).sort().join() !== 'variant,volume' || !Number.isInteger(currentStoredRecord.volume) || currentStoredRecord.volume < 0 || currentStoredRecord.volume > 100 || !['vocal','instrumental'].includes(currentStoredRecord.variant)) throw Error('배경음악 설정 형식 오류');
  return currentStoredRecord;
}
export function useMapBackgroundMusic(currentMapIdentifier: string | null) {
  const [currentMusicPreference, setCurrentMusicPreference] = useState<MapMusicPreference | null>(() => {
    try { return readMapMusicPreference(); } catch { return null; }
  });
  const [currentPlaybackStatus, setCurrentPlaybackStatus] = useState('idle');
  const [currentStorageFailure, setCurrentStorageFailure] = useState(false);
  const currentAudioReference = useRef<HTMLAudioElement | null>(null);
  const currentSourceReference = useRef('');
  const currentPlayPending = useRef(false);
  const tracks = currentMapIdentifier ? registeredMapMusic[currentMapIdentifier] : undefined;
  // 미로와 전투에 MR만 등록된 동안에도 사용자의 보컬 선호 설정은 그대로 유지한다.
  const allowInstrumental = currentMapIdentifier === DEPOT_MUSIC || currentMapIdentifier?.endsWith('-battle');
  const currentTrackUrl = currentMusicPreference && tracks
    ? tracks[currentMusicPreference.variant] ?? (allowInstrumental ? tracks.instrumental : undefined) ?? ''
    : '';
  const resumeMusicPlayback = () => {
    const currentAudioElement = currentAudioReference.current;
    if (!currentAudioElement || !currentSourceReference.current || !currentAudioElement.paused || currentPlayPending.current || currentAudioElement.volume === 0 || document.hidden || currentAudioElement.error) return;
    const requestedSourceUrl = currentSourceReference.current;
    currentPlayPending.current = true;
    void currentAudioElement.play().then(() => {
      if (currentAudioReference.current === currentAudioElement && requestedSourceUrl === currentSourceReference.current) setCurrentPlaybackStatus('playing');
    }).catch((currentPlaybackError: DOMException) => {
      if (currentAudioReference.current === currentAudioElement && requestedSourceUrl === currentSourceReference.current) setCurrentPlaybackStatus(currentPlaybackError.name === 'NotAllowedError' ? 'blocked' : currentPlaybackError.name === 'AbortError' ? 'idle' : 'error');
    }).finally(() => {
      if (requestedSourceUrl === currentSourceReference.current) currentPlayPending.current = false;
    });
  };
  useEffect(() => {
    const currentAudioElement = new Audio();
    currentAudioElement.loop = true;
    currentAudioElement.preload = 'none';
    currentAudioElement.onerror = () => setCurrentPlaybackStatus('error');
    currentAudioReference.current = currentAudioElement;
    const synchronizePageVisibility = () => { if (document.hidden) currentAudioElement.pause(); else resumeMusicPlayback(); };
    document.addEventListener('pointerdown', resumeMusicPlayback);
    document.addEventListener('keydown', resumeMusicPlayback);
    document.addEventListener('visibilitychange', synchronizePageVisibility);
    return () => {
      document.removeEventListener('pointerdown', resumeMusicPlayback);
      document.removeEventListener('keydown', resumeMusicPlayback);
      document.removeEventListener('visibilitychange', synchronizePageVisibility);
      currentAudioElement.onerror = null;
      currentAudioElement.pause();
      currentAudioElement.removeAttribute('src');
      currentAudioElement.load();
      currentAudioReference.current = null;
      currentSourceReference.current = '';
    };
  }, []);
  useEffect(() => {
    const currentAudioElement = currentAudioReference.current;
    if (!currentAudioElement) return;
    currentAudioElement.volume = (currentMusicPreference?.volume ?? 0) / 100;
    if (currentSourceReference.current !== currentTrackUrl) {
      currentAudioElement.pause();
      currentPlayPending.current = false;
      currentSourceReference.current = currentTrackUrl;
      if (currentTrackUrl) currentAudioElement.src = currentTrackUrl;
      else currentAudioElement.removeAttribute('src');
      currentAudioElement.load();
      setCurrentPlaybackStatus('idle');
    }
    if (currentAudioElement.volume === 0) currentAudioElement.pause();
    else resumeMusicPlayback();
  }, [currentTrackUrl, currentMusicPreference?.volume]);
  const updateMusicPreference = (nextMusicPreference: MapMusicPreference) => {
    setCurrentMusicPreference(nextMusicPreference);
    try { localStorage.setItem(MUSIC_PREFERENCE_STORAGE, JSON.stringify(nextMusicPreference)); setCurrentStorageFailure(false); }
    catch { setCurrentStorageFailure(true); }
  };
  return {currentMusicPreference, currentPlaybackStatus, currentStorageFailure, currentTrackUrl, updateMusicPreference, resumeMusicPlayback};
}
export function MapMusicSettingsControl({currentMusicController}: {currentMusicController: ReturnType<typeof useMapBackgroundMusic>}) {
  const {t: translateMusicLabel} = useTranslation();
  const {currentMusicPreference, currentPlaybackStatus, currentStorageFailure, currentTrackUrl, updateMusicPreference, resumeMusicPlayback} = currentMusicController;
  return <section><h2>{translateMusicLabel('music.title')}</h2>
    {!currentMusicPreference ? <><p role="alert">{translateMusicLabel('music.invalid')}</p><button onClick={() => updateMusicPreference(DEFAULT_MUSIC_PREFERENCE)}>{translateMusicLabel('music.reset')}</button></> : <>
      <label>{translateMusicLabel('music.variant')}<select value={currentMusicPreference.variant} onChange={currentSelectEvent => updateMusicPreference({...currentMusicPreference, variant: currentSelectEvent.currentTarget.value as MapMusicPreference['variant']})}>
        <option value="instrumental">{translateMusicLabel('music.instrumental')}</option><option value="vocal">{translateMusicLabel('music.vocal')}</option>
      </select></label>
      <label>{translateMusicLabel('music.volume', {volume: currentMusicPreference.volume})}<input type="range" min="0" max="100" step="1" value={currentMusicPreference.volume} onInput={currentVolumeEvent => updateMusicPreference({...currentMusicPreference, volume: Number(currentVolumeEvent.currentTarget.value)})}/></label>
      <p>{translateMusicLabel('music.help')}</p>
      {!currentTrackUrl && <p>{translateMusicLabel('music.unassigned')}</p>}
      {currentPlaybackStatus === 'blocked' && <button onClick={resumeMusicPlayback}>{translateMusicLabel('music.play')}</button>}
      {currentPlaybackStatus === 'error' && <p role="alert">{translateMusicLabel('music.error')}</p>}
    </>}
    {currentStorageFailure && <p role="alert">{translateMusicLabel('music.storage')}</p>}
  </section>;
}

import {playDirection} from '../game/storyDirector.mjs';
import {useEffect, useRef, useState} from 'preact/hooks';

export type StoryPresentationFrame = {id:string; op:'show'; url:string; durationMs:number};
export type StoryPresentation = {hash:string; frames:StoryPresentationFrame[]};

const allowedPlaybackSpeeds = [1, 1.5, 2] as const;

// 서버 프레임은 스냅샷마다 새 객체가 될 수 있어 타이머는 개정과 단계 ID로 관리한다.
export function useStoryPresentation(presentation: StoryPresentation, enabled: boolean) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(0);
  const [ready, setReady] = useState('');
  const [failed, setFailed] = useState('');
  const [attempt, setAttempt] = useState(0);
  const position = Math.min(index, presentation.frames.length - 1);
  const frame = presentation.frames[position];
  const frameKey = JSON.stringify([presentation.hash, frame.id, attempt]);
  const elapsed = useRef(0);
  const last = position === presentation.frames.length - 1;
  const rate = allowedPlaybackSpeeds[speed];

  useEffect(() => {
    setIndex(0);
    setPlaying(false);
    // 캐시된 삽화의 이벤트가 이 효과보다 먼저 도착하면 현재 프레임의 결과는 보존한다.
    setReady(previous => previous === frameKey ? previous : '');
    setFailed(previous => previous === frameKey ? previous : '');
  }, [presentation.hash]);
  useEffect(() => { elapsed.current = 0; }, [frameKey]);
  useEffect(() => {
    if (!enabled || !playing || last || ready !== frameKey) return;
    return playDirection(() => frame, {
      elapsed: elapsed.current, length: frame.durationMs, rate,
      draw: (_, time) => { elapsed.current = time; },
      done: () => setIndex(position + 1),
    });
  }, [enabled, playing, last, ready, frameKey, position, frame.durationMs, rate]);
  useEffect(() => {
    if (!enabled || last) setPlaying(false);
  }, [enabled, last]);
  function selectFrame(target: number) {
    setPlaying(false);
    setIndex(Math.max(0, Math.min(target, presentation.frames.length - 1)));
  }
  return {
    frame, frameKey, position, last, playing, rate, selectFrame,
    frameReady: ready === frameKey,
    onLoad: () => setReady(frameKey),
    onError: () => { setPlaying(false); setFailed(frameKey); },
    failed: failed === frameKey,
    retry: () => setAttempt(value => value + 1),
    toggle: () => setPlaying(value => !value),
    cycleSpeed: () => setSpeed(value => (value + 1) % allowedPlaybackSpeeds.length),
  };
}

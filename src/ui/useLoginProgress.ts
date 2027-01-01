import {useEffect, useState} from 'preact/hooks';
import {AUTH_CALLBACK} from '../client/authRoute';
import {LocalizedError} from '../client/notice';
import {REQUEST_TIMEOUT_NOTICE} from '../client/player-session-contract.mjs';

const GAME_START_TIMEOUT = 'auth.gameStartTimeout';
const REDIRECT = 'redirect';
const SESSION = 'session';
type Phase = typeof REDIRECT | typeof SESSION | null;

export function useLoginProgress(developmentAccounts: boolean) {
  // 첫 렌더부터 인증 콜백을 가린다. 코드 교환 중 주소가 바뀌어도 안내를 유지한다.
  const [phase, setPhase] = useState<Phase>(() =>
    !developmentAccounts && location.pathname === AUTH_CALLBACK ? SESSION : null);

  useEffect(() => {
    function restoreLogin(event: PageTransitionEvent) {
      if (event.persisted) setPhase(current => current === REDIRECT ? null : current);
    }
    window.addEventListener('pageshow', restoreLogin);
    return () => window.removeEventListener('pageshow', restoreLogin);
  }, []);

  async function prepareSession(task: () => Promise<void>) {
    setPhase(SESSION);
    try {
      await task();
    } finally {
      setPhase(null);
    }
  }

  // 시작 화면에는 연결 복구 버튼이 없으므로 게임 진입 요청만 수동 재시도 방법을 안내한다.
  async function prepareGameStart(task: () => Promise<void>) {
    try {
      await prepareSession(task);
    } catch (error) {
      if (error instanceof LocalizedError && error.key === REQUEST_TIMEOUT_NOTICE)
        throw new LocalizedError(GAME_START_TIMEOUT);
      throw error;
    }
  }

  // location.assign은 문서가 전환되기 전에 반환하므로 성공 시 안내를 닫지 않는다.
  async function redirect(task: () => Promise<void>) {
    setPhase(REDIRECT);
    try {
      await task();
    } catch (error) {
      setPhase(null);
      throw error;
    }
  }

  return {pending: phase !== null, redirecting: phase === REDIRECT, prepareSession, prepareGameStart, redirect};
}

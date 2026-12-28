import {useEffect, useState} from 'preact/hooks';
import {AUTH_CALLBACK} from '../client/authRoute';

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

  return {pending: phase !== null, redirecting: phase === REDIRECT, prepareSession, redirect};
}

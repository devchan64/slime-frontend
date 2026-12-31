import {useEffect, useRef, useState} from 'preact/hooks';
import type {Client} from '../client/api';

const ACCOUNT_MUSIC_VOLUME_PATH = '/v1/account/music-volume';
export type MusicAccountClient = Pick<Client, 'tokens' | 'request'>;
type AccountVolumeState = {token: string; volume: number | null; failed: boolean};

export function useAccountMusicVolume(accountMusicClient?: MusicAccountClient) {
  const currentSessionToken = accountMusicClient?.tokens?.access_token;
  const [accountVolumeState, setAccountVolumeState] = useState<AccountVolumeState | null>(null);
  const [volumeReadAttempt, setVolumeReadAttempt] = useState(0);
  const volumeWriteQueue = useRef<{pending?: number; saving: boolean}>({saving: false});

  useEffect(() => {
    const sessionWriteQueue = {saving: false};
    volumeWriteQueue.current = sessionWriteQueue;
    setAccountVolumeState(null);
    if (!currentSessionToken || !accountMusicClient) return;
    void accountMusicClient.request(ACCOUNT_MUSIC_VOLUME_PATH, undefined, 'GET', currentSessionToken).then(result => {
      if (!Number.isInteger(result?.volume) || result.volume < 0 || result.volume > 100) throw Error('음량 범위 오류');
      if (volumeWriteQueue.current === sessionWriteQueue)
        setAccountVolumeState({token: currentSessionToken, volume: result.volume, failed: false});
    }).catch(() => {
      if (volumeWriteQueue.current === sessionWriteQueue)
        setAccountVolumeState({token: currentSessionToken, volume: null, failed: true});
    });
  }, [currentSessionToken, volumeReadAttempt]);

  // 슬라이더를 연속 조작하면 진행 중인 저장 뒤에 마지막 값만 보낸다.
  async function saveAccountMusicVolume(volume: number) {
    if (!currentSessionToken || accountMusicClient?.tokens?.access_token !== currentSessionToken) return;
    const sessionWriteQueue = volumeWriteQueue.current;
    setAccountVolumeState({token: currentSessionToken, volume, failed: false});
    sessionWriteQueue.pending = volume;
    if (sessionWriteQueue.saving) return;
    sessionWriteQueue.saving = true;
    while (sessionWriteQueue.pending !== undefined && accountMusicClient.tokens?.access_token === currentSessionToken) {
      const requestedMusicVolume = sessionWriteQueue.pending;
      sessionWriteQueue.pending = undefined;
      try {
        await accountMusicClient.request(ACCOUNT_MUSIC_VOLUME_PATH, {volume: requestedMusicVolume}, 'POST', currentSessionToken, {retryProxy: false});
      } catch {
        if (volumeWriteQueue.current === sessionWriteQueue && sessionWriteQueue.pending === undefined)
          setAccountVolumeState({token: currentSessionToken, volume: requestedMusicVolume, failed: true});
      }
    }
    sessionWriteQueue.saving = false;
  }

  const currentVolumeState = accountVolumeState?.token === currentSessionToken ? accountVolumeState : null;
  return {
    accountMusicVolume: currentSessionToken ? currentVolumeState?.volume ?? null : undefined,
    accountVolumeFailed: currentVolumeState?.failed ?? false,
    retryVolumeRead: () => setVolumeReadAttempt(volumeReadAttempt + 1),
    saveAccountMusicVolume,
  };
}

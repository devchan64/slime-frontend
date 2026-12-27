import {PROXY_CONNECTION_INTERRUPTED, REQUEST_TIMEOUT_NOTICE} from './player-session-contract.mjs';
export {PARCEL_NOTICE_PATH} from './account-inventory-paths.mjs';
// 도착 알림은 첨부물 조회·수령 권한을 부여하지 않는다.
export const PARCEL_NOTICE_REFRESH_MS = 15000;
export function validateParcelArrivalNotice(currentNoticeRecord, currentPlayerIdentifier) {
  if (!currentNoticeRecord || currentNoticeRecord.playerId !== currentPlayerIdentifier ||
      !Number.isSafeInteger(currentNoticeRecord.pendingCount) || currentNoticeRecord.pendingCount < 0 ||
      !Number.isFinite(currentNoticeRecord.serverTime) || currentNoticeRecord.serverTime < 0)
    throw new Error('소포 도착 알림 응답이 올바르지 않습니다.');
  return currentNoticeRecord.pendingCount;
}
export function watchParcelArrivalNotice(currentRequestNotice, currentPlayerIdentifier, currentReceiveCount,
    currentReceiveError, currentTimerHost = globalThis) {
  let currentWatcherStopped = false;
  let currentRefreshTimer;
  let transientFailures = 0;
  async function refreshParcelArrivalNotice() {
    let delay = PARCEL_NOTICE_REFRESH_MS;
    try {
      const currentPendingCount = validateParcelArrivalNotice(await currentRequestNotice(), currentPlayerIdentifier);
      transientFailures = 0;
      if (!currentWatcherStopped) currentReceiveCount(currentPendingCount);
    } catch (error) {
      if (currentWatcherStopped) return;
      const transient = error instanceof TypeError || error?.status >= 500 ||
        error?.code === PROXY_CONNECTION_INTERRUPTED || error?.key === REQUEST_TIMEOUT_NOTICE;
      transientFailures = transient ? transientFailures + 1 : 0;
      if (transientFailures === 1) delay = 3000;
      else currentReceiveError(error);
    } finally {
      if (!currentWatcherStopped) currentRefreshTimer = currentTimerHost.setTimeout(refreshParcelArrivalNotice, delay);
    }
  }
  void refreshParcelArrivalNotice();
  return () => { currentWatcherStopped = true; currentTimerHost.clearTimeout(currentRefreshTimer); };
}

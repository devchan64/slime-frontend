import type {DirectMessageClient, DirectMessageEntry} from '../client/direct-messages.mjs';

// 정기 조회와 수신 확인 직후의 조회가 겹친다. 가장 최근에 시작한 요청만 배지를 바꾼다.
export function createMessageNoticeReader(
  currentMessageClient: Pick<DirectMessageClient, 'readDirectMessageNotice'>,
  displayNoticeCount: (currentNoticeCount: number | null) => void,
) {
  let latestNoticeRevision = 0;
  return async function readLatestNotice(isRequestCurrent: () => boolean) {
    const requestedNoticeRevision = ++latestNoticeRevision;
    let receivedNoticeCount: number | null;
    try {
      receivedNoticeCount = (await currentMessageClient.readDirectMessageNotice()).count;
    } catch {
      receivedNoticeCount = null;
    }
    if (requestedNoticeRevision !== latestNoticeRevision || !isRequestCurrent()) return false;
    displayNoticeCount(receivedNoticeCount);
    return receivedNoticeCount !== null;
  };
}

// 조회와 확인 사이에 만료될 수 있다. 화면에 남은 항목 중 서버가 확인한 ID만 기억한다.
export async function acknowledgeReceivedMessages(
  currentMessageClient: Pick<DirectMessageClient, 'acknowledgeDirectMessages'>,
  currentHistoryEntries: DirectMessageEntry[],
  currentPlayerIdentifier: string,
  previouslyAcknowledgedIds: Set<string>,
) {
  const receivedMessageIds = currentHistoryEntries
    .filter(currentMessageEntry => currentMessageEntry.recipientId === currentPlayerIdentifier)
    .map(currentMessageEntry => currentMessageEntry.messageId);
  const acknowledgedMessageIds = new Set(receivedMessageIds.filter(currentMessageId => previouslyAcknowledgedIds.has(currentMessageId)));
  const unconfirmedMessageIds = receivedMessageIds.filter(currentMessageId => !acknowledgedMessageIds.has(currentMessageId));
  if (unconfirmedMessageIds.length) {
    const currentDeliveryReceipt = await currentMessageClient.acknowledgeDirectMessages(unconfirmedMessageIds);
    for (const acknowledgedMessageId of currentDeliveryReceipt.messageIds) acknowledgedMessageIds.add(acknowledgedMessageId);
  }
  return {acknowledgedMessageIds, shouldRefreshNotice: unconfirmedMessageIds.length > 0};
}

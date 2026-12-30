import {parcelListingPath, parcelClaimPath} from '../src/client/account-inventory-paths.mjs';
import {PARCEL_NOTICE_PATH, validateParcelArrivalNotice} from '../src/client/parcel-notice.mjs';
import {parcelNumbers,isParcelIdentifier,formatParcelListing,validateParcelAttachments,validateParcelClaimResult} from '../src/client/parcel-validation.mjs';
export {formatParcelListing} from '../src/client/parcel-validation.mjs';
const PARCEL_COMMAND_ACTION = {notice:'notice',list:'list',claim:'claim'};
const PARCEL_DISPLAY_LOCALE = 'ko';

function captureParcelListingContext(currentTextClient) {
  const currentGameState = currentTextClient.state;
  return JSON.stringify([currentTextClient.tokens?.user_id, currentGameState?.me.id, currentGameState?.generation]);
}

async function requestParcelPage(currentTextClient, currentRequestPath, originalListingContext) {
  const originalSessionTokens = currentTextClient.tokens;
  const receivedParcelData = await currentTextClient.request(currentRequestPath);
  if (currentTextClient.tokens !== originalSessionTokens || captureParcelListingContext(currentTextClient) !== originalListingContext) {
    throw new Error('소포 조회 중 플레이어·세션이 바뀌었습니다. 다시 조회하세요.');
  }
  return receivedParcelData;
}

// 다음 페이지의 검증이 끝날 때까지 직전 목록을 보존해야 조회 실패 뒤에도 지급액을 대조할 수 있다.
async function readParcelListing(currentTextClient, requestedParcelCursor, currentListingContext) {
  const previousParcelListing = currentTextClient.parcelListingReceiptContext;
  const continuesPreviousPage = requestedParcelCursor && previousParcelListing?.context === currentListingContext
    && previousParcelListing.nextCursor === requestedParcelCursor;
  const currentListingRequest = Symbol();
  currentTextClient.latestParcelRequest = currentListingRequest;
  const receivedParcelPage = await requestParcelPage(currentTextClient, parcelListingPath(requestedParcelCursor), currentListingContext);
  if (currentTextClient.latestParcelRequest !== currentListingRequest) {
    throw new Error('더 최근에 요청한 소포 목록을 확인하세요.');
  }
  const previousParcelEntries = continuesPreviousPage ? previousParcelListing.entries : [];
  const currentListingText = formatParcelListing(receivedParcelPage, PARCEL_DISPLAY_LOCALE, previousParcelEntries.at(-1));
  const previousParcelIdentifiers = new Set(previousParcelEntries.map(currentParcelEntry => currentParcelEntry.parcelId));
  if (requestedParcelCursor) previousParcelIdentifiers.add(requestedParcelCursor);
  if (receivedParcelPage.entries.some(currentParcelEntry => previousParcelIdentifiers.has(currentParcelEntry.parcelId))) {
    throw new Error('이전 페이지와 중복된 소포가 있습니다. 처음부터 다시 조회하세요.');
  }
  currentTextClient.parcelListingReceiptContext = {
    context:currentListingContext, nextCursor:receivedParcelPage.nextCursor,
    entries:[...previousParcelEntries, ...structuredClone(receivedParcelPage.entries)],
  };
  return currentListingText;
}

export async function executeParcelCommand(currentTextClient, currentCommandArguments) {
  const [currentActionName, currentParcelIdentifier] = currentCommandArguments;
  const currentPlayerIdentifier = currentTextClient.state?.me.id;
  const currentListingContext = captureParcelListingContext(currentTextClient);
  if (currentActionName === PARCEL_COMMAND_ACTION.notice && currentCommandArguments.length === 1) {
    if (!currentPlayerIdentifier) throw new Error('플레이어 로그인 후 확인하세요.');
    const currentNoticeRecord = await requestParcelPage(currentTextClient, PARCEL_NOTICE_PATH, currentListingContext);
    const currentPendingCount = validateParcelArrivalNotice(currentNoticeRecord, currentPlayerIdentifier);
    return currentPendingCount ? `소포 ${currentPendingCount}개가 도착했습니다. 계정 보관함에서 수령할 수 있습니다.` : '수령 가능한 소포가 없습니다.';
  }
  if (![PARCEL_COMMAND_ACTION.list, PARCEL_COMMAND_ACTION.claim].includes(currentActionName)
      || currentCommandArguments.length > 2
      || (currentActionName === PARCEL_COMMAND_ACTION.claim && !currentParcelIdentifier)
      || (currentParcelIdentifier !== undefined && !isParcelIdentifier(currentParcelIdentifier))) {
    throw new Error('rewards parcels list [다음커서] / rewards parcels claim 소포ID로 입력하세요.');
  }
  if (!currentPlayerIdentifier) throw new Error('플레이어 로그인 후 계정 보관함을 확인하세요.');
  if (currentActionName === PARCEL_COMMAND_ACTION.list) {
    return readParcelListing(currentTextClient, currentParcelIdentifier, currentListingContext);
  }

  const originalPlayerGeneration = currentTextClient.state.generation;
  const verifiedParcelListing = currentTextClient.parcelListingReceiptContext;
  const entry = verifiedParcelListing?.context === currentListingContext
    ? verifiedParcelListing.entries.find(currentParcelEntry => currentParcelEntry.parcelId === currentParcelIdentifier)
    : undefined;
  const attachmentNumbers = entry && parcelNumbers(entry);
  if (attachmentNumbers?.length===0) throw new Error('지금 수령할 첨부가 없습니다.');
  const body = attachmentNumbers ? {attachmentNumbers,playerId:currentPlayerIdentifier} : {};
  const currentExpectedAttachments = attachmentNumbers?.map(n=>entry.attachments[n-1])??entry?.attachments;
  currentTextClient.latestParcelRequest = null;
  return currentTextClient.command(parcelClaimPath(currentParcelIdentifier), body, currentCommandResult =>
    '소포 수령 완료: ' + currentCommandResult.receipt.parcelId + ' · ' + validateParcelAttachments(currentCommandResult.receipt.attachments).join(', '), {
    includeRequestIdentifier:!!attachmentNumbers,
    validateCommandResponse(currentCommandResult, originalClaimRequest) {
      validateParcelClaimResult(currentCommandResult, {
        playerId:currentPlayerIdentifier, generation:originalPlayerGeneration, parcelId:currentParcelIdentifier,
        attachmentNumbers,requestId:originalClaimRequest.requestId,expectedVersion:originalClaimRequest.expectedVersion, attachments:currentExpectedAttachments,
      });
    },
  });
}

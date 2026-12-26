export const PARTY_FORMATION_ACTION = {add:'ADD', remove:'REMOVE'};
const MAX_FORMATION_MEMBERS = 3;
const UNSAFE_IDENTIFIER_CHARACTERS = /[\s\u0000-\u001f\u007f-\u009f]/;

function isFormationIdentifier(receivedIdentifierValue) {
  return typeof receivedIdentifierValue === 'string' && receivedIdentifierValue.length > 0
    && !UNSAFE_IDENTIFIER_CHARACTERS.test(receivedIdentifierValue);
}

// 영수증에는 변경 대상과 처리 직후 편성이 함께 들어 있다. 해제한 대여 계약 자체는 남는다.
function matchesFinalFormation(receivedFormationReceipt, originalRemovedLoan) {
  const {action, loanId, loanIds} = receivedFormationReceipt;
  if (!isFormationIdentifier(loanId) || !Array.isArray(loanIds) || loanIds.length > MAX_FORMATION_MEMBERS
      || !loanIds.every(isFormationIdentifier) || new Set(loanIds).size !== loanIds.length) return false;
  if (action === PARTY_FORMATION_ACTION.add) return loanIds.includes(loanId);
  if (action === PARTY_FORMATION_ACTION.remove) return loanId === originalRemovedLoan && !loanIds.includes(loanId);
  return false;
}

export function validatePartyFormationReceipt(currentReceiptValue, currentRequestIdentifier, currentActionName, currentRemovedLoan) {
  if (!currentReceiptValue || !isFormationIdentifier(currentRequestIdentifier)
      || currentReceiptValue.requestId !== currentRequestIdentifier || currentReceiptValue.action !== currentActionName
      || !Number.isFinite(currentReceiptValue.completedAt) || currentReceiptValue.completedAt < 0
      || !Number.isFinite(new Date(currentReceiptValue.completedAt * 1000).getTime())
      || !matchesFinalFormation(currentReceiptValue, currentRemovedLoan)) {
    throw new Error('파티 편성 결과가 요청과 다릅니다.');
  }
}

// 최초 편성은 버전을 한 번 올린다. 같은 요청의 재확인은 저장된 영수증과 더 최근의 상태를 돌려줄 수 있다.
export function validateFormationPlayerState(receivedPlayerState, currentPlayerState, originalRequestVersion) {
  if (!currentPlayerState || receivedPlayerState?.protocolVersion !== 2
      || !receivedPlayerState.me?.id || receivedPlayerState.me.id !== currentPlayerState.me.id
      || receivedPlayerState.generation !== currentPlayerState.generation || receivedPlayerState.epoch !== currentPlayerState.epoch
      || !Number.isSafeInteger(receivedPlayerState.cursor) || receivedPlayerState.cursor < 0
      || !Number.isSafeInteger(originalRequestVersion) || !Number.isSafeInteger(receivedPlayerState.me.version)
      || receivedPlayerState.me.version <= originalRequestVersion) {
    throw new Error('파티 편성 이후의 플레이어 상태를 다시 확인하세요.');
  }
}

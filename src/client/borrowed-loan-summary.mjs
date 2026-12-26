// 텍스트 클라이언트가 받던 요약 응답까지 공통으로 검사한다. 편성용 상세 필드는 borrowedLoans.ts에서 확인한다.
export function validateBorrowedLoanSummary(receivedLoanPage, previousLoanIds = new Set(), requestedLoanCursor) {
  if (!Number.isFinite(receivedLoanPage?.serverTime) || !Array.isArray(receivedLoanPage.entries)) {
    throw new Error('대여 목록 응답 형식이 올바르지 않습니다.');
  }
  const nextLoanCursor = receivedLoanPage.nextCursor;
  if (nextLoanCursor !== null && (typeof nextLoanCursor !== 'string' || !nextLoanCursor.trim()
      || nextLoanCursor === requestedLoanCursor || previousLoanIds.has(nextLoanCursor))) {
    throw new Error('대여 목록 페이지 커서가 올바르지 않습니다.');
  }

  const currentLoanIdentifiers = new Set();
  for (const receivedLoanEntry of receivedLoanPage.entries) {
    if (typeof receivedLoanEntry?.id !== 'string' || !receivedLoanEntry.id.trim()
        || receivedLoanEntry.id === requestedLoanCursor || previousLoanIds.has(receivedLoanEntry.id)
        || currentLoanIdentifiers.has(receivedLoanEntry.id)
        || typeof receivedLoanEntry.name !== 'string' || !receivedLoanEntry.name.trim()
        || !Number.isSafeInteger(receivedLoanEntry.hp) || !Number.isSafeInteger(receivedLoanEntry.maxHp)
        || receivedLoanEntry.hp < 0 || receivedLoanEntry.maxHp <= 0 || receivedLoanEntry.hp > receivedLoanEntry.maxHp
        || ('healthRecoveryPending' in receivedLoanEntry && typeof receivedLoanEntry.healthRecoveryPending !== 'boolean')
        || !Number.isFinite(receivedLoanEntry.expiresAt) || !Number.isFinite(new Date(receivedLoanEntry.expiresAt * 1000).getTime())
        || typeof receivedLoanEntry.inBattle !== 'boolean') {
      throw new Error('대여 파티원 정보가 올바르지 않습니다.');
    }
    currentLoanIdentifiers.add(receivedLoanEntry.id);
  }
}

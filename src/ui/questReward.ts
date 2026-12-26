const DISSECTION_LESSON = 'main-guild-dissection-practice';
const COMPLETED = 'COMPLETED';

/** 완료 기록에는 카드의 실제 지급 여부가 없으므로 중복 지급을 약속하지 않는다. */
export function questRewardKey(entry: {status: string; eventId?: string; offerId?: string}) {
  if (!('offerId' in entry) && entry.eventId === DISSECTION_LESSON) {
    return entry.status === COMPLETED ? 'journal.lessonPaid' : 'journal.lessonReward';
  }
  return entry.status === COMPLETED ? 'journal.paid' : 'journal.reward';
}

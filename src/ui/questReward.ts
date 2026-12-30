import {QUEST_STATUS} from '../client/quest-status.mjs';
const DISSECTION_LESSON = 'main-guild-dissection-practice';


/** 완료 기록에는 카드의 실제 지급 여부가 없으므로 중복 지급을 약속하지 않는다. */
export function questRewardKey(entry: {status: string; eventId?: string; offerId?: string}) {
  if (!('offerId' in entry) && entry.eventId === DISSECTION_LESSON) {
    return entry.status === QUEST_STATUS.completed ? 'journal.lessonPaid' : 'journal.lessonReward';
  }
  return entry.status === QUEST_STATUS.completed ? 'journal.paid' : 'journal.reward';
}

export function questMaterialKey(status: string) {
  return status === QUEST_STATUS.completed ? 'journal.deliveredMaterial' : 'journal.material';
}

// owned는 보호·예약분을 제외한 납품 가능량이다. 다른 의뢰의 필요량은 차감하지 않는다.
export function questMaterialBalance(item: {owned:number; required:number}, translate: typeof import('../i18n').t) {
  const difference = item.owned - item.required;
  if (difference === 0) return translate('journal.enoughItems');
  return translate(difference > 0 ? 'journal.deliverySurplus' : 'journal.deliveryShortfall', {
    count: Math.abs(difference),
  });
}

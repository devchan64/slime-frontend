// 만료는 기간 의뢰에만 존재한다. 일반 NPC 대화에서는 알 수 없는 상태로 거절한다.
export const QUEST_STATUS = Object.freeze({
  available: 'AVAILABLE',
  locked: 'LOCKED',
  accepted: 'ACCEPTED',
  completed: 'COMPLETED',
  expired: 'EXPIRED',
});
export const QUEST_ACTION = Object.freeze({accept: 'accept', complete: 'complete'});
export const JOURNAL_STATUSES = Object.freeze([QUEST_STATUS.accepted, QUEST_STATUS.completed]);

const dialogueActions = new Map([
  [QUEST_STATUS.available, QUEST_ACTION.accept],
  [QUEST_STATUS.locked, QUEST_ACTION.accept],
  [QUEST_STATUS.accepted, QUEST_ACTION.complete],
  [QUEST_STATUS.completed, null],
]);

export function matchesDialogueAction(status, action) {
  return dialogueActions.has(status) && dialogueActions.get(status) === action;
}
export const QUEST_JOURNAL_CATEGORY = Object.freeze({main: 'main', timed: 'timed', refining: 'refining'});

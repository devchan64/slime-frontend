import {separateBattleLabels as separateLabels, type BattleNameLabel} from '@slime/engine/battle/labelSpacing';
import type {BattleActionEntry} from './actionTimeline';
import {BATTLE_PRESENTATION_MOTION} from './motionContract';

const LABEL_GAP_CSS_PX = 4;

// 다단 배지는 이름표 높이까지 쌓일 수 있고 같은 편의 지원 연출은 별도 대형을 쓴다.
export function canSeparateBattleLabels(currentActionEntry: BattleActionEntry, plannedHitCount: number) {
  const {actorSnapshot, targetSnapshot, resultRecord} = currentActionEntry;
  return plannedHitCount === 1 && actorSnapshot.side !== targetSnapshot.side &&
    resultRecord.healing === undefined && resultRecord.presentationMotion !== BATTLE_PRESENTATION_MOTION.support &&
    (resultRecord.presentationHits?.length ?? 1) === 1;
}

export function separateBattleLabels(
  firstActorLabel: BattleNameLabel | null, secondActorLabel: BattleNameLabel | null,
  cameraWorldLeft: number, cameraWorldWidth: number, canvasClientWidth: number,
) {
  separateLabels(firstActorLabel,secondActorLabel,cameraWorldLeft,cameraWorldWidth,canvasClientWidth,LABEL_GAP_CSS_PX);
}

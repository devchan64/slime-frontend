import type {GaramStep} from '../client/garamStep';
import {depotRoom} from '../game/battle/battleBackgroundSelection.mjs';

const roomNames = {
  passage: 'app.depotPassage',
  corridor: 'app.depotCorridor',
} as const;

export function depotBattleName(sceneId?:string) {
  const room = depotRoom(sceneId);
  return room ? roomNames[room] : null;
}

export const BATTLE_STEP = 'battle';
// 미로 도착 후 eventMaze가 사라지고 공유 필드 입구 좌표만 남는 단계의 표시명.
const indoorNames = new Map([
  ['CS-GARAM-SC0010', new Map([
    ['step-04', 'journal.depotDetentionRoom'],
  ])],
  ['CS-GARAM-SC0012', new Map([
    ['step-01', 'journal.depotInterviewRoom'],
    ['step-02', 'journal.depotInterviewRoom'],
    ['step-04', 'journal.depotCellFront'],
    ['step-07', 'journal.depotCourtyardExit'],
  ])],
]);

export function depotDestination(step:GaramStep, away:boolean) {
  if (away || step.eventMaze || !step.region) return null;
  if (step.op === BATTLE_STEP) return depotBattleName(step.sceneId);
  return indoorNames.get(step.sceneId)?.get(step.stepId) ?? null;
}

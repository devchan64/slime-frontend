import type {WalkingContact} from '@slime/engine/actor/movementTransition';
import type {CellAnimation} from './cellAnimation';

// 가람 경갑 시트의 0 기준 셀. 양발이 낮은 1·4번과 다리가 몸 아래 모이는 2·3번을 사용한다.
// 누적 보행의 첫 셀을 1번으로 옮기고 이후 6fps 순서를 유지한다. 경계에서도 직전 자세가 중복되지 않게 한다.
const FIRST_WALKING_CELL = 1;
const GARAM_CONTACT_POSES = [
  {id:'down_right.0', torsoInset:4.8, start:1, turn:2, settle:4, support:0.85},
  {id:'down_right.1', torsoInset:2.5, start:1, turn:3, settle:1, support:1},
  {id:'down_right.2', torsoInset:1.4, start:1, turn:3, settle:3, support:0.9},
  {id:'down_right.3', torsoInset:3.1, start:2, turn:2, settle:3, support:0.9},
  {id:'down_right.4', torsoInset:4.2, start:4, turn:2, settle:4, support:1},
  {id:'down_right.5', torsoInset:6, start:4, turn:3, settle:4, support:0.8},
] as const;
const MAX_CONTACT_HEIGHT_RATIO = 0.025;

/** 시트가 바뀌면 잘못된 셀을 선택하지 않고 기존 재생을 유지한다. */
export function createGaramWalkSampler(walkingAnimation: CellAnimation) {
  const walkClipRecord = walkingAnimation.data.clips[0];
  const frameEndTimes = walkingAnimation.timeline(walkClipRecord.clipId).ends;
  const matchesContactProfile = walkClipRecord.frames.length === GARAM_CONTACT_POSES.length &&
    GARAM_CONTACT_POSES.every((pose, index) => pose.id === walkClipRecord.frames[index].frameId);
  return function sampleGaramWalk(elapsedMilliseconds: number, walkingContact: WalkingContact, displayHeight: number) {
    if (!matchesContactProfile) return;
    const currentClipTime = Math.round(elapsedMilliseconds) % frameEndTimes[frameEndTimes.length - 1];
    const elapsedFrameIndex = frameEndTimes.findIndex(endTime => currentClipTime < endTime);
    const currentFrameIndex = (elapsedFrameIndex + FIRST_WALKING_CELL) % frameEndTimes.length;
    const currentFramePose = GARAM_CONTACT_POSES[currentFrameIndex];
    let selectedFrameIndex = currentFrameIndex;
    if (walkingContact.turningOut) selectedFrameIndex = currentFramePose.turn;
    else if (walkingContact.leavingStop) selectedFrameIndex = currentFramePose.start;
    else if (walkingContact.approachingStop) selectedFrameIndex = currentFramePose.settle;

    // 이동 벡터가 이미 화면 방향으로 투영돼 있으므로 좌우 반전 시에도 부호를 유지한다.
    const {shiftX, shiftY} = walkingContact;
    const shiftLengthPixels = Math.hypot(shiftX, shiftY);
    const maximumShiftPixels = displayHeight * MAX_CONTACT_HEIGHT_RATIO;
    const selectedContactPose = GARAM_CONTACT_POSES[selectedFrameIndex];
    const supportWeight = selectedContactPose.support;
    const correctionRatio = shiftLengthPixels > 0 ? Math.min(supportWeight, maximumShiftPixels / shiftLengthPixels) : 0;
    return {
      elapsedMs: selectedFrameIndex === 0 ? 0 : frameEndTimes[selectedFrameIndex - 1],
      x: shiftX * correctionRatio, y: shiftY * correctionRatio,
      // 원본 시트에서 몸통 중심이 앵커 왼쪽으로 치우친 길이(px). 반전은 렌더러에서 한 번만 적용한다.
      torsoShift: selectedContactPose.torsoInset * (walkingContact.turnWeight ?? 0),
    };
  };
}

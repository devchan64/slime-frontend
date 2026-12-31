import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const {outputFiles: bundledLabelFiles} = await build({
  entryPoints:['src/game/battle/labelSpacing.ts'], bundle:true, write:false, format:'esm',
});
const {canSeparateBattleLabels, separateBattleLabels} = await import(
  'data:text/javascript;base64,' + Buffer.from(bundledLabelFiles[0].text).toString('base64'));

function createBattleLabel(horizontalWorldPosition, measuredWorldWidth) {
  return {x:horizontalWorldPosition, displayWidth:measuredWorldWidth, visible:true, alpha:1,
    setX(nextHorizontalPosition) { this.x = nextHorizontalPosition; }};
}

test('다단·회복·지원 및 같은 편 연출은 이름표 위치를 유지한다', () => {
  const singleBattleAction = {actorSnapshot:{side:'enemy'}, targetSnapshot:{side:'ally'}, resultRecord:{damage:1}};
  assert.ok(canSeparateBattleLabels(singleBattleAction, 1));
  assert.equal(canSeparateBattleLabels(singleBattleAction, 2), false);
  assert.equal(canSeparateBattleLabels({...singleBattleAction, targetSnapshot:{side:'enemy'}}, 1), false);
  for (const currentResultRecord of [{healing:2}, {presentationMotion:'support'}, {presentationHits:[{},{}]}]) {
    assert.equal(canSeparateBattleLabels({...singleBattleAction, resultRecord:currentResultRecord}, 1), false);
  }
});

test('접근 방향과 줌에 관계없이 원래 크기로 간격만 확보한다', () => {
  for (const currentCameraZoom of [.8/1.3, 1, 5.6/1.3]) for (const reverseActorOrder of [true,false]) {
    const leftActorLabel = createBattleLabel(100+130/currentCameraZoom, 40/currentCameraZoom);
    const rightActorLabel = createBattleLabel(100+156/currentCameraZoom, 89/currentCameraZoom);
    const orderedActorLabels = reverseActorOrder ? [rightActorLabel,leftActorLabel] : [leftActorLabel,rightActorLabel];
    separateBattleLabels(...orderedActorLabels, 100, 294/currentCameraZoom, 294);
    assert.ok(Math.abs((rightActorLabel.x-leftActorLabel.x)*currentCameraZoom-68.5) < 1e-6);
    assert.equal(leftActorLabel.displayWidth, 40/currentCameraZoom);
    assert.equal(rightActorLabel.displayWidth, 89/currentCameraZoom);
    assert.ok(Math.abs((leftActorLabel.x+rightActorLabel.x-200)*currentCameraZoom-286) < 1e-6);
  }
});

test('화면 가장자리에서는 여백이 있는 쪽으로만 분리한다', () => {
  const leftActorLabel = createBattleLabel(14,28);
  const rightActorLabel = createBattleLabel(32,64);
  separateBattleLabels(leftActorLabel, rightActorLabel, 0, 280, 280);
  assert.equal(leftActorLabel.x,14);
  assert.equal(rightActorLabel.x,64);
});

test('단독·숨김·측정 불가·기존 여백 충분·폭 부족이면 위치를 유지한다', () => {
  for (const secondActorLabel of [null, {...createBattleLabel(80,64),visible:false},
    {...createBattleLabel(80,64),alpha:0}, createBattleLabel(80,0), createBattleLabel(64,28),
    createBattleLabel(200,64), createBattleLabel(80,300)]) {
    const firstActorLabel = createBattleLabel(64,32);
    const previousSecondPosition = secondActorLabel?.x;
    separateBattleLabels(firstActorLabel, secondActorLabel, 0, 280, 280);
    assert.equal(firstActorLabel.x,64);
    assert.equal(secondActorLabel?.x,previousSecondPosition);
  }
});

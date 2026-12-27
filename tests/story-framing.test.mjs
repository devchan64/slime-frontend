import test from 'node:test';
import assert from 'node:assert/strict';
import {composeCast,frameCast,obstructsCast,fitStoryCastZoom,frameOpeningFormation} from '../src/game/storyFraming.mjs';

test('separates companions across the whole projected walk without changing the route',()=>{
  const path=[{x:0,y:0},{x:-40,y:20},{x:-80,y:40}];
  const actors=[{name:'guide',...path[2]},{name:'witness',x:0,y:50}];
  const {offsets,occupied}=composeCast(actors,'guide',path,80);
  assert.equal(offsets.get('guide'),undefined);
  assert.ok(offsets.get('witness')>40);
  assert.deepEqual(occupied.slice(0,3),path);
  assert.equal(actors[1].x,0);
});

test('decorations intersecting an intermediate foot position are cleared for the entire shot',()=>{
  const points=[{x:0,y:0},{x:40,y:20},{x:80,y:40}];
  const bench={left:33,right:46,top:5,bottom:30};
  assert.ok(obstructsCast(bench,points,80));
  assert.ok(!obstructsCast(bench,[points[0],points[2]],80));
});

test('fits both elevations and prioritizes the subject over distant players',()=>{
  const target={x:0,y:0}, companion={x:120,y:-100};
  const center=frameCast(target,target,[companion,{x:900,y:-500}],320,240,80);
  for(const p of [target,companion]){
    assert.ok(Math.abs(p.x-center.x)+26<=160);
    assert.ok(p.y-80>=center.y-120 && p.y<=center.y+120);
  }
});

test('먼 동료가 있어도 추적 대상은 화면 중앙 부근을 유지한다',()=>{
 const currentShotTarget={x:0,y:0};
 const currentCameraCenter=frameCast(currentShotTarget,currentShotTarget,[{x:240,y:0}],320,240,80);
 assert.ok(Math.abs(currentCameraCenter.x)<50);
});

test('접어 둔 쪽지에서 미레를 따라갈 때 라온의 머리와 미레의 발에 여백이 남는다',()=>{
  const raonGroundPoint={x:0,y:0,bodyHeight:184};
  for(const [viewportPixelWidth,viewportPixelHeight] of [[696,520],[540,340]]){
    for(const movementProgress of [0,.25,.5,.75,1]){
      const mireGroundPoint={x:320-160*movementProgress,y:160-80*movementProgress,bodyHeight:158.4};
      const cameraZoomRatio=Math.min(1,fitStoryCastZoom([raonGroundPoint,mireGroundPoint],viewportPixelWidth,viewportPixelHeight,160));
      const viewportWorldHeight=viewportPixelHeight/cameraZoomRatio;
      const desiredCameraCenter={x:mireGroundPoint.x,y:mireGroundPoint.y-79.2};
      const actualCameraCenter=frameCast(desiredCameraCenter,mireGroundPoint,[raonGroundPoint],
        viewportPixelWidth/cameraZoomRatio,viewportWorldHeight,160);
      assert.ok(raonGroundPoint.y-raonGroundPoint.bodyHeight >= actualCameraCenter.y-viewportWorldHeight/2+16);
      assert.ok(mireGroundPoint.y <= actualCameraCenter.y+viewportWorldHeight/2-16);
    }
  }
});

test('좁은 전장에서도 양 진영과 발밑 조작 여백을 함께 보여준다',()=>{
  const projectedUnitPositions = [{x:10,y:40},{x:90,y:90},{x:890,y:560}];
  const openingFormationFrame = frameOpeningFormation(projectedUnitPositions,540,404,100,1);
  for (const currentUnitPosition of projectedUnitPositions) {
    assert.ok(Math.abs(currentUnitPosition.x-openingFormationFrame.x)*openingFormationFrame.zoom < 270);
    assert.ok((currentUnitPosition.y-openingFormationFrame.y)*openingFormationFrame.zoom < 150);
    assert.ok((openingFormationFrame.y-currentUnitPosition.y+100)*openingFormationFrame.zoom < 150);
  }
  assert.equal(frameOpeningFormation([],540,404,100,1),undefined);
});

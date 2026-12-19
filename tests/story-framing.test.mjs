import test from 'node:test';
import assert from 'node:assert/strict';
import {composeCast,frameCast,obstructsCast} from '../src/game/storyFraming.mjs';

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

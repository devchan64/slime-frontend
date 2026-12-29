import {sampleActorRoute} from '../src/game/storyDirector.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles: movementTimingFiles}=await build({entryPoints:['src/game/terrain/movementTransition.ts'],bundle:true,write:false,platform:'node',format:'esm'});
const {sampleGroundSegment,FIELD_TILE_MOVEMENT_DURATION_MS: movementTileDuration}=await import(`data:text/javascript;base64,${Buffer.from(movementTimingFiles[0].text).toString('base64')}`);

const {outputFiles}=await build({entryPoints:['src/game/terrain/fieldMotion.ts'],bundle:true,write:false,platform:'node',format:'esm'});
const {FieldMotion,withFieldPlayerActor}=await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
const actor=(column,x,id='slime')=>({id,cell:{column,row:2},point:{x,y:x/2,depth:column*10}});

test('서버 인접 이동은 위치를 보간하고 출발·도착 바닥보다 앞에 그린다',()=>{
 const motion=new FieldMotion();motion.sync('field',[actor(2,100)],0);
 motion.sync('field',[actor(3,164)],10);
 assert.deepEqual(motion.offset('slime',10),{x:-64,y:-32,depth:0});
 assert.deepEqual(motion.offset('slime',(10+movementTileDuration/2)),{x:-32,y:-16,depth:0});
 assert.deepEqual(motion.offset('slime',(10+movementTileDuration)),{x:0,y:0,depth:0});
});
test('중복 상태와 선택 화면 재조회는 이동을 다시 시작하지 않는다',()=>{
 const motion=new FieldMotion();motion.sync('field',[actor(2,100)],0);motion.sync('field',[actor(3,164)],10);
 motion.sync('field',[actor(3,164)],(10+movementTileDuration/2));
 assert.equal(motion.movementElapsedMilliseconds('slime',(10+movementTileDuration/2)),(movementTileDuration/2));
 assert.equal(motion.movementElapsedMilliseconds('slime',(10+movementTileDuration)),undefined);
 assert.equal(motion.offset('slime',(10+movementTileDuration)).x,0);
});
test('연속 확정 이동은 현재 칸의 속도를 보존하고 서버 좌표는 변경하지 않는다',()=>{
 const motion=new FieldMotion();motion.sync('field',[actor(2,100)],0);motion.sync('field',[actor(3,164)],10);
 const next=actor(4,228),original=structuredClone(next);
 motion.sync('field',[next],(10+movementTileDuration/2));
 assert.equal(motion.offset('slime',(10+movementTileDuration/2)).x+next.point.x,132);
 assert.deepEqual(next,original);
 assert.equal(motion.offset('slime',(10+movementTileDuration)).x+next.point.x,164);
 assert.equal(motion.isMovementActive('slime',(10+movementTileDuration*2-1)),true);
 assert.equal(motion.isMovementActive('slime',(10+movementTileDuration*2)),false);
 assert.equal(motion.offset('slime',(10+movementTileDuration*2)).x,0);
 const subsequentActorRecord=actor(5,292);
 motion.sync('field',[subsequentActorRecord],5010);
 assert.equal(motion.isMovementActive('slime',(5010+movementTileDuration-1)),true);
 assert.equal(motion.isMovementActive('slime',(5010+movementTileDuration)),false);
});
test('공간/회전/세대 변경·원거리 보정·사라진 개체 재등장은 즉시 배치한다',()=>{
 const motion=new FieldMotion();motion.sync('field',[actor(2,100)],0);motion.sync('field',[actor(5,292)],10);
 assert.equal(motion.offset('slime',10).x,0);
 motion.sync('field:rotated',[actor(6,356)],20);assert.equal(motion.offset('slime',20).x,0);
 motion.sync('field:rotated',[],30);motion.sync('field:rotated',[actor(7,420)],40);
 assert.equal(motion.offset('slime',40).x,0);
 motion.clear();assert.equal(motion.offset('slime',40).x,0);
});

test('걷기 상태는 인접 이동 중에만 켜지고 완료·순간 배치 시 꺼진다',()=>{
 const fieldMotionTracker=new FieldMotion();
 fieldMotionTracker.sync('field',[actor(2,100)],0);
 assert.equal(fieldMotionTracker.isMovementActive('slime',0),false);
 fieldMotionTracker.sync('field',[actor(3,164)],10);
 assert.equal(fieldMotionTracker.isMovementActive('slime',(10+movementTileDuration-1)),true);
 assert.equal(fieldMotionTracker.isMovementActive('slime',(10+movementTileDuration)),false);
 fieldMotionTracker.sync('field',[actor(6,356)],200);
 assert.equal(fieldMotionTracker.isMovementActive('slime',200),false);
});

test('몸체와 그림자가 함께 접근하고 깊이는 바닥 위에 유지한다',()=>{
 const currentMotionTracker=new FieldMotion();
 currentMotionTracker.sync('field',[actor(2,100)],0);
 currentMotionTracker.sync('field',[actor(3,164)],10);
 const currentMotionOffset=currentMotionTracker.offset('slime',(10+movementTileDuration*2/3));
 assert.ok(currentMotionOffset.x > -24 && currentMotionOffset.x < -20);
 assert.ok(Math.abs(currentMotionOffset.y-currentMotionOffset.x/2)<1e-10);
 assert.equal(currentMotionOffset.depth,0);
 assert.ok(currentMotionTracker.offset('slime',(10+movementTileDuration*.9)).x>currentMotionOffset.x);
 assert.deepEqual(currentMotionTracker.offset('slime',(10+movementTileDuration)),{x:0,y:0,depth:0});
});


test('필드의 서버 방향은 현재 재생 구간을 따르며 다음 도착 방향을 미리 표시하지 않는다',()=>{
 const currentMotionTracker=new FieldMotion();
 currentMotionTracker.sync('field',[actor(2,100)],0);
 currentMotionTracker.sync('field',[{...actor(3,164),serverWorldFacing:'column_positive'}],10);
 currentMotionTracker.sync('field',[{...actor(4,228),serverWorldFacing:'row_negative'}],(10+movementTileDuration/2));
 assert.equal(currentMotionTracker.currentWorldFacing('slime',(10+movementTileDuration-1)),'column_positive');
 assert.equal(currentMotionTracker.currentWorldFacing('slime',(10+movementTileDuration)),'row_negative');
 assert.equal(currentMotionTracker.currentWorldFacing('slime',(10+movementTileDuration*2)),undefined);
 currentMotionTracker.sync('field',[actor(5,292)],4010);
 assert.equal(currentMotionTracker.currentWorldFacing('slime',4100),undefined);
 assert.throws(()=>currentMotionTracker.sync('field',[{...actor(6,356),serverWorldFacing:'invalid'}],4200),/방향/);
});


test('양방향 이동의 모든 걷기 프레임에서 겹친 바닥에 가려지지 않고 완료 시 깊이를 복원한다',()=>{
 for(const [currentStartColumn,currentEndColumn] of [[2,3],[3,2]]){
  const currentMotionTracker=new FieldMotion();
  const currentStartActor=actor(currentStartColumn,currentStartColumn*64);
  const currentEndActor=actor(currentEndColumn,currentEndColumn*64);
  currentMotionTracker.sync('field',[currentStartActor],0);
  currentMotionTracker.sync('field',[currentEndActor],10);
  for(let currentFrameIndex=0;currentFrameIndex<4;currentFrameIndex++){
   const currentRenderedDepth=currentEndActor.point.depth+currentMotionTracker.offset('slime',10+currentFrameIndex*(movementTileDuration/4)).depth;
   assert.equal(currentRenderedDepth,Math.max(currentStartActor.point.depth,currentEndActor.point.depth));
  }
  assert.equal(currentMotionTracker.offset('slime',(10+movementTileDuration)).depth,0);
 }
});

test('완료 구간을 정리해도 연속 걷기 프레임 시각은 유지한다',()=>{
 const currentMotionTracker=new FieldMotion();
 currentMotionTracker.sync('phase',[actor(0,0)],0);
 currentMotionTracker.sync('phase',[actor(1,64)],10);
 currentMotionTracker.sync('phase',[actor(2,128)],(10+movementTileDuration*.6));
 const currentPreviousOffset=currentMotionTracker.offset('slime',(10+movementTileDuration*1.4));
 currentMotionTracker.sync('phase',[actor(3,192)],(10+movementTileDuration*1.4));
 assert.equal(currentMotionTracker.movementElapsedMilliseconds('slime',(10+movementTileDuration*1.4)),(movementTileDuration*1.4));
 assert.ok(Math.abs(currentMotionTracker.offset('slime',10+movementTileDuration*1.4).x+192-(currentPreviousOffset.x+128))<1e-10);
 assert.equal(currentMotionTracker.isMovementActive('slime',(10+movementTileDuration*3)),false);
 currentMotionTracker.sync('phase',[actor(4,256)],3000);
 assert.ok(Math.abs(currentMotionTracker.movementElapsedMilliseconds('slime',3000)-3*movementTileDuration)<1e-7);
});

test('이동 중 구간 방향을 유지하고 완료 후 서버가 확정한 마지막 방향을 반환한다',()=>{
 const currentMotionTracker=new FieldMotion();
 currentMotionTracker.sync('field',[{...actor(2,100),serverWorldFacing:'row_positive'}],0);
 currentMotionTracker.sync('field',[{...actor(3,164),serverWorldFacing:'column_positive'}],10);
 assert.equal(currentMotionTracker.currentWorldFacing('slime',(10+movementTileDuration-1)),'column_positive');
 assert.equal(currentMotionTracker.settledWorldFacing('slime',(10+movementTileDuration-1)),undefined);
 assert.equal(currentMotionTracker.settledWorldFacing('slime',(10+movementTileDuration)),'column_positive');
 currentMotionTracker.sync('field',[{...actor(3,164),serverWorldFacing:'row_negative'}],(movementTileDuration*1.4));
 assert.equal(currentMotionTracker.settledWorldFacing('slime',(movementTileDuration*1.4)),'row_negative');
 currentMotionTracker.sync('field',[actor(3,164)],800);
 assert.equal(currentMotionTracker.settledWorldFacing('slime',800),'row_negative');
});

test('필드와 마을도 정지 시간을 제외하고 걷기 위상을 이어간다',()=>{
 const currentMotionTracker=new FieldMotion();
 currentMotionTracker.sync('delayed',[actor(0,0)],0);
 for(let currentStepIndex=0;currentStepIndex<9;currentStepIndex++){
  const currentStepTime=100+currentStepIndex*2000;
  currentMotionTracker.sync('delayed',[actor(currentStepIndex+1,(currentStepIndex+1)*64)],currentStepTime);
  assert.ok(Math.abs(currentMotionTracker.movementElapsedMilliseconds('slime',currentStepTime)-currentStepIndex*movementTileDuration)<1e-7);
 }
});

test('유나의 세 칸 보행은 양방향에서 매 프레임 발과 그림자를 두 타일 위에 유지한다',()=>{
 const point=([x,y])=>({x,y,depth:(x+y)*100});
 for(const direction of [1,-1]){
   const cells=[14,15,16,17].map(x=>[x,5]);
   if(direction<0)cells.reverse();
   for(let ms=0;ms<=1650;ms+=10){
     const pose=sampleActorRoute(cells[0],cells.slice(1),ms,1650);
     const from=point(pose.cell),to=point(pose.to??pose.cell);
     const ground=sampleGroundSegment(from,to,pose.progress);
     assert.equal(ground.depth,Math.max(from.depth,to.depth));
     assert.ok(Math.abs(ground.x-(cells[0][0]+direction*ms/550))<1e-8);
   }
 }
});

test('솔로 필드 본체는 이동 좌표를 따르고 파티·전투에 중복으로 나타나지 않는다',()=>{
  const localFieldPlayer={id:'self',mode:'FIELD',name:'가람',position:{column:15,row:11},fieldFacing:'down_right'};
  const soloFieldState={me:localFieldPlayer,members:[]};
  const renderedFieldState=withFieldPlayerActor(soloFieldState);
  assert.equal(soloFieldState.members.length,0);
  assert.equal(renderedFieldState.members[0].facing,localFieldPlayer.fieldFacing);
  assert.deepEqual(renderedFieldState.members[0].position,localFieldPlayer.position);
  const updatedFieldPosition={column:17,row:9};
  assert.deepEqual(withFieldPlayerActor({...soloFieldState,me:{...localFieldPlayer,position:updatedFieldPosition}}).members[0].position,updatedFieldPosition);
  const partyFieldState={...soloFieldState,members:[{id:'other'},localFieldPlayer]};
  for(const originalSceneState of [partyFieldState,{...soloFieldState,battle:{}},
    {...soloFieldState,me:{...localFieldPlayer,mode:'LOBBY'}}]){
    assert.equal(withFieldPlayerActor(originalSceneState),originalSceneState);
  }
});

test('직선 연속 이동 중 걷기 셀이 바뀌어도 카메라와 그림자의 속도는 일정하다',()=>{
  const motion = new FieldMotion();
  motion.sync('field',[actor(1,0)],0);
  motion.sync('field',[actor(2,64)],0);
  motion.sync('field',[actor(3,128)],movementTileDuration/2);
  for (let frame=20; frame<=64; frame++) {
    const now = frame*movementTileDuration/40;
    const offset = motion.offset('slime',now);
    assert.ok(Math.abs(offset.x+128-64*frame/40)<1e-7);
    assert.ok(Math.abs(offset.y+64-32*frame/40)<1e-7);
    const contact = motion.walkingContact('slime',now);
    assert.ok(contact && Math.hypot(contact.shiftX,contact.shiftY)<1.5);
  }
  motion.clear();
  assert.equal(motion.walkingContact('slime',movementTileDuration),undefined);
});

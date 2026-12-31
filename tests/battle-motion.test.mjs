import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles: movementTimingFiles}=await build({entryPoints:['src/game/terrain/movementTransition.ts'],bundle:true,write:false,platform:'node',format:'esm'});
const {FIELD_TILE_MOVEMENT_DURATION_MS: movementTileDuration}=await import(`data:text/javascript;base64,${Buffer.from(movementTimingFiles[0].text).toString('base64')}`);

const {outputFiles}=await build({entryPoints:['src/game/terrain/battleMotion.ts'],bundle:true,write:false,platform:'node',format:'esm'});
const {BattleMotion}=await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
const point=p=>({x:p.column*10,y:p.row*10,depth:p.column+p.row});
const state=(position,log=[])=>({units:[{id:'hero',hp:10,position}],log});
const start={column:0,row:0},corner={column:1,row:0},end={column:1,row:1};
const move={unitId:'hero',action:'MOVE',path:[corner,end]};
const attack={unitId:'hero',action:'ATTACK',targetId:'enemy'};
test('확정 경로를 꺾이는 칸까지 순서대로 재생하고 중복 스냅샷은 재시작하지 않는다',()=>{
 const m=new BattleMotion();m.sync('a',state(start),point,0);
 m.sync('a',state(end,[move]),point,10);
 assert.deepEqual(m.offset('hero',10),{x:-10,y:-10,depth:-1});
 assert.deepEqual(m.offset('hero',(10+movementTileDuration)),{x:0,y:-10,depth:0});
 m.sync('a',state(end,[move]),point,(20+movementTileDuration));
 assert.equal(m.movementElapsedMilliseconds('hero',(20+movementTileDuration)),(10+movementTileDuration));
 assert.equal(m.movementElapsedMilliseconds('hero',(10+movementTileDuration*2)),undefined);
 assert.deepEqual(m.offset('hero',(10+movementTileDuration*2)),{x:0,y:0,depth:0});
});
test('접속과 회전·전장 변경은 과거 경로를 재생하지 않는다',()=>{
 const m=new BattleMotion();m.sync('a',state(end,[move]),point,0);
 assert.equal(m.offset('hero',0).x,0);
 m.sync('b',state(end,[move]),point,20);
 assert.equal(m.offset('hero',20).y,0);
 m.sync('b',null,point,30);assert.equal(m.offset('hero',30).x,0);
});
test('한 스냅샷의 연속 이동은 앞 경로 뒤에 이어 붙인다',()=>{
 const m=new BattleMotion();m.sync('a',state(start),point,0);
 m.sync('a',state(end,[{...move,path:[corner]},{...move,path:[end]}]),point,10);
 assert.deepEqual(m.offset('hero',(10+movementTileDuration)),{x:0,y:-10,depth:0});
 assert.deepEqual(m.offset('hero',(10+movementTileDuration*2)),{x:0,y:0,depth:0});
});

test('서버 구간 방향은 위치 보간과 같은 경계에서 전환하고 완료 후 해제한다',()=>{
 const battleMotionTracker=new BattleMotion();
 battleMotionTracker.sync('a',state(start),point,0);
 const directedMoveRecord={...move,pathFacings:['column_positive','row_positive']};
 battleMotionTracker.sync('a',state(end,[directedMoveRecord]),point,10);
 assert.equal(battleMotionTracker.currentWorldFacing('hero',(10+movementTileDuration-1)),'column_positive');
 assert.equal(battleMotionTracker.currentWorldFacing('hero',(10+movementTileDuration)),'row_positive');
 battleMotionTracker.sync('a',state(end,[directedMoveRecord]),point,(20+movementTileDuration));
 assert.equal(battleMotionTracker.currentWorldFacing('hero',(10+movementTileDuration*2-1)),'row_positive');
 assert.equal(battleMotionTracker.currentWorldFacing('hero',(10+movementTileDuration*2)),undefined);
});
test('연속 경로의 방향을 이어 붙이고 구버전 무방향 로그는 방향을 추측하지 않는다',()=>{
 const battleMotionTracker=new BattleMotion();
 battleMotionTracker.sync('a',state(start),point,0);
 battleMotionTracker.sync('a',state(end,[{...move,path:[corner],pathFacings:['column_positive']},{...move,path:[end],pathFacings:['row_positive']}]),point,10);
 assert.equal(battleMotionTracker.currentWorldFacing('hero',10),'column_positive');
 assert.equal(battleMotionTracker.currentWorldFacing('hero',(10+movementTileDuration)),'row_positive');
 battleMotionTracker.sync('b',state(start),point,0);
 battleMotionTracker.sync('b',state(end,[move]),point,10);
 assert.equal(battleMotionTracker.currentWorldFacing('hero',10),undefined);
});
test('경로와 맞지 않는 방향 정보는 명시적으로 거절한다',()=>{
 for(const invalidPathFacings of [[],['column_positive'],['invalid','row_positive']]){
  const battleMotionTracker=new BattleMotion();battleMotionTracker.sync('a',state(start),point,0);
  assert.throws(()=>battleMotionTracker.sync('a',state(end,[{...move,pathFacings:invalidPathFacings}]),point,10),/방향/);
 }
});

test('일반 공격은 전용 액션 연출이 담당하며 전장 이동 오프셋에 중복 적용하지 않는다',()=>{
 const battleMotionTracker=new BattleMotion();
 const initialBattle={units:[{id:'hero',hp:10,position:start},{id:'enemy',hp:10,position:{column:2,row:0}}],log:[]};
 const attackedBattle={...initialBattle,log:[attack]};
 const projectBattlePoint=p=>({x:p.column*10,y:p.row*10,depth:p.column+p.row});
 battleMotionTracker.sync('attack',initialBattle,projectBattlePoint,0);
 battleMotionTracker.sync('attack',attackedBattle,projectBattlePoint,10);
 assert.deepEqual(battleMotionTracker.offset('hero',145),{x:0,y:0,depth:0});
 assert.deepEqual(battleMotionTracker.offset('enemy',145),{x:0,y:0,depth:0});
 battleMotionTracker.sync('attack',attackedBattle,projectBattlePoint,150);
 assert.deepEqual(battleMotionTracker.offset('hero',(10+movementTileDuration*.6)),{x:0,y:0,depth:0});
});

test('공격 돌진은 걷기로 처리하지 않고 이동 경로의 종료 경계에서 걷기를 해제한다',()=>{
 const battleMotionTracker=new BattleMotion();
 battleMotionTracker.sync('a',state(start),point,0);
 battleMotionTracker.sync('a',state(start,[attack]),point,10);
 assert.equal(battleMotionTracker.isMovementActive('hero',10),false);
 battleMotionTracker.sync('a',state(end,[attack,move]),point,20);
 assert.equal(battleMotionTracker.isMovementActive('hero',(20+movementTileDuration*2-1)),true);
 assert.equal(battleMotionTracker.isMovementActive('hero',(20+movementTileDuration*2)),false);
});

test('직각 경로에서도 각 구간 중간을 지나 도착점을 넘지 않는다',()=>{
 const battleMotionTracker=new BattleMotion();
 battleMotionTracker.sync('a',state(start),point,0);
 battleMotionTracker.sync('a',state(end,[move]),point,10);
 assert.deepEqual(battleMotionTracker.offset('hero',(10+movementTileDuration/2)),{x:-5,y:-10,depth:-1});
 assert.deepEqual(battleMotionTracker.offset('hero',(10+movementTileDuration*1.5)),{x:0,y:-5,depth:0});
 const currentMovementOffset=battleMotionTracker.offset('hero',(10+movementTileDuration*5/3));
 assert.ok(currentMovementOffset.y > -3.75 && currentMovementOffset.y < -3);
 assert.equal(battleMotionTracker.isMovementActive('hero',(10+movementTileDuration*2-1)),true);
 assert.equal(battleMotionTracker.isMovementActive('hero',(10+movementTileDuration*2)),false);
});

test('표시 HP 0의 생존 유닛은 이동을 이어가고 실제 전투불능 갱신에서만 멈춘다',()=>{
 const currentMotionTracker=new BattleMotion();
 const currentAliveBattle=state(start);
 currentAliveBattle.units[0]={...currentAliveBattle.units[0],hp:0,healthDepleted:false};
 currentMotionTracker.sync('fractional',currentAliveBattle,point,0);
 const currentMovingBattle={units:[{...currentAliveBattle.units[0],position:end}],log:[move]};
 currentMotionTracker.sync('fractional',currentMovingBattle,point,10);
 assert.equal(currentMotionTracker.isMovementActive('hero',100),true);
 assert.notDeepEqual(currentMotionTracker.offset('hero',100),{x:0,y:0,depth:0});
 currentMotionTracker.sync('fractional',currentMovingBattle,point,110);
 assert.equal(currentMotionTracker.isMovementActive('hero',120),true);
 const currentDefeatedBattle={...currentMovingBattle,units:[{...currentMovingBattle.units[0],healthDepleted:true}]};
 currentMotionTracker.sync('fractional',currentDefeatedBattle,point,130);
 assert.equal(currentMotionTracker.isMovementActive('hero',140),false);
 assert.deepEqual(currentMotionTracker.offset('hero',140),{x:0,y:0,depth:0});
});




test('이동 도중 받은 다음 경로는 현재 칸의 위치·방향·한 칸 종료 시각을 유지한다',()=>{
 const currentMotionTracker=new BattleMotion();
 const firstMovementRecord={...move,path:[corner],pathFacings:['column_positive']};
 const secondMovementRecord={...move,path:[end],pathFacings:['row_positive']};
 currentMotionTracker.sync('queued',state(start),point,0);
 currentMotionTracker.sync('queued',state(corner,[firstMovementRecord]),point,10);
 const previousMovementOffset=currentMotionTracker.offset('hero',(10+movementTileDuration/2));
 currentMotionTracker.sync('queued',state(end,[firstMovementRecord,secondMovementRecord]),point,(10+movementTileDuration/2));
 const appendedMovementOffset=currentMotionTracker.offset('hero',(10+movementTileDuration/2));
 for(const currentCoordinateName of ['x','y','depth'])
   assert.ok(Math.abs(point(corner)[currentCoordinateName]+previousMovementOffset[currentCoordinateName]-point(end)[currentCoordinateName]-appendedMovementOffset[currentCoordinateName])<1e-12);
 assert.equal(currentMotionTracker.currentWorldFacing('hero',(10+movementTileDuration-1)),'column_positive');
 assert.equal(currentMotionTracker.currentWorldFacing('hero',(10+movementTileDuration)),'row_positive');
 assert.deepEqual(currentMotionTracker.offset('hero',(10+movementTileDuration)),{x:0,y:-10,depth:0});
 assert.equal(currentMotionTracker.isMovementActive('hero',(10+movementTileDuration*2-1)),true);
 assert.equal(currentMotionTracker.isMovementActive('hero',(10+movementTileDuration*2)),false);
 assert.deepEqual(currentMotionTracker.offset('hero',(10+movementTileDuration*2)),{x:0,y:0,depth:0});
 const thirdMovementRecord={...move,path:[corner],pathFacings:['row_negative']};
 currentMotionTracker.sync('queued',state(corner,[firstMovementRecord,secondMovementRecord,thirdMovementRecord]),point,5010);
 assert.equal(currentMotionTracker.isMovementActive('hero',(5010+movementTileDuration-1)),true);
 assert.equal(currentMotionTracker.isMovementActive('hero',(5010+movementTileDuration)),false);
});


test('전투 이동의 12프레임 동안 출발·도착 바닥보다 앞에 그리고 세 칸 뒤 종료한다',()=>{
 for(const currentDirectionSign of [1,-1]){
  const currentMotionTracker=new BattleMotion();
  const currentStartPosition={column:currentDirectionSign>0?0:3,row:0};
  const currentMiddlePosition={column:currentDirectionSign>0?1:2,row:0};
  const currentThirdPosition={column:currentDirectionSign>0?2:1,row:0};
  const currentEndPosition={column:currentDirectionSign>0?3:0,row:0};
  const currentProjectPosition=currentPosition=>({x:currentPosition.column*100,y:0,depth:currentPosition.column*100});
  currentMotionTracker.sync('depth',state(currentStartPosition),currentProjectPosition,0);
  currentMotionTracker.sync('depth',state(currentEndPosition,[{...move,path:[currentMiddlePosition,currentThirdPosition,currentEndPosition]}]),currentProjectPosition,10);
  for(let currentFrameIndex=0;currentFrameIndex<12;currentFrameIndex++){
   const currentMovementOffset=currentMotionTracker.offset('hero',10+currentFrameIndex*(movementTileDuration/4));
   const currentSegmentStart=[currentStartPosition,currentMiddlePosition,currentThirdPosition][Math.floor(currentFrameIndex/4)];
   const currentSegmentEnd=[currentMiddlePosition,currentThirdPosition,currentEndPosition][Math.floor(currentFrameIndex/4)];
   assert.equal(currentProjectPosition(currentEndPosition).depth+currentMovementOffset.depth,
    Math.max(currentProjectPosition(currentSegmentStart).depth,currentProjectPosition(currentSegmentEnd).depth));
  }
  assert.equal(currentMotionTracker.isMovementActive('hero',(10+movementTileDuration*3)),false);
  assert.deepEqual(currentMotionTracker.offset('hero',(10+movementTileDuration*3)),{x:0,y:0,depth:0});
 }
});

test('전투 경로 추가로 완료 구간을 정리해도 걷기 프레임은 이어진다',()=>{
 const currentMotionTracker=new BattleMotion();
 currentMotionTracker.sync('phase',state(start),point,0);
 currentMotionTracker.sync('phase',state(end,[move]),point,10);
 const currentPreviousOffset=currentMotionTracker.offset('hero',(10+movementTileDuration*1.4));
 const currentNextMove={...move,path:[corner]};
 currentMotionTracker.sync('phase',state(corner,[move,currentNextMove]),point,(10+movementTileDuration*1.4));
 assert.equal(currentMotionTracker.movementElapsedMilliseconds('hero',(10+movementTileDuration*1.4)),(movementTileDuration*1.4));
 assert.ok(Math.abs(currentMotionTracker.offset('hero',(10+movementTileDuration*1.4)).y+point(corner).y-currentPreviousOffset.y-point(end).y)<1e-10);
 assert.equal(currentMotionTracker.isMovementActive('hero',(10+movementTileDuration*3)),false);
 currentMotionTracker.sync('phase',state(end,[move,currentNextMove,{...move,path:[end]}]),point,3000);
 assert.ok(Math.abs(currentMotionTracker.movementElapsedMilliseconds('hero',3000)-3*movementTileDuration)<1e-7);
});

test('한 칸씩 대기 후 이동해도 이동 시간만 계속 누적한다',()=>{
 const currentMotionTracker=new BattleMotion();
 currentMotionTracker.sync('delayed',state(start),point,0);
 const currentMovementLogs=[];
 for(let currentStepIndex=0;currentStepIndex<9;currentStepIndex++){
  const currentStepPosition={column:currentStepIndex+1,row:0};
  currentMovementLogs.push({...move,path:[currentStepPosition]});
  const currentStepTime=100+currentStepIndex*2000;
  currentMotionTracker.sync('delayed',state(currentStepPosition,[...currentMovementLogs]),point,currentStepTime);
  assert.ok(Math.abs(currentMotionTracker.movementElapsedMilliseconds('hero',currentStepTime)-currentStepIndex*movementTileDuration)<1e-7);
  assert.equal(currentMotionTracker.isMovementActive('hero',currentStepTime+movementTileDuration),false);
 }
});

test('아군 이탈은 전장이 다시 보일 때 한 번 재생하고 다른 유닛이 들어오면 지운다',()=>{
 const allyBattleMotion=new BattleMotion();
 const livingAllyState=state(start);
 livingAllyState.units[0].side='ally';
 const fallenAllyState={units:[{...livingAllyState.units[0],hp:0}],log:[attack]};
 allyBattleMotion.sync('first',livingAllyState,point,0);
 allyBattleMotion.sync('first',fallenAllyState,point,10);
 assert.deepEqual(allyBattleMotion.sampleBattleExits(3000),[{position:start,progress:0}]);
 allyBattleMotion.sync('first',fallenAllyState,point,3100);
 assert.ok(allyBattleMotion.sampleBattleExits(3200)[0].progress>0);
 allyBattleMotion.sync('first',{...fallenAllyState,units:[...fallenAllyState.units,{id:'enemy',hp:5,position:start}]},point,3300);
 assert.deepEqual(allyBattleMotion.sampleBattleExits(3300),[]);
 allyBattleMotion.sync('second',fallenAllyState,point,3400);
 assert.deepEqual(allyBattleMotion.sampleBattleExits(3400),[]);
});

test('공격 전환은 마지막 칸 도착 후 90ms까지 기다리며 다른 유닛에는 영향을 주지 않는다',()=>{
 const motion=new BattleMotion();
 motion.sync('a',state(start),point,0);
 motion.sync('a',state(end,[move,attack]),point,10);
 const arrival=10+movementTileDuration*2;
 assert.equal(motion.isSettling('enemy',10),false);
 assert.equal(motion.isSettling('hero',arrival+89),true);
 assert.equal(motion.isSettling('hero',arrival+90),false);
});

test('최근 50건의 길이가 같아도 새 이동만 재생하고 누락 구간에서는 순간이동을 보간하지 않는다',()=>{
 const tracker=new BattleMotion();
 const history=Array(50).fill(attack);
 const initial={...state(start,history),logOffset:7};
 const latest={...state(end,[...history.slice(1),{...move,pathFacings:['column_positive','row_positive']}]),logOffset:8};
 tracker.sync('a',initial,point,0);
 tracker.sync('a',latest,point,10);
 tracker.sync('a',latest,point,20);
 assert.equal(tracker.currentWorldFacing('hero',20),'column_positive');
 assert.equal(tracker.movementElapsedMilliseconds('hero',20),10);
 assert.equal(tracker.currentWorldFacing('hero',10+movementTileDuration),'row_positive');
 tracker.sync('a',{...latest,logOffset:100},point,30);
 assert.equal(tracker.isMovementActive('hero',30),false);
});

test('50건 이후 이동 다음의 공격도 한 번만 재생한다',async()=>{
 const bundle=await build({entryPoints:['src/game/battle/actionTimeline.ts'],bundle:true,write:false,platform:'node',format:'esm'});
 const {BattleActionTimeline}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
 const timeline=new BattleActionTimeline();
 const battle={id:'sample',units:[{id:'hero'},{id:'enemy'}],log:Array(50).fill(move)};
 timeline.synchronizeActionResults(battle,'session',true);
 const next={...battle,logOffset:1,log:[...battle.log.slice(1),attack]};
 timeline.synchronizeActionResults(next,'session',true);
 timeline.synchronizeActionResults(next,'session',true);
 assert.equal(timeline.pendingActionEntries.length,1);
 assert.equal(timeline.pendingActionEntries[0].executionIdentifier,'session:sample:50');
});

test('방향 전환과 반전은 꼭짓점에서 감속한 뒤 다음 칸 방향으로 출발한다',()=>{
 for(const nextBattlePosition of [end,start]){
  const currentMotionTracker=new BattleMotion();
  currentMotionTracker.sync('turn',state(start),point,0);
  const nextMovementRecord={...move,path:[corner,nextBattlePosition],
   pathFacings:['column_positive',nextBattlePosition===start?'column_negative':'row_positive']};
  currentMotionTracker.sync('turn',state(nextBattlePosition,[nextMovementRecord]),point,0);
  const projectedTargetPoint=point(nextBattlePosition);
  const distanceFromCorner=elapsedMovementTime=>{
   const currentMotionOffset=currentMotionTracker.offset('hero',elapsedMovementTime);
   return Math.hypot(projectedTargetPoint.x+currentMotionOffset.x-10,projectedTargetPoint.y+currentMotionOffset.y);
  };
  assert.equal(distanceFromCorner(movementTileDuration),0);
  for(const currentTimeOffset of [-10,10]){
   assert.ok(distanceFromCorner(movementTileDuration+currentTimeOffset)<0.04);
  }
  assert.equal(currentMotionTracker.currentWorldFacing('hero',movementTileDuration-1),'column_positive');
  assert.equal(currentMotionTracker.currentWorldFacing('hero',movementTileDuration),nextMovementRecord.pathFacings[1]);
 }
});

test('몬스터 이탈은 마지막 위치에서 한 번만 보이며 재접속·중복 수신은 제외한다',()=>{
 const motion = new BattleMotion();
 const position = {column:3,row:7};
 const monster = {id:'target',side:'enemy',monsterTypeId:'sample',hp:8,position};
 const sync = (unit,time) => motion.sync('sample',{units:[unit],log:[]},point,time);
 const fallen = {...monster,hp:0,healthDepleted:true};
 sync({...monster,position:{column:2,row:7}},0);
 sync(fallen,10);
 sync(fallen,20);
 assert.deepEqual(motion.sampleBattleExits(3000),[{position,progress:0}]);
 sync(fallen,3100);
 assert.equal(motion.sampleBattleExits(3450)[0].progress,0.5);
 assert.deepEqual(motion.sampleBattleExits(3900),[]);
 sync(fallen,4000);
 assert.deepEqual(motion.sampleBattleExits(4100),[]);
 motion.clear();
 sync(fallen,4200);
 assert.deepEqual(motion.sampleBattleExits(4300),[]);
});

const escortEvent = {unitId:'support', action:'SKILL', targetId:'hero', escortEffect:'protect', executionId:'battle:1'};
function escortBattle(log, companion='raon', hp=10) {
  return {log, units:[
    {id:'support', storyCompanion:companion, side:'ally', hp:2, position:corner},
    {id:'hero', side:'ally', hp, position:end},
  ]};
}

test('라온 보호·방어 지휘는 전투판이 드러난 때부터 한 번만 표시한다',()=>{
  for (const escortEffect of ['protect','rally_guard']) {
    const motion = new BattleMotion();
    const event = {...escortEvent,escortEffect};
    motion.sync('a',escortBattle([]),point,0);
    motion.sync('a',escortBattle([event]),point,1);
    assert.deepEqual(motion.sampleEscortPulses(3000),[{position:end,progress:0}]);
    motion.sync('a',escortBattle([event]),point,3100);
    assert.equal(motion.sampleEscortPulses(3270)[0].progress,0.5);
    assert.deepEqual(motion.sampleEscortPulses(3540),[]);
    motion.sync('a',escortBattle([event,event]),point,3600);
    assert.deepEqual(motion.sampleEscortPulses(3600),[]);
  }
});

test('접속 이력과 수신 공백, 자리 교환, 일반 방어, 다른 동료와 이탈 대상은 제외한다',()=>{
  const motion = new BattleMotion();
  motion.sync('a',escortBattle([escortEvent]),point,0);
  motion.sync('a',escortBattle([escortEvent,escortEvent]),point,1);
  assert.deepEqual(motion.sampleEscortPulses(1),[]);
  motion.sync('a',{...escortBattle([escortEvent]),logOffset:10},point,2);
  assert.deepEqual(motion.sampleEscortPulses(2),[]);
  for (const battle of [
    escortBattle([{...escortEvent,escortEffect:'swap_positions'}]),
    escortBattle([{...escortEvent,action:'GUARD'}]),
    escortBattle([escortEvent],'tesa'),
    escortBattle([escortEvent],'raon',0),
  ]) {
    motion.clear();
    motion.sync('b',escortBattle([]),point,3);
    motion.sync('b',battle,point,4);
    assert.deepEqual(motion.sampleEscortPulses(4),[]);
  }
});

test('호위 대상의 이동이 끝나면 도착한 칸에 표시하고 재접속 시 지운다',()=>{
  const motion = new BattleMotion();
  const initial = escortBattle([]);
  initial.units[1].position = start;
  motion.sync('a',initial,point,0);
  const result = escortBattle([move,escortEvent]);
  motion.sync('a',result,point,1);
  assert.deepEqual(motion.sampleEscortPulses(2),[]);
  assert.deepEqual(motion.sampleEscortPulses(3000),[{position:end,progress:0}]);
  motion.sync('reconnected',result,point,3001);
  assert.deepEqual(motion.sampleEscortPulses(3001),[]);
});

test('동료가 교대로 움직이면 기록 순서대로 출발하고 중복 수신은 대기 시간을 늘리지 않는다',()=>{
 const motion=new BattleMotion();
 const party=(a,b)=>['raon','mire'].map((id,row)=>({id,hp:10,side:'ally',position:{column:row?b:a,row}}));
 const steps=party(1,1).map(unit=>({unitId:unit.id,action:'MOVE',path:[unit.position]}));
 const duration=movementTileDuration;
 motion.sync('battle',{units:party(0,0),log:[]},point,0);
 const pair={units:party(1,1),log:steps};
 motion.sync('battle',pair,point,0);
 motion.sync('battle',pair,point,duration/4);
 const third={...steps[0],path:[{column:2,row:0}]};
 motion.sync('battle',{units:party(2,1),log:[...steps,third]},point,duration/3);
 assert.equal(motion.offset('raon',duration/2).x,-15);
 assert.equal(motion.offset('mire',duration/2).x,-10);
 assert.equal(motion.movementElapsedMilliseconds('mire',duration/2),undefined);
 assert.equal(motion.movementElapsedMilliseconds('mire',duration),0);
 assert.equal(motion.offset('raon',duration*1.5).x,-10);
 assert.equal(motion.isMovementActive('raon',duration*1.5),false);
 assert.ok(Math.abs(motion.offset('mire',duration*1.5).x + 5) < 1e-8);
 assert.ok(Math.abs(motion.offset('raon',duration*2.5).x + 5) < 1e-8);
 motion.sync('battle',null,point,duration*2.5);
 assert.equal(motion.offset('raon',duration*2.5).x,0);
});

test('이동 기록은 마지막 칸까지 진행 중이며 로그 잘림·재수신으로 다시 시작하지 않는다', () => {
  const motion = new BattleMotion();
  const updates = [];
  motion.onMovingRows = (id, rows) => updates.push([id, rows]);
  const snapshot = (position, log) => ({...state(position, log), id:'test', logOffset:12});
  motion.sync('map', snapshot(start, []), point, 0);
  motion.sync('map', snapshot(end, [move]), point, 10);
  motion.sync('map', snapshot(end, [move]), point, 11);
  motion.updateMovingRows(10 + 2 * movementTileDuration - 1);
  assert.deepEqual(updates, [['test', [12]]]);
  motion.updateMovingRows(10 + 2 * movementTileDuration);
  assert.deepEqual(updates.at(-1), ['test', []]);
  motion.sync('other', snapshot(end, [move]), point, 1000);
  assert.equal(updates.length, 2);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const actorPickingBundle=await build({entryPoints:['@slime/engine/actor/actorPicking'],bundle:true,write:false,format:'esm',platform:'node'});
const {pickActorPosition,pickBattleTarget}=await import('data:text/javascript;base64,'+Buffer.from(actorPickingBundle.outputFiles[0].text).toString('base64'));
const actorRegionEntries=[
 {position:{column:1,row:1},depth:2,left:0,right:20,top:0,bottom:40},
 {position:{column:2,row:2},depth:3,left:10,right:30,top:10,bottom:50},
];
test('겹친 이미지는 앞쪽부터 선택하며 반복 선택으로 가려진 대상과 앞쪽을 순환한다',()=>{
 const pointerWorldPoint={x:15,y:20};
 assert.deepEqual(pickActorPosition(pointerWorldPoint,actorRegionEntries,null),{column:2,row:2});
 assert.deepEqual(pickActorPosition(pointerWorldPoint,actorRegionEntries,{column:2,row:2}),{column:1,row:1});
 assert.deepEqual(pickActorPosition(pointerWorldPoint,actorRegionEntries,{column:1,row:1}),{column:2,row:2});
});
test('빈 공간은 타일 선택으로 넘기고 동일 타일의 복수 이미지는 중복 순환하지 않는다',()=>{
 assert.equal(pickActorPosition({x:100,y:100},actorRegionEntries,null),null);
 assert.deepEqual(pickActorPosition({x:15,y:20},[...actorRegionEntries,actorRegionEntries[1]],{column:2,row:2}),{column:1,row:1});
 assert.deepEqual(pickActorPosition({x:5,y:5},actorRegionEntries,{column:1,row:1}),{column:1,row:1});
});

test('유닛 이미지에 가려진 이동 가능 칸은 유닛 뒤에 순환하며 같은 좌표는 중복하지 않는다',()=>{
 const point={x:15,y:20}, floor={column:3,row:3};
 assert.deepEqual(pickActorPosition(point,actorRegionEntries,null,floor),{column:2,row:2});
 assert.deepEqual(pickActorPosition(point,actorRegionEntries,{column:2,row:2},floor),{column:1,row:1});
 assert.deepEqual(pickActorPosition(point,actorRegionEntries,{column:1,row:1},floor),floor);
 assert.deepEqual(pickActorPosition(point,actorRegionEntries,floor,floor),{column:2,row:2});
 assert.deepEqual(pickActorPosition(point,actorRegionEntries,{column:1,row:1},{column:2,row:2}),{column:2,row:2});
 assert.equal(pickActorPosition({x:100,y:100},actorRegionEntries,null,floor),null);
});

test('전투 대상은 범위 안 유닛만 순환하며 대상 발밑과 빈 바닥을 구분한다',()=>{
 const point={x:15,y:20}, back=actorRegionEntries[0].position, front=actorRegionEntries[1].position;
 const targets=new Set(['1,1']);
 assert.deepEqual(pickBattleTarget(point,actorRegionEntries,null,null,targets),back);
 assert.equal(pickBattleTarget({x:25,y:20},actorRegionEntries,back,null,targets),undefined);
 assert.equal(pickBattleTarget(point,[],back,front,targets),null);
 assert.deepEqual(pickBattleTarget(point,[],null,back,targets),back);
 targets.add('2,2');
 assert.deepEqual(pickBattleTarget(point,actorRegionEntries,front,null,targets),back);
 assert.deepEqual(pickBattleTarget(point,actorRegionEntries,back,null,targets),front);
});

test('기본 공격은 소형 적 고리 중심의 희미한 가장자리만 보정하고 가림과 순환 선택을 보존한다',async()=>{
  const bundledBattleOverlay=await build({entryPoints:['src/game/battle/overlaySelection.ts'],bundle:true,write:false,format:'esm'});
  const {preferVisibleAttackCenter}=await import('data:text/javascript;base64,'+Buffer.from(bundledBattleOverlay.outputFiles[0].text).toString('base64'));
  const targetCellPosition={column:2,row:2};
  const currentTargetUnit={id:'target',side:'enemy',sizeClass:'small',position:targetCellPosition,hp:4};
  const currentActorUnit={id:'hero',side:'ally',position:{column:1,row:2},hp:10};
  const currentBattleState={status:'ACTIVE',order:['hero'],index:0,units:[currentActorUnit,currentTargetUnit],
    tactics:{canAct:true,attacks:[{targetId:'target'}]}};
  const targetFootRing={position:targetCellPosition,x:100,y:80,width:48,height:20};
  const visibleRing={scene:{},active:true,visible:true,alpha:1};
  function preferCenter({battle=currentBattleState,actor='hero',mode='ATTACK',alpha=1,count=1,x=100,y=80,action=null,display=visibleRing}={}){
    return preferVisibleAttackCenter({state:{battle,me:{id:actor}},mode,selectedAttackId:action},targetFootRing,{x,y},alpha,count,display);
  }
  assert.ok(preferCenter());
  assert.ok(preferCenter({display:{...visibleRing,parentContainer:visibleRing}}));
  assert.equal(preferCenter({display:null}),false);
  for(const change of [{visible:false},{active:false},{alpha:0},{scene:null}]){
    const hiddenRing={...visibleRing,...change};
    assert.equal(preferCenter({display:hiddenRing}),false);
    assert.equal(preferCenter({display:{...visibleRing,parentContainer:hiddenRing}}),false);
  }
  assert.ok(preferCenter({alpha:15,x:106}));
  for(const change of [{alpha:16},{alpha:255},{alpha:0},{count:2},{x:107},{x:125},{y:83},
    {mode:'MOVE'},{mode:'SKILL'},{actor:'observer'},{battle:null}]){
    assert.equal(preferCenter(change),false);
  }
  for(const change of [{hp:0},{side:'ally'},{sizeClass:'medium'},{sizeClass:'large'},{sizeClass:'huge'}]){
    assert.equal(preferCenter({battle:{...currentBattleState,units:[currentActorUnit,{...currentTargetUnit,...change}]}}),false);
  }
  for(const change of [{tactics:undefined},{status:'FINISHED'},{tactics:{canAct:false,attacks:[]}},{tactics:{canAct:true,attacks:[]}},
    {units:[...currentBattleState.units,{...currentTargetUnit,id:'other',sizeClass:'large'}]}]){
    assert.equal(preferCenter({battle:{...currentBattleState,...change}}),false);
  }
  const swordBattleState={...currentBattleState,tactics:{...currentBattleState.tactics,skillActions:[
    {skillId:'longsword_technique',actionId:'special',targets:[{targetId:'target'}]}]}};
  assert.equal(preferCenter({battle:swordBattleState,action:'special'}),false);
});

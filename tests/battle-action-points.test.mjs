import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles}=await build({entryPoints:['src/ui/battleActionPoints.ts'],bundle:true,write:false,format:'esm',platform:'node'});
const {battleActionCosts,actionPoints,actionPointSubject,calculateTurnApRecovery,turnEndForecast}=await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
const unit=(id,side,column,ap)=>({id,side,position:{column,row:0},ap,maxAp:6});
const battle={units:[unit('me','ally',0,4),unit('friend','ally',1,0),unit('monster','enemy',2,5)],order:['me','monster'],index:0};
test('선택한 아군의 AP를 우선하며 0도 유효한 잔고다',()=>{
 const subject=actionPointSubject(battle,{column:1,row:0});
 assert.equal(subject.unit.id,'friend');
 assert.equal(subject.labelKey,'battle.selectedUnit');
 assert.deepEqual(actionPoints(subject.unit),{value:0,maximum:6});
});
test('이동 지점·적 선택은 현재 행동 아군을 명시하고 적의 AP는 노출하지 않는다',()=>{
 for(const selected of [null,{column:2,row:0},{column:3,row:0}]) {
  const subject=actionPointSubject(battle,selected);
  assert.equal(subject.unit.id,'me');
  assert.equal(subject.labelKey,'battle.activeUnit');
 }
 assert.equal(actionPointSubject({...battle,index:1},null),null);
 assert.equal(actionPointSubject({...battle,index:1},{column:1,row:0}).unit.id,'friend');
});
test('서버 갱신값을 읽으며 미지원 응답에서 잔고를 만들지 않는다',()=>{
 assert.equal(actionPoints({...battle.units[0],ap:undefined}),null);
 assert.equal(actionPoints({...battle.units[0],ap:2}).value,2);
 assert.deepEqual(actionPoints({...battle.units[0],maxAp:undefined}),{value:4,maximum:undefined});
 for(const ap of [1.5,7,NaN]) assert.throws(()=>actionPoints({...battle.units[0],ap}));
});

test('지형 비용으로 음수가 된 AP도 실제 잔고 그대로 표시한다',()=>{
 assert.deepEqual(actionPoints({...battle.units[0],ap:-1}),{value:-1,maximum:6});
 assert.deepEqual(actionPoints({...battle.units[0],ap:-3}),{value:-3,maximum:6});
});

test('새 전투는 홀수 최대 AP의 절반을 내림하고 과거 전투는 반올림한다',()=>{
 assert.equal(calculateTurnApRecovery({},5),3);
 assert.equal(calculateTurnApRecovery({apRecoveryPolicyVersion:1},5),3);
 assert.equal(calculateTurnApRecovery({apRecoveryPolicyVersion:2},5),2);
 assert.equal(calculateTurnApRecovery({apRecoveryPolicyVersion:2},4),2);
 for(const currentPolicyValue of [null,true,0,3,'2'])assert.throws(()=>calculateTurnApRecovery({apRecoveryPolicyVersion:currentPolicyValue},5));
});

test('과중량 최대 AP 0은 유효하며 턴 회복량도 0이다',()=>{
 assert.deepEqual(actionPoints({...battle.units[0],ap:0,maxAp:0}),{value:0,maximum:0});
 for(const currentRecoveryPolicy of [undefined,1,2])assert.equal(calculateTurnApRecovery({apRecoveryPolicyVersion:currentRecoveryPolicy},0),0);
 assert.throws(()=>actionPoints({...battle.units[0],ap:1,maxAp:0}));
 assert.throws(()=>actionPoints({...battle.units[0],ap:0,maxAp:-1}));
 assert.throws(()=>calculateTurnApRecovery({apRecoveryPolicyVersion:2},-1));
});

test('쓰러진 동료와 겹친 적 선택 시 행동 중인 아군의 AP를 유지한다',()=>{
 const fallenAllyUnit={...unit('fallen','ally',2,0),hp:0};
 assert.equal(actionPointSubject({...battle,units:[fallenAllyUnit,...battle.units]},fallenAllyUnit.position).unit.id,'me');
});

test('서버의 방어 비용과 잔액이 같을 때부터 방어가 가능하다', () => {
  const currentBattleTactics = {guardApCost: 2, basicAttackApCost: 5};
  assert.equal(battleActionCosts(currentBattleTactics, 1).canGuard, false);
  assert.deepEqual(battleActionCosts(currentBattleTactics, 2), {...currentBattleTactics, canGuard: true});
  assert.equal(battleActionCosts({}, 1).canGuard, true);
  assert.equal(battleActionCosts({}, 0).canGuard, false);
  for (const invalidGuardCost of [null, 0, -1, 1.2, true]) {
    assert.throws(() => battleActionCosts({guardApCost: invalidGuardCost}, 1));
  }
  assert.throws(() => actionPoints({ap: 1, maxAp: 2, nextTurnAp: 3}));
});

test('신규 전투는 AP와 방어 스킬이 모두 필요하며 기존 전투는 종전 방어를 유지한다',()=>{
  const currentGuardTactics = {skillDefense:true,guardApCost:1};
  assert.equal(battleActionCosts(currentGuardTactics,3).canGuard,false);
  assert.equal(battleActionCosts({...currentGuardTactics,guardActionId:'physical_guard'},1).canGuard,true);
  assert.equal(battleActionCosts({...currentGuardTactics,guardActionId:'longsword_guard'},0).canGuard,false);
  assert.equal(battleActionCosts({},1).canGuard,true);
});

test('턴 종료 예측은 이월 정책과 회복 상한을 반영하고 예측이 없으면 숨긴다',()=>{
 const actor={ap:5,maxAp:16,nextTurnAp:13};
 assert.equal(turnEndForecast(actor,0,true),'13');
 assert.equal(turnEndForecast(actor,1,true),'12');
 assert.equal(turnEndForecast(actor,1,false),'13');
 assert.equal(turnEndForecast({...actor,nextTurnAp:16},1,true),'15–16');
 assert.equal(turnEndForecast({ap:5,maxAp:16},1,true),undefined);
});

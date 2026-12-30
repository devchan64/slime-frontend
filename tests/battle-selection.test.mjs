import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles} = await build({entryPoints:['src/ui/battleSelection.ts'], bundle:true, write:false, format:'esm', platform:'node'});
const {resolveConfirmedAction, findLivingBattleUnitAt, defaultBattleMode, singleAttackTarget, availableSkillAction} = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
test('지도 표시 경로는 서버의 최대 걸음까지만 그리며 요청 원본을 유지한다', async () => {
  const bundledMovementModule = await build({entryPoints:['src/client/battleMovement.ts'],bundle:true,write:false,format:'esm'});
  const {reachableBattlePath} = await import('data:text/javascript;base64,'+Buffer.from(bundledMovementModule.outputFiles[0].text).toString('base64'));
  const requestedBattlePath = [{column:1,row:0},{column:2,row:0}];
  assert.equal(reachableBattlePath({path:requestedBattlePath}),requestedBattlePath);
  assert.deepEqual(reachableBattlePath({path:requestedBattlePath,maxReachableSteps:1}),[requestedBattlePath[0]]);
  assert.equal(requestedBattlePath.length,2);
});

const makeBattle = () => ({status:'ACTIVE', order:['hero'], index:0, moved:false, acted:false,
 tactics:{canAct:true, moves:[{position:{column:1,row:1}}], attacks:[{targetId:'slime',damage:3}]},
 units:[{id:'slime',hp:10,position:{column:2,row:1}}]});
test('이동을 기본 선택하고 이동 완료 후 공격 대상이 있으면 공격으로 전환한다', () => {
 const b=makeBattle();
 assert.equal(defaultBattleMode(b,'hero',30),'MOVE');
 b.moved=true;
 assert.equal(defaultBattleMode(b,'hero',30),'ATTACK');
 assert.deepEqual(singleAttackTarget(b),{column:2,row:1});
 b.tactics.attacks=[];
 assert.equal(defaultBattleMode(b,'hero',30),null);
});
test('공격 후에는 남은 이동만 선택하고 권한 없는 턴에는 선택하지 않는다', () => {
 const b=makeBattle(); b.acted=true;
 assert.equal(defaultBattleMode(b,'hero',30),'MOVE');
 assert.equal(singleAttackTarget(b),null);
 b.moved=true;
 assert.equal(defaultBattleMode(b,'hero',30),null);
 assert.equal(defaultBattleMode(makeBattle(),'other'),null);
 assert.equal(defaultBattleMode(makeBattle(),'hero',0),'MOVE');
 const preparing=makeBattle(); preparing.status='PREPARING';
 assert.equal(defaultBattleMode(preparing,'hero',30),null);
 const blocked=makeBattle(); blocked.tactics.canAct=false;
 assert.equal(defaultBattleMode(blocked,'hero',30),null);
});
test('복수 후보나 사망 대상은 자동 선택하지 않는다', () => {
 const b=makeBattle(); b.tactics.attacks.push({targetId:'beast',damage:3});
 assert.equal(singleAttackTarget(b),null);
 b.tactics.attacks.pop(); b.units[0].hp=0;
 assert.equal(singleAttackTarget(b),null);
});

test('AP 전투는 사용 이력보다 서버 잔고 미리보기를 따르고 이동 후 공격을 우선한다',()=>{
 const b={rulesVersion:'1.4.0',status:'ACTIVE',tactics:{canAct:true,moves:[{}],attacks:[{targetId:'e'}]},order:['a'],index:0,moved:true,acted:true,units:[{id:'e',hp:1,position:{column:2,row:2}}]};
 assert.equal(defaultBattleMode(b,'a',30),'ATTACK');
 assert.deepEqual(singleAttackTarget(b),{column:2,row:2});
 assert.equal(defaultBattleMode({...b,tactics:{...b.tactics,attacks:[]}},'a',30),'MOVE');
 assert.equal(defaultBattleMode({...b,tactics:{canAct:true,moves:[],attacks:[]}},'a',30),null);
});


test('신체활동 스킬은 서버가 허용한 자기 턴의 공격 선택에만 연결한다',()=>{
 const b={...makeBattle(),rulesVersion:'1.4.0'};
 assert.equal(availableSkillAction(b,'hero','physical_activity',1),'ATTACK');
 assert.deepEqual(singleAttackTarget(b),{column:2,row:1});
 for(const skill of [null,'literacy','monster_lore','unknown'])assert.equal(availableSkillAction(b,'hero',skill,3),null);
 for(const level of [0,-1,1.5,NaN])assert.equal(availableSkillAction(b,'hero','physical_activity',level),null);
 assert.equal(availableSkillAction(b,'other','physical_activity',1),null);
 assert.equal(availableSkillAction({...b,status:'PREPARING'},'hero','physical_activity',1),null);
 assert.equal(availableSkillAction({...b,tactics:{...b.tactics,canAct:false}},'hero','physical_activity',1),null);
 // AP 부족/사거리 밖은 서버가 공격 후보를 주지 않으므로 스킬 창도 동일하게 잠긴다.
 assert.equal(availableSkillAction({...b,tactics:{...b.tactics,attacks:[]}},'hero','physical_activity',1),null);
 assert.equal(availableSkillAction({...b,acted:true},'hero','physical_activity',1),'ATTACK');
 assert.equal(availableSkillAction({...b,rulesVersion:'1.3.0',acted:true},'hero','physical_activity',1),null);
});

test('정수 HP가 0인 소수 생존 대상을 서버 전술에 따라 선택한다',()=>{
 const currentBattleRecord=makeBattle();
 currentBattleRecord.units[0].hp=0;
 currentBattleRecord.units[0].healthDepleted=false;
 assert.deepEqual(singleAttackTarget(currentBattleRecord),{column:2,row:1});
 currentBattleRecord.units[0].healthDepleted=true;
 assert.equal(singleAttackTarget(currentBattleRecord),null);
});

test('전투불능 아군의 이전 칸은 비어 있고 진입한 적만 선택된다', () => {
 const currentBattleState = makeBattle();
 const [livingEnemyUnit] = currentBattleState.units;
 const fallenAllyUnit = {id:'friend',side:'ally',hp:0,position:{...livingEnemyUnit.position}};
 currentBattleState.units.unshift(fallenAllyUnit);
 assert.equal(findLivingBattleUnitAt(currentBattleState, singleAttackTarget(currentBattleState)), livingEnemyUnit);
 currentBattleState.units.pop();
 assert.equal(findLivingBattleUnitAt(currentBattleState, fallenAllyUnit.position), undefined);
 fallenAllyUnit.healthDepleted = false;
 assert.equal(findLivingBattleUnitAt(currentBattleState, fallenAllyUnit.position), fallenAllyUnit);
});

test('일반 공격이 닿지 않아도 롱소드 검술의 유효 대상이 있으면 공격 모드로 진입한다',()=>{
 const currentBattleState=makeBattle();
 currentBattleState.rulesVersion='1.4.0';
 currentBattleState.tactics.moves=[];
 currentBattleState.tactics.attacks=[];
 currentBattleState.tactics.skillActions=[
  {actionId:'healing_mend',skillId:'healing_magic',targets:[{targetId:'hero',healing:3}]},
  {actionId:'longsword_cut',skillId:'longsword_technique',targets:[{targetId:'slime',damage:16}],apCost:3}
 ];
 assert.equal(defaultBattleMode(currentBattleState,'hero'),'ATTACK');
 assert.deepEqual(singleAttackTarget(currentBattleState),{column:2,row:1});
 currentBattleState.tactics.skillActions[1].targets=[];
 assert.equal(defaultBattleMode(currentBattleState,'hero'),null);
 assert.equal(singleAttackTarget(currentBattleState),null);
});

test('이전 서버의 롱소드 검술도 공격 메뉴에서 선택한다',()=>{
 const currentBattleState=makeBattle();
 currentBattleState.tactics.moves=[];
 currentBattleState.tactics.attacks=[];
 currentBattleState.tactics.skillActions=[{actionId:'two_hand_cut',skillId:'two_handed_swordsmanship',
   targets:[{targetId:'slime',damage:16}],apCost:3}];
 assert.equal(defaultBattleMode(currentBattleState,'hero'),'ATTACK');
 assert.deepEqual(singleAttackTarget(currentBattleState,'two_hand_cut'),{column:2,row:1});
});

test('기본 공격 AP만 부족할 때는 검술 대상에 진입하고 무기 파손 시에는 선택하지 않는다', () => {
  const currentBattleState = makeBattle();
  currentBattleState.rulesVersion = '1.4.0';
  currentBattleState.moved = true;
  currentBattleState.tactics.attacks = [];
  currentBattleState.tactics.attackBlocker = 'INSUFFICIENT_AP';
  currentBattleState.tactics.skillActions = [{actionId:'cut', skillId:'longsword_technique',
    apCost:2, targets:[{targetId:'slime',actualTargetId:'guard'}]}];
  assert.equal(defaultBattleMode(currentBattleState,'hero'), 'ATTACK');
  assert.deepEqual(singleAttackTarget(currentBattleState), {column:2,row:1});
  currentBattleState.tactics.attackBlocker = 'WEAPON_BROKEN';
  assert.equal(defaultBattleMode(currentBattleState,'hero'), 'MOVE');
  assert.equal(singleAttackTarget(currentBattleState), null);
});

test('확인 시 유효한 대상과 행동만 명령으로 바꾸고 이동에는 과거 대상이 남지 않는다', () => {
  const selectedAttackInput = {mode: 'ATTACK', canAct: true, targetId: 'enemy', actionId: 'slash'};
  assert.deepEqual(resolveConfirmedAction(selectedAttackInput), {type: 'SKILL', targetId: 'enemy', actionId: 'slash'});
  assert.deepEqual(resolveConfirmedAction({...selectedAttackInput, actionId: null}), {type: 'ATTACK', targetId: 'enemy'});
  assert.equal(resolveConfirmedAction({...selectedAttackInput, targetId: undefined}), null);
  assert.equal(resolveConfirmedAction({...selectedAttackInput, canAct: false}), null);
  assert.equal(resolveConfirmedAction({...selectedAttackInput, mode: 'MOVE', hasMove: false}), null);
  assert.deepEqual(resolveConfirmedAction({...selectedAttackInput, mode: 'MOVE', hasMove: true}), {type: 'MOVE'});
  assert.deepEqual(resolveConfirmedAction({...selectedAttackInput, mode: 'END_TURN'}), {type: 'END_TURN'});
});

test('이동 미리보기는 사라진 공격 대상만 건너뛰고 도달 가능한 경로와 요청 좌표를 구분한다', async () => {
  const overlayModuleBuild = await build({entryPoints: ['src/game/battle/overlaySelection.ts'], bundle: true, write: false, format: 'esm'});
  const {resolveBattleOverlay} = await import('data:text/javascript;base64,' +
    Buffer.from(overlayModuleBuild.outputFiles[0].contents).toString('base64'));
  const selectedMoveOption = {
    position: {column: 3, row: 2}, path: [{column: 2, row: 2}, {column: 3, row: 2}], maxReachableSteps: 1,
    attacks: [{targetId: 'gone'}, {targetId: 'enemy'}], conditionalAttacks: [{targetId: 'gone'}],
  };
  const currentOverlaySelection = resolveBattleOverlay({
    mode: 'MOVE', selectedPosition: selectedMoveOption.position, selectedAttackId: null,
    state: {me: {id: 'player'}, battle: {
      tactics: {canAct: true, moves: [selectedMoveOption, {position: {column: 2, row: 2}}]},
      units: [{id: 'player', position: {column: 1, row: 2}}, {id: 'enemy', position: {column: 4, row: 2}}],
    }},
  });
  assert.deepEqual([...currentOverlaySelection.arrivalTargets], ['4,2']);
  assert.equal(currentOverlaySelection.conditionalTargetCells.size, 0);
  assert.deepEqual(currentOverlaySelection.reachableBattleCells, new Set(['1,2', '2,2']));
  assert.deepEqual(currentOverlaySelection.selectedBattlePath, [{column: 2, row: 2}]);
  assert.deepEqual(currentOverlaySelection.selectedMove.position, {column: 3, row: 2});
});

test('보존 타격은 서버의 대상과 동작 ID를 기본 공격 명령으로 보낸다', () => {
  const battle = makeBattle();
  const actionId = 'preserve_strike';
  battle.tactics.preserveStrike = {actionId, apCost:4, targets:[{targetId:'slime', damage:2}]};
  battle.tactics.attacks = [];
  assert.deepEqual(singleAttackTarget(battle, actionId), {column:2,row:1});
  assert.deepEqual(resolveConfirmedAction({mode:'ATTACK',canAct:true,targetId:'slime',actionId}),
    {type:'ATTACK',targetId:'slime',actionId});
  battle.tactics.preserveStrike.targets = [];
  assert.equal(singleAttackTarget(battle, actionId), null);
});

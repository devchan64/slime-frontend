import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles} = await build({entryPoints:['src/client/battleAttacks.ts'], bundle:true, write:false, format:'esm', platform:'node'});
const {skillBlockerMessage,shouldCheckLongsword,attackHint,battleAttackOptions,resolveBattleAttack} = await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));

test('공격 불가 사유와 기존 서버 사거리 안내를 구분한다',()=>{
  const battle={rulesVersion:'1.4.0', tactics:{canAct:true}};
  assert.equal(attackHint(battle,false),'battle.noTarget');
  for(const [reason,key] of Object.entries({
    INSUFFICIENT_AP:'attackLowAp',NO_TARGET:'noTarget',SLOT_MISSING:'attackSlotMissing',
    WEAPON_MISMATCH:'attackMismatch',WEAPON_BROKEN:'attackBroken',DATA_MISMATCH:'attackDataMismatch',
    SKILL_UNLEARNED:'attackUnlearned',NOT_YOUR_TURN:'attackWait',UNKNOWN:'attackDataMismatch'})){
    battle.tactics.attackBlocker=reason;
    assert.equal(attackHint(battle,false),'battle.'+key);
  }
});

test('슬롯 변경과 턴 전환 직후 서버 후보를 다시 판정한다',()=>{
  const battle={rulesVersion:'1.4.0', units:[{id:'owner',basicAttackAvailable:false}], index:0,order:['owner'],
    tactics:{canAct:true,attacks:[],attackBlocker:null,skillActions:[
      {actionId:'longsword_cut',skillId:'longsword_technique',apCost:3,targets:[{targetId:'enemy'}]}]}};
  const hint=()=>attackHint(battle,resolveBattleAttack(battle,null).targets.length>0);
  assert.equal(hint(),null);
  battle.tactics.canAct=false;
  assert.equal(hint(),'battle.attackWait');
  battle.tactics.canAct=true;
  battle.tactics.skillActions=[];
  assert.equal(hint(),'battle.attackDataMismatch');
  battle.tactics.attackBlocker='SLOT_MISSING';
  assert.equal(hint(),'battle.attackSlotMissing');
});

test('일반 공격 비용이 부족해도 서버가 허용한 검술만 선택할 수 있다', () => {
  const currentBattleState = {rulesVersion:'1.4.0', units:[{id:'owner'}], index:0, order:['owner'],
    tactics:{canAct:true, basicAttackApCost:4, attacks:[], attackBlocker:'INSUFFICIENT_AP', skillActions:[
      {actionId:'cut', skillId:'longsword_technique', apCost:2, targets:[{targetId:'enemy', actualTargetId:'guard'}]}]}};
  assert.equal(battleAttackOptions(currentBattleState)[0].apCost, 4);
  const selectedAttackOption = resolveBattleAttack(currentBattleState, null);
  assert.equal(selectedAttackOption.actionId, 'cut');
  assert.deepEqual(selectedAttackOption.targets, [{targetId:'enemy', actualTargetId:'guard', apCost:2}]);
  assert.equal(attackHint(currentBattleState, true), null);
  currentBattleState.tactics.attackBlocker = 'WEAPON_BROKEN';
  assert.equal(attackHint(currentBattleState, true), 'battle.attackBroken');
  currentBattleState.tactics.attackBlocker = 'INSUFFICIENT_AP';
  currentBattleState.tactics.skillActions = [];
  assert.equal(attackHint(currentBattleState, false), 'battle.attackLowAp');
  delete currentBattleState.tactics.basicAttackApCost;
  currentBattleState.tactics.attacks = [{targetId:'enemy', apCost:5}];
  assert.equal(battleAttackOptions(currentBattleState)[0].apCost, 5);
});

test('스킬 대기와 AP·장비·대상 부족 안내를 구별하고 구 응답을 지원한다',()=>{
  assert.equal(skillBlockerMessage('recovery'),'battle.skillResting');
  assert.equal(skillBlockerMessage('ap'),'battle.skillLowAp');
  assert.equal(skillBlockerMessage('requirements'),'battle.skillRequirements');
  assert.equal(skillBlockerMessage('target'),'battle.skillNoTarget');
  assert.equal(skillBlockerMessage(),'battle.skillUnavailable');
  assert.equal(skillBlockerMessage('unknown'),'battle.skillUnavailable');
});

test('SC0059 베기 조건 실패와 파손 장비가 모두 확인된 경우에만 파손 이유를 표시한다',()=>{
  const cut={skillId:'longsword_technique',actionId:'longsword_cut',unavailableReason:'requirements',targets:[]};
  const battle={order:['me'],index:0,units:[{id:'me',basicAttackAvailable:false,ap:12}],
    tactics:{canAct:true,attacks:[],skillActions:[cut]}};
  assert.equal(shouldCheckLongsword(battle,'me'),true);
  assert.equal(shouldCheckLongsword(battle,'ally'),false);
  assert.equal(attackHint(battle,false,false),'battle.noTarget');
  assert.equal(attackHint(battle,false,true),'battle.longswordBroken');
  assert.equal(attackHint(battle,true,true),null);
  cut.unavailableReason='target';
  assert.equal(shouldCheckLongsword(battle,'me'),false);
  battle.tactics.attackBlocker='WEAPON_BROKEN';
  assert.equal(attackHint(battle,false,false),'battle.attackBroken');
  assert.equal(attackHint(battle,false,true),'battle.longswordBroken');
  battle.tactics.attackBlocker='INSUFFICIENT_AP';
  assert.equal(shouldCheckLongsword(battle,'me'),false);
  assert.equal(attackHint(battle,false,true),'battle.attackLowAp');
});

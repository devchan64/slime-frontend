import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const stateTransitionBuild = await build({
  entryPoints: ['src/ui/playerStateTransition.ts'], bundle: true, write: false, format: 'esm',
});
const {resolvePlayerStateTransition, resolvePlayerScreen, resolveBattlePreparation, storyTransferGeneration} = await import('data:text/javascript;base64,' +
  Buffer.from(stateTransitionBuild.outputFiles[0].contents).toString('base64'));
const activeBattleState = {
  generation: 1, me: {id: 'player', mode: 'IN_BATTLE', battleId: 'one'}, battle: {id: 'one'},
};
const battleResultState = {
  generation: 1, me: {id: 'player', mode: 'FIELD', lastResult: {battleId: 'one'}, lastFieldInterruption: {battleId: 'one'}},
};

test('본인 전투만 복구하고 새 중단과 전투 결과는 한 번만 처리한다', () => {
  assert.ok(resolvePlayerStateTransition(null, activeBattleState).shouldRestoreBattle);
  assert.equal(resolvePlayerStateTransition(null, {...activeBattleState, battle: {id: 'two'}}).shouldRestoreBattle, false);
  const firstResultTransition = resolvePlayerStateTransition(activeBattleState, battleResultState);
  assert.ok(firstResultTransition.shouldStopWalking);
  assert.equal(firstResultTransition.pendingBattleReport.finalSceneSnapshot.battle.id, 'one');
  const sameResultTransition = resolvePlayerStateTransition(battleResultState, battleResultState);
  assert.equal(sameResultTransition.pendingBattleReport, null);
  assert.equal(sameResultTransition.shouldStopWalking, false);
});

test('세대 교체 시 결과만 열고 플레이어 교체 시 이전 결과도 버린다', () => {
  assert.equal(resolvePlayerStateTransition(activeBattleState, {...battleResultState, generation: 2})
    .pendingBattleReport.finalSceneSnapshot, null);
  const changedPlayerTransition = resolvePlayerStateTransition(activeBattleState,
    {...battleResultState, me: {...battleResultState.me, id: 'other'}});
  assert.ok(changedPlayerTransition.hasChangedPlayer);
  assert.equal(changedPlayerTransition.pendingBattleReport, null);
});

test('재로그인 안내와 결과 화면에서는 월드 장면을 유지하지 않는다', () => {
  const currentWorldView = {state: activeBattleState, playerRoute: '#/menu', worldGeneration: 1};
  assert.ok(resolvePlayerScreen(currentWorldView).inWorld);
  assert.equal(resolvePlayerScreen({...currentWorldView, requiresSessionLogin: true}).inWorld, false);
  assert.equal(resolvePlayerScreen({...currentWorldView, battleReportIsReady: true}).inWorld, false);
  assert.equal(resolvePlayerScreen({...currentWorldView, worldGeneration: 2}).inWorld, false);
  const fieldMenuView = resolvePlayerScreen({...currentWorldView, state: battleResultState, playerRoute: '#/menu/costumes'});
  assert.equal(fieldMenuView.menuPage, true);
  assert.equal(fieldMenuView.inWorld, false);
});

test('월드·채팅·장면이 모두 준비된 현재 참여자만 준비 명령을 보낸다', () => {
  const currentBattleView = {
    state: {...activeBattleState, location: {id: 'room', roomReady: true},
      battle: {id: 'one', status: 'PREPARING', turnId: 3}},
    inWorld: true, connected: true, minimumElapsed: true, renderedLocation: 'room',
  };
  assert.deepEqual(resolveBattlePreparation(currentBattleView), {type: 'READY', battleId: 'one', turnId: 3});
  for (const missingPreparation of [
    {inWorld: false}, {connected: false}, {minimumElapsed: false}, {renderFailed: true},
    {chatPending: true}, {renderedLocation: 'previous'},
    {state: {...currentBattleView.state, battle: {...currentBattleView.state.battle, ready: ['player']}}},
  ]) assert.equal(resolveBattlePreparation({...currentBattleView, ...missingPreparation}), null);
});

test('전투 복구 상태가 로그인 도중 먼저 도착하면 안내 종료 후 필드를 연다', () => {
  const screen = {
    state: activeBattleState, playerRoute: '#/world', worldGeneration: activeBattleState.generation,
    hasBattleReport: false, battleReportIsReady: false, requiresSessionLogin: false,
  };
  assert.equal(resolvePlayerScreen({...screen, loginPending: true}).inWorld, false);
  assert.equal(resolvePlayerScreen({...screen, loginPending: false}).inWorld, true);
});

test('호송 후 새 장소에서만 같은 캐릭터의 스토리 재개를 예약한다', () => {
  const origin = {...battleResultState, location: {id: 'origin'}};
  const arrival = {...origin, generation: 2, location: {id: 'town'},
    me: {...origin.me, storyPrologue: {sceneId: 'escort'}}};
  assert.equal(storyTransferGeneration(origin, arrival), 2);
  assert.equal(storyTransferGeneration(arrival, arrival), null);
  assert.equal(storyTransferGeneration(origin, {...arrival, battle: activeBattleState.battle}), null);
  assert.equal(storyTransferGeneration(origin, {...arrival, me: origin.me}), null);
  assert.equal(storyTransferGeneration(origin, {...arrival, me: {...arrival.me, id: 'other'}}), null);
});

test('오픈월드 도시의 고립 좌표만 필드 조작 전에 재입장 화면으로 보낸다',()=>{
  const position={column:2,row:2};
  const blocked=[position,{column:1,row:2},{column:3,row:2},{column:2,row:1},{column:2,row:3}];
  const map={id:'town',safeTown:true,columns:5,rows:5,blocked,blockedEdges:[]};
  const me={id:'hero',mode:'FIELD',openWorldOnly:true,position,fp:0};
  const state={generation:1,me,map};
  const screen=(change={},extra={})=>resolvePlayerScreen({state:{...state,...change},worldGeneration:1,playerRoute:'#/world',...extra});
  assert.equal(screen().townRecoveryRequired,true);
  assert.equal(screen().inWorld,false);
  for(const change of [
    {map:{...map,blocked:blocked.slice(1)}},{map:{...map,blocked:blocked.slice(0,-1)}},
    {map:{...map,safeTown:false}},{battle:{id:'active'}},{reservation:{id:'reserved'}},{spectating:{}},
    ...[{openWorldOnly:false},{regionReviewActive:true},{requiresStartSpawn:true},{battleId:'active'},{mode:'IN_BATTLE'}].map(values=>({me:{...me,...values}})),
  ])assert.equal(screen(change).townRecoveryRequired,false);
  assert.equal(screen({},{hasBattleReport:true}).townRecoveryRequired,false);
  assert.equal(screen({},{worldGeneration:null}).townRecoveryRequired,false);
  assert.deepEqual(me.position,position);
  assert.equal(me.fp,0);
});

test('야외 사방 고립은 전투 결과를 닫은 뒤에만 재입장을 안내한다',()=>{
  const state={...battleResultState,me:{...battleResultState.me,playMode:'WORLD_STORY',openWorldOnly:true,position:{column:1,row:1}},
    map:{safeTown:false,columns:3,rows:3,connections:[],blocked:[{column:1,row:0},{column:0,row:1},{column:2,row:1},{column:1,row:2}]}};
  const view=(hasBattleReport,battleReportIsReady)=>resolvePlayerScreen({
    state,worldGeneration:1,playerRoute:'#/world',hasBattleReport,battleReportIsReady});
  assert.equal(view(true,false).townRecoveryRequired,false);
  assert.equal(view(true,true).townRecoveryRequired,false);
  assert.equal(view(false,false).townRecoveryRequired,true);
});

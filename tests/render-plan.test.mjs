import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles}=await build({stdin:{contents:"export * from './src/game/terrain/renderPlan'; export {heightAt} from './src/game/terrain/elevation';",resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'esm'});
const {terrainRenderSignature,overlayCells,prepareTerrain,heightAt}=await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
const field=()=>({map:{id:'meadow',name:'초원',columns:1000,rows:1000,startPoint:{column:2,row:2},safeRadius:3,blocked:[],connections:[{column:999,row:500,targetName:'숲'}]},battle:null});
test('큰 필드도 안전구간과 선택 셀만 동적 표시한다',()=>{
 const state=field();const cells=overlayCells(state,true,{column:999,row:999},[]);
 assert.equal(cells.length,24);
 assert.ok(cells.some(p=>p.column===999&&p.row===999));
 assert.ok(cells.every(p=>p.column>=0&&p.row>=0));
 const smaller=field();smaller.map.columns=32;smaller.map.rows=32;
 assert.equal(overlayCells(smaller,true,null,[]).length,23);
});
test('전투의 서버 이동·도착 사거리·선택만 중복 없이 표시한다',()=>{
 const state=field();state.battle={field:{columns:1000,rows:1000,cells:[]},blocked:[]};
 assert.deepEqual(overlayCells(state,true,{column:1,row:2},[new Set(['1,2','3,4']),new Set(['3,4','999,999','1000,0'])]),
  [{column:1,row:2},{column:3,row:4},{column:999,row:999}]);
 state.battle.field={columns:5,rows:5};
 assert.equal(overlayCells(state,false,null,[]).length,25);
});
test('번역·이벤트 갱신은 지형 캐시를 유지하고 지형·회전 변경만 무효화한다',()=>{
 const state=field();const key=terrainRenderSignature(state,0);
 state.map.name='Dew Meadow';state.map.connections[0].targetName='Forest';state.me={fp:50};
 assert.equal(terrainRenderSignature(state,0),key);
 assert.notEqual(terrainRenderSignature(state,1),key);
 state.map.blocked.push({column:3,row:4});
 assert.notEqual(terrainRenderSignature(state,0),key);
});

test('새 상태 객체의 턴·잔고·번역만 바뀌면 회전 고도 행렬을 재사용한다',()=>{
 const state=field();state.map.columns=8;state.map.rows=5;
 state.map.elevations=Array.from({length:5},()=>Array(8).fill(0));
 const first=prepareTerrain(state,1,null);
 const updated=structuredClone(state);updated.me={fp:25};updated.map.name='Translated';
 assert.equal(prepareTerrain(updated,1,first),first);
 assert.equal(prepareTerrain(updated,1,first).source,first.source);
 const rotated=prepareTerrain(updated,2,first);
 assert.equal(rotated.source,first.source);assert.equal(rotated.heights,first.heights);
 assert.notEqual(rotated,first);assert.equal(rotated.surface.columns,8);assert.equal(rotated.surface.rows,5);
 assert.equal(first.surface.columns,5);assert.equal(first.surface.rows,8);
 updated.map.elevations[0][0]=2;
 const raised=prepareTerrain(updated,1,first);
 assert.notEqual(raised,first);assert.equal(heightAt({column:4,row:0},raised.surface),2);
 assert.equal(heightAt({column:4,row:0},first.surface),0);
});
test('지형 연결·전장 전환은 이전 계획을 무효화한다',()=>{
 const state=field();let previous=prepareTerrain(state,0,null);
 for(const change of [
  ()=>state.map.ramps=[{id:'r',start:{column:0,row:0},end:{column:1,row:0}}],
  ()=>state.map.blocked=[{column:2,row:2}],
  ()=>state.battle={field:{columns:5,rows:7,cells:[],ramps:[]},blocked:[]},
 ]){
  change();const next=prepareTerrain(state,0,previous);assert.notEqual(next,previous);previous=next;
 }
 assert.equal(previous.surface.columns,5);assert.equal(previous.surface.rows,7);
});


test('전장은 공용 리소스를 자신의 배치로 사용하고 야외 배치 변경과 분리한다',()=>{
 const currentBattleState=field();
 currentBattleState.battle={field:{id:'battle',columns:5,rows:5,cells:[],objects:[{id:'tree',kind:'billboard',textureKey:'shared-tree',position:{column:1,row:1}}],groundOverrides:[]},blocked:[]};
 const currentBattleSignature=terrainRenderSignature(currentBattleState,0);
 currentBattleState.map.objects=[{textureKey:'shared-tree',position:{column:4,row:4}}];
 currentBattleState.map.terrainRows=['gg'];currentBattleState.map.terrainCodes={g:'grass'};
 assert.equal(terrainRenderSignature(currentBattleState,0),currentBattleSignature);
 currentBattleState.battle.field.objects[0].position.column=2;
 assert.notEqual(terrainRenderSignature(currentBattleState,0),currentBattleSignature);
 const currentMovedSignature=terrainRenderSignature(currentBattleState,0);
 currentBattleState.battle.field.groundOverrides.push({position:{column:2,row:1},textureKey:'shared-floor'});
 assert.notEqual(terrainRenderSignature(currentBattleState,0),currentMovedSignature);
});


test('HTTP와 실시간 메시지의 중첩 키 순서만 달라도 고정 지형 계획을 재사용한다',()=>{
 const currentInitialState=field();
 currentInitialState.map.objects=[{id:'tree',position:{column:2,row:3},shadow:{x:1,y:2}}];
 const currentInitialPlan=prepareTerrain(currentInitialState,0,null);
 const reorderNestedKeys=currentContentValue=>Array.isArray(currentContentValue)?currentContentValue.map(reorderNestedKeys)
  :currentContentValue&&typeof currentContentValue==='object'?Object.fromEntries(Object.entries(currentContentValue).reverse().map(([currentPropertyKey,currentPropertyValue])=>[currentPropertyKey,reorderNestedKeys(currentPropertyValue)])):currentContentValue;
 const currentReorderedState=reorderNestedKeys(currentInitialState);
 for(let currentUpdateIndex=0;currentUpdateIndex<16;currentUpdateIndex++)assert.equal(prepareTerrain(currentUpdateIndex%2?currentInitialState:currentReorderedState,0,currentInitialPlan),currentInitialPlan);
 currentReorderedState.map.objects[0].position.row++;
 assert.notEqual(prepareTerrain(currentReorderedState,0,currentInitialPlan),currentInitialPlan,'실제 지형 내용 변경은 무효화한다');
});

test('회전과 맵 변경 후에도 같은 지면 보정과 절벽 그림자 설정을 유지한다',async()=>{
 const {readRoadSurfaceVertexHeight}=await import('@slime/engine/surface');
 const state=field();
 Object.assign(state.map,{id:'saltford',columns:2,rows:1,terrainRows:['pp'],terrainCodes:{p:'paving'},elevations:[[1,0]]});
 const plan=prepareTerrain(state,1,null);
 state.map.id='iseulon';
 const next=prepareTerrain(state,1,plan);
 assert.equal(next.source.terrainRelief,plan.source.terrainRelief);
 for (const {surface} of [plan,next]) {
  assert.equal(surface.terrainRelief.cliffShadow,.32);
  // 회전 후 위아래로 맞닿은 두 칸은 평균 높이 0.5를 기준으로 원래 단차의 37.5%를 남긴다.
  assert.equal(surface.terrainRelief.stepRiseRatio,.375);
  assert.equal(readRoadSurfaceVertexHeight({column:0,row:0},.5,.5,surface),.6875);
  assert.equal(readRoadSurfaceVertexHeight({column:0,row:1},.5,-.5,surface),.3125);
 }
});

test('통행 경계만 갱신해도 도로 연결을 다시 그린다', () => {
  const currentFieldState = field();
  currentFieldState.map.blockedEdges = [];
  const previousTerrainSignature = terrainRenderSignature(currentFieldState, 0);
  currentFieldState.map.blockedEdges.push({start: {column: 0, row: 0}, end: {column: 1, row: 0}});
  assert.notEqual(terrainRenderSignature(currentFieldState, 0), previousTerrainSignature);
});

test('새 전장도 야외와 같은 경사·그림자 정책과 좌표별 재질을 사용한다',()=>{
 const state=field();
 const outdoor=prepareTerrain(state,0,null);
 state.battle={field:{id:'new-battle',columns:2,rows:1,elevations:[[1,0]],cells:[
  {column:1,row:0,terrain:'water'},{column:0,row:0,terrain:'grass'}
 ]},blocked:[]};
 const battle=prepareTerrain(state,1,outdoor);
 assert.equal(battle.surface.terrainRelief,outdoor.surface.terrainRelief);
 assert.deepEqual([...battle.source.terrainRows[0]].map(code=>battle.source.terrainCodes[code]),['grass','water']);
});

test('동결된 지형 계획도 다른 키 순서로 받은 동일 필드를 그대로 재사용한다', () => {
  const state = field();
  state.map.terrainCodes = {g:'grass', p:'paving'};
  const plan = Object.freeze(prepareTerrain(state, 0, null));
  state.map.terrainCodes = {p:'paving', g:'grass'};
  assert.equal(prepareTerrain(state, 0, plan), plan);
});

test('세 가지 응답 순서가 교차해도 회전과 전장 복귀 시 실제 고도 변경을 반영한다', () => {
  const state = field();
  Object.assign(state.map, {
    columns: 2, rows: 1, elevations: [[1, 0]], terrainRows: ['gp'],
    startPoint: {column:0, row:0}, connections: [], terrainCodes: {g:'grass', p:'paving', s:'stone'},
  });
  const initial = prepareTerrain(state, 0, null);
  const eventCodes = {p:'paving', s:'stone', g:'grass'};
  const thirdCodes = {s:'stone', g:'grass', p:'paving'};
  for (const codes of [eventCodes, thirdCodes, eventCodes]) {
    state.map.terrainCodes = codes;
    assert.equal(prepareTerrain(state, 0, initial), initial);
  }
  const rotated = prepareTerrain(state, 1, initial);
  assert.notEqual(rotated, initial);
  assert.equal(rotated.source, initial.source);
  state.map.terrainCodes = thirdCodes;
  assert.equal(prepareTerrain(state, 1, rotated), rotated);
  state.map.elevations[0][0] = 2;
  const raised = prepareTerrain(state, 1, rotated);
  const origin = {column:0, row:0};
  assert.notEqual(raised, rotated);
  assert.equal(heightAt(origin, rotated.surface), 1);
  assert.equal(heightAt(origin, raised.surface), 2);

  const battle = {field:{columns:2, rows:1, elevations:[[0, 0]], cells:[]}, blocked:[]};
  const arena = prepareTerrain({...state, battle}, 1, raised);
  assert.equal(heightAt(origin, arena.surface), 0);
  const returned = prepareTerrain(state, 1, arena);
  assert.notEqual(returned, arena);
  assert.equal(heightAt(origin, returned.surface), 2);
  assert.equal(prepareTerrain(state, 1, returned), returned);
});

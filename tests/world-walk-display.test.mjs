import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const {outputFiles}=await build({stdin:{resolveDir:process.cwd(),contents:`
  export * from './src/ui/worldWalkDisplay';
  export {selectedFieldRoute} from './src/ui/fieldNavigation';
`},bundle:true,write:false,format:'esm',platform:'node'});
const {createWorldWalkDisplay,remainingWorldWalk,selectedFieldRoute}=
  await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);

const cell=(column,row)=>({column,row});
const gate={...cell(0,1),id:'west',target:'next'};
const start=cell(2,1);
const detour=[cell(3,1),cell(3,2),cell(2,2),cell(1,2),cell(0,2),cell(0,1)];
const direct=[cell(1,1),cell(0,1)];
function snapshot(position=start){
  return {generation:1,epoch:2,channel:{id:3},monsters:[],
    map:{id:'sample',contentGeneration:4,columns:4,rows:3,connections:[{...gate}],blocked:[]},
    me:{mode:'FIELD',id:'player',position,worldDestination:{mapId:'town',revision:5}}};
}

test('같은 출구로 향해도 일반 미리보기와 반대 방향인 확정 우회로를 유지한다',()=>{
  const state=snapshot();
  assert.deepEqual(selectedFieldRoute(state,gate),direct);
  for(const route of [detour,direct]){
    const sent=structuredClone(route);
    const display=createWorldWalkDisplay(state,gate,sent);
    sent.shift();
    for(const [i,position] of [start,...route].entries()){
      const expected=i===route.length?undefined:route.slice(i);
      assert.deepEqual(remainingWorldWalk(display,snapshot(position),gate),expected);
    }
  }
});

test('정지 후 새 위치에서 재개 표시를 만들 때 이전 위치와 다른 선택은 제외한다',()=>{
  const paused=snapshot(detour[1]);
  const display=createWorldWalkDisplay(paused,gate,detour.slice(2));
  assert.deepEqual(remainingWorldWalk(display,paused,{...gate}),detour.slice(2));
  assert.equal(remainingWorldWalk(display,snapshot(),gate),undefined);
  for(const selected of [null,cell(0,0)])assert.equal(remainingWorldWalk(display,paused,selected),undefined);
});

test('세션·목적지·출구 변경 또는 전투에서는 확정 표시를 쓰지 않는다',()=>{
  const display=createWorldWalkDisplay(snapshot(),gate,detour);
  for(const change of [
    s=>s.generation++,s=>s.epoch++,s=>s.channel.id++,s=>s.me.id='other',
    s=>s.map.id='other',s=>s.map.contentGeneration++,s=>s.me.worldDestination.revision++,
    s=>s.me.worldDestination.mapId='elsewhere',s=>delete s.me.worldDestination,
    s=>s.map.connections[0].id='new',s=>s.map.connections[0].target='new',
    s=>s.map.connections[0].column++,s=>s.battle={},s=>s.me.battleId='battle',s=>s.me.mode='LOBBY',
  ]){
    const state=snapshot();
    change(state);
    assert.equal(remainingWorldWalk(display,state,gate),undefined,String(change));
  }
});

test('도착·단절·반복·다른 출구 경로는 표시를 시작하지 않는다',()=>{
  for(const route of [[],[gate],[direct[0],start,...direct],[direct[0]]]){
    assert.equal(createWorldWalkDisplay(snapshot(),gate,route),undefined);
  }
});

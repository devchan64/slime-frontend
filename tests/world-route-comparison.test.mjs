import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {parsePack,formatMessage} from '../src/i18n/catalog.mjs';

const {outputFiles}=await build({
  entryPoints:['src/ui/WorldRouteComparison.tsx'],bundle:true,write:false,format:'esm',platform:'node',
  jsx:'automatic',jsxImportSource:'preact',
  plugins:[{name:'route',setup(builder){
    builder.onResolve({filter:/^(preact\/hooks|\.\.\/i18n)$/},({path})=>({path,namespace:'route'}));
    builder.onLoad({filter:/.*/,namespace:'route'},()=>({contents:`
      export const useEffect=fn=>{globalThis.routeEffect=fn};
      export const useState=value=>value===undefined?[globalThis.routeReply,reply=>{globalThis.routeReply=reply}]:[value,()=>{}];
      export const useTranslation=()=>({locale:'ko',t:globalThis.routeTranslation});
    `}));
  }}],
});
const {WorldRouteComparison,useWorldRoutes,routeLines}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
const messages=parsePack(readFileSync('src/i18n/locales/ko/app.yaml','utf8'),'app.yaml');
globalThis.routeTranslation=(key,values)=>formatMessage(messages[key.slice(4)],values);

function buttons(node){
  if(Array.isArray(node))return node.flatMap(buttons);
  if(!node?.props)return [];
  return node.type==='button'?[node.props]:buttons(node.props.children);
}

test('지도 열람은 이동하지 않고 선택한 경로의 첫 구간만 넘긴다',async()=>{
  const position={column:0,row:0};
  const safe={firstWalk:[{column:0,row:1}],firstExit:'gate',steps:72,expectedFp:72.8,maximumFp:74,exposedMaps:[]};
  const economy={...safe,firstWalk:[{column:1,row:0}],steps:70,expectedFp:71.2,maximumFp:80,exposedMaps:['field']};
  const quote={position,origin:'field',destination:'town',options:[{maps:['town'],protected:safe,economy}]};
  const calls=[];
  const exit={id:'gate',target:'town'};
  const client={state:{generation:1,epoch:1,map:{id:'field'},me:{id:'hero',position}},request:async()=>quote};
  useWorldRoutes(client,'field','town');
  globalThis.routeEffect();
  await Promise.resolve();
  const props={routes:useWorldRoutes(client,'field','town'), nodes:[{id:'town'}],regionLabel:()=> '별우물 (마을필드)',exits:[exit],start:(...args)=>calls.push(args)};
  const panel=WorldRouteComparison(props);
  assert.equal(calls.length,0);
  assert.ok(JSON.stringify(panel).includes('별우물 (마을필드)'));
  assert.match(JSON.stringify(panel),/최대 74 FP.*최대 80 FP.*보호 밖/);
  buttons(panel)[1].onClick();
  assert.deepEqual(calls,[[exit,economy.firstWalk]]);
  client.state.me.position={column:2,row:0};
  buttons(panel)[0].onClick();
  assert.equal(calls.length,1);
  assert.equal(buttons(WorldRouteComparison(props)).length,0);
});

test('보호 경로가 지름길과 다르면 서버가 제시한 두 우회로만 그린다',()=>{
  const node=(id,...targets)=>({id,connections:targets.map(target=>({target}))});
  const nodes=[node('a','d','b','c'),node('b','d'),node('c','d'),node('d')];
  const exits=[{id:'west',target:'b',column:0,row:2},{id:'east',target:'c',column:2,row:2}];
  const estimate={steps:2,expectedFp:1,maximumFp:2,exposedMaps:[]};
  const quote={origin:'a',destination:'d',position:{column:1,row:2},options:exits.map(exit=>({
    maps:[exit.target,'d'],economy:{...estimate,firstExit:exit.id,firstWalk:[exit]},protected:{...estimate,firstExit:exit.id,firstWalk:[exit]},
  }))};
  const ids=routeLines(nodes,exits,'a','d',quote).map(line=>line.map(node=>node.id));
  assert.deepEqual(ids,[['b','d'],['c','d']]);
  const movedFieldExits=[{...exits[0],row:3},exits[1]];
  assert.deepEqual(routeLines(nodes,movedFieldExits,'a','d',quote),[]);
  const alreadyAtExit=structuredClone(quote);
  alreadyAtExit.options[0].protected.firstWalk=[];
  assert.deepEqual(routeLines(nodes,exits,'a','d',alreadyAtExit),[]);
  alreadyAtExit.position=exits[0];
  alreadyAtExit.options[0].economy.firstWalk=[];
  for (const route of ['protected','economy']) {
    alreadyAtExit.options[1][route].firstWalk=[quote.position,exits[1]];
  }
  assert.equal(routeLines(nodes,exits,'a','d',alreadyAtExit).length,2);
  assert.deepEqual(routeLines(nodes,exits,'b','d',quote),[]);
  assert.deepEqual(routeLines(nodes,exits.slice(1),'a','d',quote),[]);
  assert.deepEqual(routeLines(nodes,exits,'a','d'),[]);
  assert.deepEqual(routeLines(nodes,exits,'a','d',{...quote,options:[{maps:['missing','d']}]}),[]);
});

test('전투와 세대·목적지 변경 뒤 늦은 경로 응답을 폐기하고 재조회한다',async()=>{
  for(const change of [
    state=>{state.battle={}},
    state=>{state.epoch++},
    currentGameState=>{currentGameState.channel={id:'next'}},
    currentGameState=>{currentGameState.map.contentGeneration=2},
    currentGameState=>{currentGameState.map.connections=[{id:'west',target:'town',row:1,column:0}]},
    currentGameState=>{currentGameState.map.movementCosts={version:2}},
    currentGameState=>{currentGameState.me.worldSeason={startsAt:100,policyVersion:1}},
    state=>{state.generation++},
    state=>{state.me.worldDestination.revision++},
    state=>{state.me.id='other'},
  ]){
    const position={column:1,row:2};
    const reply={position,origin:'field',destination:'town',options:[]};
    const state={map:{id:'field'},me:{id:'hero',worldDestination:{revision:1},position},generation:1,epoch:1};
    let calls=0;
    const client={state,request:async()=>{calls++;return reply}};
    const query=()=>useWorldRoutes(client,'field','town');
    query();
    globalThis.routeEffect();
    change(state);
    await Promise.resolve();
    assert.equal(globalThis.routeReply,undefined);
    if(state.battle){
      query();
      globalThis.routeEffect();
      assert.equal(calls,1);
      delete state.battle;
    }
    query();
    globalThis.routeEffect();
    await Promise.resolve();
    assert.equal(query().quote,reply);
    assert.equal(calls,2);
  }
});

test('같은 좌표에서 채널을 바꾸면 이전 경로의 보행과 늦은 오류를 모두 무시한다',async()=>{
  const currentGameState={channel:{id:'first'},map:{id:'field'},generation:1,epoch:1,
    me:{id:'hero',position:{column:1,row:2}}};
  const gameSessionClient={state:currentGameState,request:async()=>{throw new Error('이전 채널')}};
  const previousRouteQuery=useWorldRoutes(gameSessionClient,'field','town');
  globalThis.routeEffect();
  assert.equal(previousRouteQuery.current(),true);
  currentGameState.channel.id='second';
  assert.equal(previousRouteQuery.current(),false);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(globalThis.routeReply,undefined);
});

test('출구가 맞아도 중간 칸이 끊기거나 FP 계산이 모순되면 보행 경로를 제공하지 않는다',()=>{
  const nodes=[{id:'field',connections:[{target:'town'}]},{id:'town',connections:[]}];
  const exit={id:'gate',target:'town',column:3,row:0};
  const position={column:0,row:0};
  const walk=[{column:1,row:0},{column:2,row:0},exit];
  const route={firstExit:'gate',firstWalk:walk,steps:3,expectedFp:3.5,maximumFp:4,exposedMaps:[]};
  const lines=changes=>routeLines(nodes,[exit],'field','town',{
    origin:'field',destination:'town',position,
    options:[{maps:['town'],protected:route,economy:{...route,...changes}}],
  });
  assert.equal(lines({}).length,1);
  for (const change of [
    {firstWalk:[walk[0],exit]}, {firstWalk:[walk[0],null,exit]}, {firstWalk:[position,...walk],steps:4},
    {steps:2}, {expectedFp:5}, {expectedFp:null}, {maximumFp:-1}, {exposedMaps:null},
  ]) assert.deepEqual(lines(change),[]);
});

test('같은 칸에서 재접속해도 이전 안내를 폐기하고 온라인 복귀 후에만 다시 조회한다',async()=>{
  const position={column:1,row:2};
  const reply={origin:'field',destination:'town',position,options:[]};
  const connection={online:true,revision:0};
  let calls=0;
  const client={state:{map:{id:'field'},me:{id:'hero',position}},request:async()=>{calls++;return reply}};
  const query=()=>useWorldRoutes(client,'field','town',connection);
  const old=query();
  globalThis.routeEffect();
  connection.revision++;
  connection.online=false;
  await Promise.resolve();
  assert.equal(old.current(),false);
  assert.equal(query().quote,undefined);
  globalThis.routeEffect();
  assert.equal(calls,1);
  connection.online=true;
  assert.equal(old.current(),false);
  query();
  globalThis.routeEffect();
  await Promise.resolve();
  assert.equal(query().quote,reply);
  assert.equal(calls,2);
});

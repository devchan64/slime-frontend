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
const {WorldRouteComparison,useWorldRoutes,routeLines,worldRoutePreview}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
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

test('동명 목적지의 입구 견적과 마을 무료 보행을 구분하고 부분 견적은 출구만 안내한다',()=>{
  const nodes=[
    {id:'start',safeTown:true,label:'이슬온'},
    {id:'meadow',safeTown:false,label:'이슬 초원'},
    {id:'town',safeTown:true,label:'별우물 (마을필드)'},
    {id:'terrace',safeTown:false,label:'별우물 (야외필드)'},
  ];
  const firstWalk=Array.from({length:18},(_,i)=>({column:0,row:i+1}));
  const safe={firstExit:'gate',firstWalk,steps:119,expectedFp:104.75,maximumFp:126,exposedMaps:[]};
  const economy={...safe,steps:117,expectedFp:102.15,maximumFp:120};
  function render(destination,option,origin='start'){
    const quote={origin,destination,options:[option]};
    return JSON.stringify(WorldRouteComparison({
      nodes,regionLabel:node=>node.label,exits:[{id:'gate',target:'meadow'}],
      routes:{quote,current:()=>true},
    }));
  }
  const directRouteOption={...safe,steps:firstWalk.length,expectedFp:0,maximumFp:0};
  const directRouteLabel=other=>render('meadow',{maps:['meadow'],protected:directRouteOption,economy:other,partial:false});
  assert.equal(directRouteLabel({...directRouteOption}).match(/이슬 초원 방면 출구까지 걷기/g).length,1);
  assert.equal(directRouteLabel({...directRouteOption,firstWalk:[{column:1,row:0},...firstWalk.slice(1)]}).match(/이슬 초원 방면 출구까지 걷기/g).length,2);
  const town=render('town',{maps:['meadow','town'],protected:safe,economy,partial:false});
  assert.match(town,/별우물 \(마을필드\) 입구까지/);
  assert.match(town,/시설까지는 도착 후/);
  assert.match(town,/119칸 · 예상 104.75 FP · 최대 126 FP/);
  assert.match(town,/117칸 · 예상 102.15 FP · 최대 120 FP/);
  assert.equal(town.match(/출구까지 18칸은 무료/g).length,2);
  assert.match(town,/이슬 초원 방면 출구까지 걷기/);

  const outdoor=render('terrace',{maps:['meadow','terrace'],protected:null,
    economy:{...economy,firstWalk:firstWalk.slice(0,13),steps:81,expectedFp:72.35,maximumFp:99},partial:false});
  assert.match(outdoor,/별우물 \(야외필드\) 입구까지/);
  assert.match(outdoor,/81칸 · 예상 72.35 FP · 최대 99 FP/);
  assert.doesNotMatch(outdoor,/시설까지|마을필드/);

  const free={...safe,steps:18,expectedFp:0,maximumFp:0};
  const partial=render('town',{maps:['meadow','town'],protected:free,economy:free,partial:true});
  assert.match(partial,/현재 출구까지만/);
  assert.match(partial,/18칸 · 예상 0.00 FP · 최대 0 FP/);
  assert.doesNotMatch(partial,/입구까지|시설까지|전체 경로/);
  const field=render('town',{maps:['town'],protected:safe,economy,partial:false},'meadow');
  assert.doesNotMatch(field,/현재 마을 출구/);
});

test('도착하거나 목적지를 해제하면 이전 출구와 견적을 다시 요청하지 않는다',async()=>{
  const position={column:1,row:2};
  for(const origin of ['town','field']){
    const state={map:{id:'field'},me:{id:'hero',worldDestination:{mapId:'town',revision:1},position}};
    let calls=0;
    const client={state,request:async()=>{
      calls++;
      return {origin:'field',destination:'town',position,options:[]};
    }};
    useWorldRoutes(client,'field','town');
    globalThis.routeEffect();
    await Promise.resolve();
    const before=useWorldRoutes(client,'field','town');
    assert.equal(before.quote.destination,'town');
    state.me.worldDestination={mapId:null,revision:2};
    state.map.id=origin;
    assert.equal(before.current(),false);
    const target=worldRoutePreview(origin,'town','town',state.me.worldDestination);
    assert.equal(target,origin);
    const after=useWorldRoutes(client,origin,target);
    globalThis.routeEffect();
    assert.equal(after.quote,undefined);
    assert.equal(calls,1);
    assert.equal(worldRoutePreview(origin,'next',null,state.me.worldDestination),'next');
  }
});

test('현재 칸의 보호 여부는 서버가 확인한 경우에만 알리고 출구까지 직접 출발한다',()=>{
 const previous=globalThis.routeTranslation;
 try {
  for(const locale of ['ko','en']){
   const pack=parsePack(readFileSync('src/i18n/locales/'+locale+'/app.yaml','utf8'),'app.yaml');
   globalThis.routeTranslation=(key,values)=>formatMessage(pack[key.slice(4)],values);
   const gate={id:'gate',target:'lake'};
   const steps=[{column:21,row:9}];
   const economy={firstExit:gate.id,firstWalk:steps,steps:88,expectedFp:90.35,maximumFp:107,exposedMaps:['field','lake']};
   for(const originProtected of [undefined,true,false]){
    const quote={origin:'field',destination:'town',originProtected,options:[{protected:null,economy,maps:['lake','town']}]};
    const calls=[];
    const view=WorldRouteComparison({routes:{quote,current:()=>true},nodes:[],regionLabel:n=>n.id,exits:[gate],start:(...args)=>calls.push(args)});
    const text=JSON.stringify(view);
    assert.equal(text.includes(pack.routeStartOutside),originProtected===false);
    assert.ok(text.includes(pack.routeNoProtection));
    assert.equal(calls.length,0);
    const actions=buttons(view);
    assert.equal(actions.length,1);
    actions[0].onClick();
    assert.deepEqual(calls,[[gate,steps]]);
   }
  }
 }finally{globalThis.routeTranslation=previous}
});

test('이동 후 도착한 과거 출발지 경고는 버리고 경로가 없어도 새 출발지 판정은 표시한다',async()=>{
 const position={column:1,row:2};
 const state={map:{id:'field'},me:{id:'hero',position},generation:1,epoch:1};
 const reply={position,origin:'field',destination:'town',options:[],originProtected:false};
 const queryClient={state,request:async()=>reply};
 const query=()=>useWorldRoutes(queryClient,'field','town');
 query();
 globalThis.routeEffect();
 state.me.position={column:2,row:2};
 await Promise.resolve();
 assert.equal(query().quote,undefined);
 const previous=globalThis.routeTranslation;
 globalThis.routeTranslation=key=>key;
 try{
  for(const current of [false,true]){
   const routes={quote:reply,failed:true,current:()=>current,retry(){}};
   const view=WorldRouteComparison({routes});
   assert.equal(JSON.stringify(view).includes('app.routeStartOutside'),current);
   assert.equal(buttons(view).length,1);
   assert.equal(buttons(view)[0].children,'app.routeRetry');
  }
 }finally{globalThis.routeTranslation=previous}
});

test('월드맵의 각 경로는 현재 잔액과 첫 칸만 확인하고 출구 표시를 유지한다',async()=>{
  const previous=globalThis.routeTranslation;
  try {
    for(const locale of ['ko','en']){
      const catalog=Object.fromEntries(['app','field'].map(area=>[area,
        parsePack(readFileSync('src/i18n/locales/'+locale+'/'+area+'.yaml','utf8'),area+'.yaml')]));
      globalThis.routeTranslation=(key,values)=>{
        const [area,id]=key.split('.');
        return formatMessage(catalog[area][id],values);
      };
      const position={column:0,row:0};
      const end={column:1,row:1};
      const gate={id:'east',target:'town',...end};
      const route={firstExit:gate.id,steps:2,expectedFp:4,maximumFp:10,exposedMaps:[]};
      const safe={...route,firstWalk:[{column:0,row:1},end]};
      const cheap={...route,firstWalk:[{column:1,row:0},end]};
      const option={maps:['town'],protected:safe,economy:cheap};
      const map={id:'field',columns:2,rows:2,safeTown:false,connections:[gate],
        terrainRows:['aa','ba'],terrainCodes:{a:'road',b:'grass'},
        movementCosts:{version:1,rows:['road','grass'].map((tileId,i)=>({
          tileId,fp:{baseCost:i+1,extraCost:2,extraChanceBasisPoints:5000}}))}};
      const state={map,me:{id:'p',fp:1,position,worldDestination:{mapId:'town',revision:4}}};
      let requests=0;
      const calls=[];
      const client={state,request:async()=>{requests++;return {origin:map.id,destination:'town',position:state.me.position,options:[option]}}};
      const connection={online:true,revision:1};
      const query=()=>useWorldRoutes(client,map.id,'town',connection);
      const refresh=async()=>{query();globalThis.routeEffect();await Promise.resolve()};
      const render=(disabled=false)=>WorldRouteComparison({routes:query(),nodes:[],regionLabel:n=>n.id,
        exits:[gate],disabled,start:(...args)=>calls.push(args)});
      const locked=()=>buttons(render()).map(b=>b.disabled);
      await refresh();
      assert.deepEqual(locked(),[true,false]);
      assert.match(JSON.stringify(render()),locale==='ko'?/다음 칸은 2 FP/:/at least 2 FP/);
      const old=buttons(render());
      old[0].onClick();
      old[1].onClick();
      assert.deepEqual(calls,[[gate,cheap.firstWalk]]);
      state.me.fp=0;
      old[1].onClick();
      assert.deepEqual(locked(),[true,true]);
      state.me.fp=-1;
      assert.deepEqual(locked(),[true,true]);
      state.me.fp=2;
      assert.deepEqual(locked(),[false,false]);
      assert.equal(requests,1);
      for(const b of buttons(render(true))){assert.ok(b.disabled);b.onClick()}
      map.movementCosts.version++;
      assert.equal(buttons(render()).length,0);
      old[1].onClick();
      await refresh();
      assert.equal(requests,2);
      assert.equal(calls.length,1);
      map.safeTown=true;
      const availableBeforeRest=buttons(render());
      state.me.fieldRest={active:true};
      for(const button of availableBeforeRest) button.onClick();
      assert.equal(calls.length,1);
      state.me.healthRecoveryPending=true;
      state.me.healthDepleted=true;
      state.me.fp=0;
      assert.deepEqual(locked(),[true,true]);
      assert.ok(JSON.stringify(render()).includes(catalog.field.stopRestToMove));
      state.me.fieldRest.active=false;
      assert.ok(JSON.stringify(render()).includes(catalog.field.recoveryPending));
      state.me.healthRecoveryPending=false;
      assert.ok(JSON.stringify(render()).includes(catalog.field.healthDepleted));
      state.me.hp=0;
      state.me.healthDepleted=false;
      const availableBeforeDebt=buttons(render());
      assert.deepEqual(locked(),[false,false]);
      state.me.fp=-1;
      assert.deepEqual(locked(),[true,true]);
      assert.ok(JSON.stringify(render()).includes(catalog.field.debtHelp));
      for(const button of availableBeforeDebt) button.onClick();
      for(const b of buttons(render())) b.onClick();
      assert.equal(calls.length,1);
      state.me.fp=0;
      assert.deepEqual(locked(),[false,false]);
      map.safeTown=false;
      for(const row of map.movementCosts.rows) row.fp.baseCost=0;
      map.movementCosts.version++;
      await refresh();
      assert.deepEqual(locked(),[false,false]);
      state.me.fp=-1;
      assert.deepEqual(locked(),[true,true]);
      assert.ok(JSON.stringify(render()).includes(catalog.field.debtHelp));
      state.me.healthRecoveryPending=true;
      assert.deepEqual(locked(),[true,true]);
      assert.ok(JSON.stringify(render()).includes(catalog.field.recoveryPending));
      assert.ok(!JSON.stringify(render()).includes(catalog.field.debtHelp));
      state.me.fp=1;
      assert.deepEqual(locked(),[true,true]);
      state.me.fp=-1;
      state.me.fieldRest.active=true;
      state.me.position=end;
      option.protected=null;
      option.economy={...route,steps:0,firstWalk:[],maximumFp:0,expectedFp:0};
      await refresh();
      assert.deepEqual(locked(),[false]);
      buttons(render())[0].onClick();
      assert.deepEqual(calls.at(-1),[gate,[]]);
      connection.online=false;
      assert.equal(buttons(render()).length,0);
      assert.deepEqual(state.me.worldDestination,{mapId:'town',revision:4});
    }
  } finally {globalThis.routeTranslation=previous}
});

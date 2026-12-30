import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const bundle = await build({entryPoints:['src/client/worldTracks.ts'],bundle:true,write:false,format:'esm'});
const {visibleTracks} = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));

test('흔적 상태는 서버의 30초·90초 경계에서 바뀌고 만료 정각에 사라진다',()=>{
  const offers = [{freshUntil:130,clearUntil:190,expiresAt:280,preciseCost:2}];
  assert.equal(visibleTracks(offers,129.9)[0].freshness,'field.trackFresh');
  assert.equal(visibleTracks(offers,130)[0].freshness,'field.trackClear');
  assert.equal(visibleTracks(offers,190)[0].freshness,'field.trackFaint');
  assert.equal(visibleTracks(offers,279.5)[0].seconds,1);
  assert.equal(visibleTracks(offers,279.5)[0].preciseCost,2);
  assert.deepEqual(visibleTracks(offers,280),[]);
  assert.deepEqual(visibleTracks(undefined,100),[]);
  assert.deepEqual(visibleTracks([{...offers[0],expiresAt:110}],110),[]);
});

test('정밀 추적에서 직접 고른 렌즈만 전송하고 일반 추적 요청은 기존 형식을 유지한다',async()=>{
  const result=await build({entryPoints:['src/ui/WorldTracks.tsx'],bundle:true,write:false,format:'esm',
    jsx:'automatic',jsxImportSource:'preact',plugins:[{name:'track-panel-fixture',setup(api){
      api.onResolve({filter:/^(preact\/hooks|\.\.\/i18n)$/},({path})=>({path,namespace:'fixture'}));
      api.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:
        "export const useState=()=>[undefined,()=>{}]; export const useTranslation=()=>({locale:'ko',t:(key)=>key});"}));
    }}]});
  const {WorldTracks}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].text).toString('base64'));
  const offer={trackId:'abc',freshUntil:130,clearUntil:190,expiresAt:280,quickCost:2,preciseCost:4,
    position:{column:3,row:2},traceKind:'grass',surveyLenses:[{instanceId:'one',slotNumber:1},{instanceId:'two',slotNumber:2}]};
  const calls=[];
  function buttons(node){
    if(Array.isArray(node)) return node.flatMap(buttons);
    if(!node?.props) return [];
    return node.type==='button'?[node.props]:buttons(node.props.children);
  }
  const render=fp=>buttons(WorldTracks({state:{me:{fp,nearbyTracks:[offer]}},now:105,disabled:false,
    command:(path,body)=>calls.push([path,body])}));
  assert.deepEqual(render(2).map(button=>button.disabled),[false,true,true,true]);
  const controls=render(4);
  controls[1].onClick();
  controls[3].onClick();
  assert.deepEqual(calls,[['/v1/world/tracks',{trackId:'abc',precise:true}],
    ['/v1/world/tracks',{trackId:'abc',precise:true,toolInstanceId:'two'}]]);
});

test('지도는 한 칸의 같은 종류를 하나로 묶고 만료와 밝기 경계를 지킨다',async()=>{
  const result=await build({entryPoints:['src/game/terrain/trackMarkers.ts'],bundle:true,write:false,format:'esm'});
  const {trackMarkers,trackOpacity}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
  const newest={position:{column:1,row:2},traceKind:'grass',freshUntil:130,clearUntil:190,expiresAt:280};
  const older={...newest,freshUntil:120,expiresAt:270};
  const other={...older,traceKind:'slime'};
  const all=[newest,older,other];
  assert.deepEqual(trackMarkers(all,130),[newest,other]);
  assert.deepEqual(trackMarkers(all,270),[newest]);
  assert.deepEqual(trackMarkers(all,280),[]);
  assert.deepEqual([129,130,190].map(now=>trackOpacity(newest,now)),[1,0.8,0.55]);
});

test('교체된 흔적은 최신 상태만 조회하고 후속 흔적 추적을 자동 요청하지 않는다',async()=>{
  const result=await build({entryPoints:['src/client/api.ts'],bundle:true,write:false,format:'esm',platform:'node',
    define:{'import.meta.env':'{}'},plugins:[{name:'locale',setup(api){
      api.onResolve({filter:/^\.\.\/i18n$/},()=>({path:'locale',namespace:'fixture'}));
      api.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:'export const getLocale=()=>"ko";'}));
    }}]});
  const {Client,ApiError}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
  const client=new Client();
  client.state={me:{id:'player',version:1}};
  const next={me:{id:'player',version:1,nearbyTracks:[{trackId:'new'}]}};
  const stale=new ApiError('STALE_STATE','replaced',409,{ko:'교체',en:'replaced'});
  const paths=[];
  client.request=async path=>{
    paths.push(path);
    if(paths.length===1) throw stale;
    return next;
  };
  client.accept=state=>{client.state=state;};
  await assert.rejects(client.command('/v1/world/tracks',{trackId:'old',precise:true}),error=>error===stale);
  assert.deepEqual(paths,['/v1/world/tracks','/v1/game/state']);
  assert.equal(client.state,next);
});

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

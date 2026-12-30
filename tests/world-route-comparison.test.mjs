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
      export const useEffect=()=>{};
      export const useState=value=>[value===undefined?globalThis.routeQuote:value,()=>{}];
      export const useTranslation=()=>({locale:'ko',t:globalThis.routeTranslation});
    `}));
  }}],
});
const {WorldRouteComparison}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
const messages=parsePack(readFileSync('src/i18n/locales/ko/app.yaml','utf8'),'app.yaml');
globalThis.routeTranslation=(key,values)=>formatMessage(messages[key.slice(4)],values);

function buttons(node){
  if(Array.isArray(node))return node.flatMap(buttons);
  if(!node?.props)return [];
  return node.type==='button'?[node.props]:buttons(node.props.children);
}

test('지도 열람은 이동하지 않고 선택한 경로의 첫 구간만 넘긴다',()=>{
  const position={column:0,row:0};
  const safe={firstWalk:[{column:0,row:1}],firstExit:'gate',steps:72,expectedFp:72.8,maximumFp:74,exposedMaps:[]};
  const economy={...safe,firstWalk:[{column:1,row:0}],steps:70,expectedFp:71.2,maximumFp:80,exposedMaps:['field']};
  globalThis.routeQuote={position,origin:'field',destination:'town',options:[{maps:['town'],protected:safe,economy}]};
  const calls=[];
  const exit={id:'gate',target:'town'};
  const props={client:{state:{me:{position}}},origin:'field',target:'town',nodes:[],exits:[exit],start:(...args)=>calls.push(args)};
  const panel=WorldRouteComparison(props);
  assert.equal(calls.length,0);
  assert.match(JSON.stringify(panel),/최대 74 FP.*최대 80 FP.*보호 밖/);
  buttons(panel)[1].onClick();
  assert.deepEqual(calls,[[exit,economy.firstWalk]]);
  props.client.state.me.position={column:2,row:0};
  assert.equal(buttons(WorldRouteComparison(props)).length,0);
});

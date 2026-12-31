import test from 'node:test';
import {build} from 'esbuild';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {formatMessage,parsePack} from '../src/i18n/catalog.mjs';
import {validateFacilityTradeResponse} from '../src/client/facility-trade-validation.mjs';

const {outputFiles}=await build({
  entryPoints:['src/ui/CitizenshipPricePanel.tsx'],bundle:true,write:false,platform:'node',
  format:'esm',jsx:'automatic',jsxImportSource:'preact',
  plugins:[{name:'panel-hooks',setup(builder){
    builder.onResolve({filter:/^preact\/hooks$|^\.\.\/i18n$/},args=>({path:args.path,namespace:'stub'}));
    builder.onLoad({filter:/.*/,namespace:'stub'},()=>({contents:
      'export const useState=v=>globalThis.h.state(v),useRef=v=>globalThis.h.ref(v),useEffect=f=>f(),useTranslation=()=>globalThis.lang;'}));
  }}]
});
const {CitizenshipPricePanel}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
function button(tree,text){
  if(tree?.type==='button' && tree.props.children===text)return tree.props;
  return [tree?.props?.children].flat(Infinity).filter(child=>child?.props)
    .map(child=>button(child,text)).find(Boolean);
}
function panel(client,locale){
  const messages=parsePack(fs.readFileSync('src/i18n/locales/'+locale+'/guild.yaml','utf8'),'guild.yaml');
  globalThis.lang={locale,t:(key,values)=>formatMessage(messages[key.split('.')[1]],values)};
  let index=0;
  const values=[];
  globalThis.h={
    state(initial){
      const slot=index++;
      if(!(slot in values))values[slot]=initial;
      return [values[slot],next=>values[slot]=next];
    },
    ref(initial){return values[index++]??={current:initial}}
  };
  return ()=>{
    index=0;
    return CitizenshipPricePanel({gameSessionClient:client,currentFacilityIdentifier:'iseulon-guild',actionsAreDisabled:false});
  };
}
for(const locale of ['ko','en'])test('시민권 부족액과 견적 만료·재조회·보유 상태 '+locale,async t=>{
  let now=0,tick,price=200,purchases=0;
  t.mock.method(performance,'now',()=>now);
  globalThis.window={setInterval(fn){tick=fn},clearInterval(){}};
  const me={id:1,version:0,mode:'FIELD',coins:4,position:{x:1,y:1}};
  const client={state:{me,map:{id:'iseulon'},serverTime:100},async request(path){
    if(path.endsWith('quote'))return {policyVersion:3,cityId:'iseulon',priceP:price,serverTime:100,expiresAt:160};
    purchases++;
  }};
  const render=panel(client,locale);
  const ko=locale==='ko';
  const confirm=()=>button(render(),ko?'시민권 발급 확정':'Confirm citizenship issue');
  async function quote(){
    button(render(),ko?'시민권 가격 조회':'Check citizenship price').onClick();
    await new Promise(resolve=>setImmediate(resolve));
  }
  await quote();
  assert.match(JSON.stringify(render()),ko?/196 P가 부족.*판매 가능한 재료가 있다면.*재료 판매.*다시 조회/:/196 more P.*If you have eligible materials.*Sell materials.*Check the price again/);
  assert.equal(confirm().disabled,true);
  confirm().onClick();
  // 길드 판매가 끝나면 기존 견적은 무효가 되고 새 견적에 판매 대금이 반영된다.
  client.state.me={...me,version:1,coins:204};
  assert.equal(confirm(),undefined);
  assert.match(JSON.stringify(render()),ko?/가격을 다시 조회/:/Check the price again/);
  await quote();
  assert.equal(confirm().disabled,false);
  assert.doesNotMatch(JSON.stringify(render()),/196/);
  client.state.me=me;
  me.version=1;
  me.coins=200;
  const enabled=confirm();
  assert.equal(enabled.disabled,false);
  me.coins=4;
  enabled.onClick();
  now=61000;
  tick();
  assert.equal(confirm(),undefined);
  assert.match(JSON.stringify(render()),ko?/만료/:/expired/);
  price=300;
  await quote();
  assert.match(JSON.stringify(render()),/296/);
  me.citizenshipSummary={records:[{cityId:'iseulon',status:'VALID',startsAt:1,expiresAt:300}]};
  assert.equal(confirm(),undefined);
  assert.match(JSON.stringify(render()),ko?/추가 발급/:/No new application/);
  assert.equal(purchases,0);
});

test('시민권 재확인은 최초 발급 버전과 현재 상태를 각각 검증한다',()=>{
  const request={expectedVersion:0,requestId:'issue'};
  const state={me:{id:1,version:3},generation:3,cursor:8};
  const result={ok:true,state,requestId:'issue',receipt:{},version:3,cursor:8,citizenshipIssuedVersion:1};
  const check=(response,citizenshipReplay=true)=>validateFacilityTradeResponse(response,request,state,()=>{}, {citizenshipReplay});
  check(result);
  assert.throws(()=>check(result,false));
  for(const change of [{citizenshipIssuedVersion:2},{cursor:7},{version:1},{state:{...state,generation:2}}]){
    assert.throws(()=>check({...result,...change}));
  }
});

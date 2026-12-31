import {build} from "esbuild";
import {readFileSync} from "node:fs";
import {parse} from "yaml";
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TextClient} from '../scripts/text-client-core.mjs';
import {
  deliveryCityNames, readWorldCatalog, rememberDeliveryCities, requestMissingCities,
} from '../src/client/remote-delivery.mjs';

const receiver = {id:'recipient',name:'서기',cityId:'port',facilityId:'store'};
const journal = {serverTime:100,playerVersion:1,entries:[{
  eventId:'delivery', title:'전달', acceptedAt:90, completedAt:null, moneyP:5,
  status:'ACCEPTED', materialsSufficient:false, receiver,
  giver:{id:'trader',name:'상인',cityId:'town',facilityId:'market'},
  items:[{itemId:'cloth',required:2,owned:0,nameTranslations:{ko:'천',en:'Cloth'}}],
}]};
const town = {id:'port',safeTown:true,nameTranslations:{ko:'항구',en:'Port'}};
const catalog = {version:3,maps:[town]};
const flush = () => new Promise(resolve => setImmediate(resolve));

function setup() {
  const client = new TextClient('http://localhost',{fetcher:async()=>assert.fail()});
  client.accept({generation:1,epoch:1,cursor:1,protocolVersion:2,map:{id:'town',contentGeneration:1},
    me:{id:'player',mode:'FIELD',openWorldOnly:true,version:1}});
  const reads = [];
  client.request = path => {
    if (path.split('?')[0] === '/v1/game/main-events') return Promise.resolve(journal);
    assert.equal(path,'/v2/maps/world');
    return new Promise((resolve,reject) => reads.push({resolve,reject}));
  };
  return {client,reads};
}

test('지도 조회를 기다리지 않고 기록을 출력하며 중복 요청과 실패 후 재시도를 구분한다',async()=>{
  const {client,reads} = setup();
  for (let i=0;i<2;i++) {
    const output = await client.execute('journal');
    assert.match(output,/전달: 서기/);
    assert.match(output,/시민권/);
    assert.doesNotMatch(output,/port|store|입구 \(|200P/);
  }
  assert.equal(reads.length,1);
  reads[0].reject(new Error('offline'));
  await flush();
  await client.execute('journal');
  assert.equal(reads.length,2);
  reads[1].resolve(catalog);
  await flush();
  assert.match(await client.execute('journal'),/항구 · 서기/);
  assert.equal(reads.length,2);
});

test('월드맵 조회를 공유하고 나중에 확인한 대화의 도시명을 지연 응답으로 덮지 않는다',async()=>{
  const {client,reads} = setup();
  const pending = readWorldCatalog(client);
  let updated = 0;
  requestMissingCities(client,journal,()=>updated++);
  assert.equal(reads.length,1);
  rememberDeliveryCities(client,{playerVersion:1,entries:[{
    destination:{cityId:'port',cityNameTranslations:{ko:'새항구',en:'New Port'}},
  }]});
  assert.match(await client.execute('journal'),/새항구/);
  reads[0].resolve(catalog);
  await pending; await flush();
  assert.equal(updated,1);
  assert.equal(deliveryCityNames(client).get('port').en,'New Port');
  assert.equal(reads.length,1);
});

for (const boundary of ['generation','epoch','city','contentGeneration','tokens']) {
  test('이전 조회가 늦게 끝나도 현재 안내 유지 '+boundary,async()=>{
    const {client,reads} = setup();
    let stale = 0;
    requestMissingCities(client,journal,()=>stale++);
    if (boundary==='city') client.state.map.id='hill';
    else if (boundary==='tokens') client.tokens={user_id:'other'};
    else if (boundary==='contentGeneration') client.state.map.contentGeneration++;
    else client.state[boundary]++;
    requestMissingCities(client,journal);
    reads[1].resolve(catalog);
    await flush();
    reads[0].resolve({version:3,maps:[{...town,nameTranslations:{ko:'구항구',en:'Old'}}]});
    await flush();
    assert.equal(stale,0);
    assert.equal(deliveryCityNames(client).get('port').ko,'항구');
  });
}

test('중복 도시·야외는 무시하고 도착 시 현지 시설만 표시한다',async()=>{
  const {client,reads} = setup();
  for (const maps of [[town,town],[{...town,safeTown:false}]]) {
    const pending = readWorldCatalog(client);
    reads.at(-1).resolve({version:3,maps});
    await pending; await flush();
    assert.equal(deliveryCityNames(client).size,0);
  }
  client.state.map={...town,buildings:[{name:'상점',facilityId:'store',npcs:[receiver],entrance:{column:2,row:3}}]};
  const text=await client.execute('journal');
  assert.match(text,/항구 · 상점 입구 \(2,3\) · 서기/);
  assert.doesNotMatch(text,/도착 후/);
  client.state.me.openWorldOnly=false;
  client.state.map={id:'town'};
  assert.match(await client.execute('journal'),/port \/ store/);
  assert.equal(reads.length,2);
});
const result=await build({entryPoints:['src/ui/MainEventJournal.tsx'],bundle:true,format:'esm',write:false,jsx:'automatic',jsxImportSource:'preact',plugins:[{name:'fixture',setup(ctx){
 ctx.onResolve({filter:/^(preact\/hooks|\.\.\/i18n|\.\/TimedEventJournal|\.\/RefiningMissionPanel)$/},a=>({path:a.path,namespace:'fixture'}))
 ctx.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:a.path==='preact/hooks'?'export const useState=v=>globalThis.deliveryJournalHooks.slot(v),useEffect=f=>globalThis.deliveryJournalHooks.effect=f,useRef=v=>globalThis.deliveryJournalHooks.slot({current:v})[0]':a.path==='../i18n'?'export const useTranslation=()=>globalThis.deliveryJournalHooks,getLocale=()=>globalThis.deliveryJournalHooks.locale':'export const '+a.path.slice(2)+'=()=>null'}))
}}]})
const {MainEventJournal}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
function flatten(v){
 if(!v||typeof v==='boolean')return ''
 if(Array.isArray(v))return v.map(flatten).join(' ')
 if(typeof v!=='object')return String(v)
 if(v.type?.name==='DeliveryEntrance')return flatten(v.type(v.props))
 return flatten(v.props?.children)
}

test('지도 응답 전에도 한영 의뢰장 새로고침과 전달 조건을 제공한다',async t=>{
  t.after(()=>{delete globalThis.deliveryJournalHooks;});
  for (const locale of ['ko','en']) {
    const {client,reads} = setup();
    const labels = parse(readFileSync('src/i18n/locales/'+locale+'/journal.yaml','utf8'));
    const slots = [];
    let cursor = 0;
    const hooks = globalThis.deliveryJournalHooks = {
      locale,
      slot(initial) {
        const index = cursor++;
        if (!(index in slots)) slots[index] = initial;
        return [slots[index],next=>{slots[index]=typeof next==='function'?next(slots[index]):next;}];
      },
      t(key,values={}) {
        const label = labels[key.split('.')[1]] ?? key;
        return label.replace(/\{(\w+)\}/g,(_,name)=>values[name]);
      },
    };
    function render() {
      cursor=0;
      return MainEventJournal({gameSessionClient:client,actionsAreDisabled:false});
    }
    render();
    const cleanup=hooks.effect();
    await flush();
    const initial=render();
    assert.match(flatten(initial),/서기/);
    assert.match(flatten(initial),/시민권|citizenship/);
    assert.doesNotMatch(flatten(initial),/port|store|항구|Port|200P/);
    const toolbar=initial.props.children[1].props.children[0];
    const refresh=toolbar.props.children.flat().find(node=>node?.type==='button');
    assert.equal(refresh.props.disabled,false);
    refresh.props.onClick();
    await flush();
    assert.equal(reads.length,1);
    reads[0].resolve(catalog);
    await flush();
    assert.ok(flatten(render()).includes(town.nameTranslations[locale]));
    function check(stateTime,serverNow,summary,expected) {
      client.state.serverTime=stateTime;
      client.state.me.citizenshipSummary=summary;
      cursor=0;
      const text=flatten(MainEventJournal({gameSessionClient:client,actionsAreDisabled:false,serverNow}));
      assert.ok(text.includes(labels[expected]),expected+' '+text);
      assert.ok(text.includes(labels.deliveryArrival));
      assert.doesNotMatch(text,/200P|200 P/);
      for (const other of ['deliveryValid','deliveryInactive','deliveryPending','remoteDelivery'])
        if (other!==expected) assert.ok(!text.includes(labels[other]));
    }
    const local = {cityId:'town',cityName:'Town',source:'initial',startsAt:1,expiresAt:400,status:'VALID'};
    const remote = {...local,cityId:'port',cityName:'Port',source:'purchase',startsAt:110,expiresAt:200};
    const current={records:[local,remote]};
    check(109,109,{records:[local]},'deliveryInactive');
    client.state.me.travelerPermitSummary={records:[{...remote,status:'VALID'}]};
    check(111,111,{records:[local,{...remote,cityId:'another'}]},'deliveryInactive');
    check(111,111,{records:[]},'deliveryInactive');
    check(111,111,undefined,'remoteDelivery');
    delete client.state.me.travelerPermitSummary;
    check(109,109,{records:[local,{...remote,status:'PENDING'}]},'deliveryPending');
    check(109,110,{records:[{...remote,status:'PENDING'}]},'remoteDelivery');
    check(110,110,current,'deliveryValid');
    check(110,199.999,current,'deliveryValid');
    // 월드맵을 보는 동안 같은 의뢰장 인스턴스가 숨겨진다. 복귀 시 새 시각으로 다시 판단한다.
    check(110,200,current,'remoteDelivery');
    check(200,200,{records:[local,{...remote,status:'EXPIRED'}]},'deliveryInactive');
    check(201,201,{records:[{...remote,startsAt:201,expiresAt:500},{...remote,status:'EXPIRED'}]},'deliveryValid');
    check(201,201,{records:[{...remote,status:'EXPIRED'},{...remote,startsAt:201,expiresAt:500}]},'deliveryValid');
    check(111,111,undefined,'remoteDelivery');
    check(111,111,{records:[{}]},'remoteDelivery');
    client.state.me.version++;
    check(111,111,current,'remoteDelivery');
    client.state.me.version--;
    client.state.generation++;
    check(111,111,current,'remoteDelivery');
    client.state.generation--;
    assert.equal(reads.length,1);
    cleanup();
  }
});

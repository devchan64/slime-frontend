import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from 'esbuild';
import {parse} from 'yaml';
import {TextClient, formatMainEventJournal} from '../scripts/text-client-core.mjs';
import {deliveryPlace} from '../src/client/delivery-place.mjs';

const receiver = {id:'grocer', name:'상인', cityId:'town', facilityId:'east'};
const giver = {id:'helper', name:'접수원', cityId:'town', facilityId:'guild'};
const market = {
  facilityId:'east', facilityKind:'market', name:'동쪽 시장',
  entrance:{column:3,row:4}, npcs:[receiver],
};
const town = {
  id:'town', nameTranslations:{ko:'마을',en:'Town'}, columns:10, rows:10,
  buildings:[{...market, facilityId:'west', npcs:[giver], entrance:{column:1,row:2}}, market],
};
const quest = {
  eventId:'main-delivery', title:'전달', moneyP:4,
  items:[{itemId:'jelly',required:2,owned:0,nameTranslations:{ko:'젤리',en:'Jelly'}}],
};
const journal = {playerVersion:1, serverTime:100, entries:[{
  ...quest, giver, receiver, status:'ACCEPTED', acceptedAt:90, completedAt:null, materialsSufficient:false,
}]};

test('같은 종류의 시설 중 유일한 배치만 사용하고 불확실하면 기존 전달처를 유지한다', () => {
  assert.equal(deliveryPlace(town,{npcId:receiver.id}).column,3);
  for (const buildings of [undefined, [], [market,market], [{...market,entrance:{column:10,row:0}}],
    [{...market,entrance:{column:-1,row:1}}]]) {
    assert.equal(deliveryPlace({...town,buildings},receiver),undefined);
  }
  for (const mismatch of [{id:'unknown'}, {facilityId:'west'}, {cityId:'away'}]) {
    assert.equal(deliveryPlace(town,{...receiver,...mismatch}),undefined);
  }
  for (const map of [undefined,{...town,id:'away'}]) {
    assert.match(formatMainEventJournal(journal,map),/상인 \(town \/ east\)/);
  }
});

test('한영 입구와 구버전 NPC 이름을 표시하고 다른 도시는 숨긴다', async () => {
  const result = await build({
    entryPoints:['src/ui/DeliveryEntrance.tsx'],bundle:true,write:false,format:'esm',
    jsx:'automatic',jsxImportSource:'preact',
    plugins:[{name:'translation',setup(ctx) {
      ctx.onResolve({filter:/^\.\.\/i18n$/},()=>({path:'locale',namespace:'fixture'}));
      ctx.onLoad({filter:/.*/,namespace:'fixture'},()=>({
        contents:'export const useTranslation=()=>globalThis.deliveryTestLocale',
      }));
    }}],
  });
  const {DeliveryEntrance} = await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
  try {
    for (const [locale,expected] of [['ko','마을 · 동쪽 시장 · 출입구 (3, 4)'],['en','Town · Market · entrance (3, 4)']]) {
      const labels = parse(readFileSync('src/i18n/locales/'+locale+'/city.yaml','utf8'));
      globalThis.deliveryTestLocale = {locale,t:(key,args)=>labels[key.slice(5)].replace(/\{(\w+)\}/g,(_,id)=>args[id])};
      const render = target => DeliveryEntrance({map:town,receiver:target}).props.children.flat().join('');
      assert.equal(render(receiver),expected);
      assert.equal(render({npcId:receiver.id}),expected+' · 상인');
      assert.equal(DeliveryEntrance({map:{...town,id:'away'},receiver}),null);
    }
  } finally {
    delete globalThis.deliveryTestLocale;
  }
});

test('텍스트 수락 전후 구형·신형 대화와 재접속 의뢰장은 현재 입구를 다시 읽는다', async () => {
  const client = new TextClient('http://localhost',{fetcher:async()=>assert.fail()});
  const state = {protocolVersion:2,generation:1,epoch:1,cursor:1,map:town,me:{id:'player',version:1,mode:'FIELD'}};
  client.accept(state);
  const destination = {name:receiver.name,cityId:receiver.cityId,facilityId:receiver.facilityId,npcId:receiver.id,cityNameTranslations:town.nameTranslations};
  for (const stage of [
    {status:'AVAILABLE',action:'accept',canExecute:true,blockedReasons:[]},
    {status:'ACCEPTED',action:'complete',canExecute:false,blockedReasons:['RECEIVER_REQUIRED','MATERIALS_REQUIRED']},
  ]) {
    for (const fields of [{},{destination}]) {
      const entry = {...quest,...stage,...fields,dialogue:'전달해 주세요.',giverNpcId:giver.id,receiverNpcId:receiver.id};
      client.request = async()=>({npc:giver,entries:[entry],acceptedCount:Number(!stage.canExecute),maximumAcceptedCount:5,serverTime:100,playerVersion:1});
      assert.match(await client.execute('npc talk helper'),/동쪽 시장 입구 \(3,4\) · 상인/);
    }
  }
  client.request = async()=>journal;
  assert.match(await client.execute('journal'),/동쪽 시장 입구 \(3,4\)/);
  client.accept({...state,generation:2,map:{...town,buildings:[{...market,entrance:{column:5,row:6}}]}});
  assert.match(await client.execute('journal'),/동쪽 시장 입구 \(5,6\)/);
});

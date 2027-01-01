import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const { outputFiles }=await build({entryPoints:['src/client/mapText.ts'],bundle:true,write:false,format:'esm',platform:'node'});
const { localizedFieldMap,localizedMapName }=await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
test('표시용 맵과 목적지를 전환하고 서버 좌표·연결·원문을 유지한다',()=>{
 const map={id:'meadow',name:'이슬 초원',nameTranslations:{ko:'이슬 초원',en:'Dew Meadow'},connections:[{id:'gate',column:0,row:2,target:'grove',targetName:'푸른 숲',targetNameTranslations:{ko:'푸른 숲',en:'Verdant Forest'}}]};
 const result=localizedFieldMap(map,'en');
 assert.equal(result.name,'Dew Meadow');
 assert.equal(result.connections[0].targetName,'Verdant Forest');
 assert.equal(result.connections[0].id,'gate');
 assert.equal(result.connections[0].column,0);
 assert.equal(map.connections[0].targetName,'푸른 숲');
 assert.deepEqual(localizedFieldMap(result,'ko'),map);
 assert.equal(localizedMapName('원문',undefined,'en'),'원문');
});
test('잘못된 새 번역은 원문으로 숨기지 않는다',()=>{
 for(const translations of [null,{}, {en:'Name'}, {ko:'이름',en:''}, {ko:'이름',en:'Name',ja:'名前'}])
  assert.throws(()=>localizedMapName('이름',translations,'en'));
});

test('갈대나루의 영문 시설과 주민 표시는 한국어 원본과 알 수 없는 이름을 유지한다',()=>{
 const originalCityMap={id:'reedhaven',name:'갈대나루',connections:[],buildings:[
   {id:'reedhaven-guild',facilityKind:'guild',name:'길드 회관',npcs:[{id:'reedhaven-steward',name:'다온'}]},
   {id:'reedhaven-bookshop',facilityKind:'bookshop',name:'서점',npcs:[{id:'reedhaven-archivist',name:'서린'}]},
   {id:'unknown',name:'별관',npcs:[{id:'unknown',name:'손님'}]},
 ]};
 const translatedCityMap=localizedFieldMap(originalCityMap,'en',key=>({'city.guild':'Guild','city.bookshop':'Bookshop'})[key]);
 assert.deepEqual(translatedCityMap.buildings.map(item=>[item.name,item.npcs[0].name]),
   [['Guild','Daon'],['Bookshop','Seorin'],['별관','손님']]);
 assert.equal(originalCityMap.buildings[0].npcs[0].name,'다온');
 assert.equal(localizedFieldMap(originalCityMap,'ko').buildings[0].name,'길드 회관');
});

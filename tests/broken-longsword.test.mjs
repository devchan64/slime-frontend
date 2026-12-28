import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const {outputFiles}=await build({entryPoints:['src/ui/useBrokenLongsword.ts'],bundle:true,write:false,format:'esm',platform:'node'});
const {equippedLongswordIsBroken}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));

test('가방에 있거나 내구도가 남은 검, 다른 장비, 이전 장비 응답은 안내하지 않는다',()=>{
  const sword={instanceId:'35d12699-7ff7-4029-bad4-f5d2bad26886',definitionId:'training-longsword',
    definitionVersion:3,stateVersion:31,slot:'main_hand',equippedSlot:'main_hand',category:'longsword',
    currentDurability:0,maxDurability:30,description:'연습용',nameTranslations:{ko:'검',en:'Sword'},
    weightG:900,reserved:false,statBonus:{attackFlat:0,defenseFlat:0}};
  const bag={serverTime:1,playerVersion:10,knownEquipmentWeightG:900,items:[],slots:{main_hand:sword},nextCursor:null};
  assert.equal(equippedLongswordIsBroken(bag,10),true);
  assert.equal(equippedLongswordIsBroken(bag,11),false);
  assert.equal(equippedLongswordIsBroken({...bag,slots:{},items:[{...sword,equippedSlot:null}]},10),false);
  for(const fields of [{category:'staff'},{category:undefined},{currentDurability:1}])
    assert.equal(equippedLongswordIsBroken({...bag,slots:{main_hand:{...sword,...fields}}},10),false);
});

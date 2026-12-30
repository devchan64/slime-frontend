import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const {outputFiles}=await build({entryPoints:['src/ui/useBrokenLongsword.ts'],bundle:true,write:false,format:'esm',platform:'node'});
const {longswordCondition}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));

const equippedLongswordIsBroken=(bag,version)=>longswordCondition(bag,version).equippedBroken;
test('파손된 보관 검은 수리만 안내하고 예약·이전 응답과 정상 검은 제외한다',()=>{
  const sword={instanceId:'35d12699-7ff7-4029-bad4-f5d2bad26886',definitionId:'training-longsword',
    definitionVersion:3,stateVersion:31,slot:'main_hand',equippedSlot:'main_hand',category:'longsword',
    currentDurability:0,maxDurability:30,description:'연습용',nameTranslations:{ko:'검',en:'Sword'},
    weightG:900,reserved:false,statBonus:{attackFlat:0,defenseFlat:0}};
  const bag={serverTime:1,playerVersion:10,knownEquipmentWeightG:900,items:[],slots:{main_hand:sword},nextCursor:null};
  const stored={...bag,slots:{},items:[{...sword,equippedSlot:null}]};
  assert.deepEqual(longswordCondition(stored,10),{equippedBroken:false,needsRepair:true});
  assert.equal(longswordCondition(stored,11).needsRepair,false);
  for(const fields of [{reserved:true},{currentDurability:1},{category:'staff'}])
    assert.equal(longswordCondition({...stored,items:[{...stored.items[0],...fields}]},10).needsRepair,false);
  assert.equal(longswordCondition(bag,10).needsRepair,true);
  assert.equal(equippedLongswordIsBroken(bag,10),true);
  assert.equal(equippedLongswordIsBroken(bag,11),false);
  assert.equal(equippedLongswordIsBroken({...bag,slots:{},items:[{...sword,equippedSlot:null}]},10),false);
  for(const fields of [{category:'staff'},{category:undefined},{currentDurability:1}])
    assert.equal(equippedLongswordIsBroken({...bag,slots:{main_hand:{...sword,...fields}}},10),false);
});

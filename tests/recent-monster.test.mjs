import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const {outputFiles}=await build({entryPoints:['src/client/recentMonster.ts'],bundle:true,write:false,format:'esm'});
const {rememberFieldMonster,recallFieldMonster}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
const fieldVictoryResult={battleId:'battle',result:'WIN',finalAction:{targetId:'unit'}};
const fieldEnemyUnit={id:'unit',owner:null,side:'enemy',name:'모래집게전갈',nameTranslations:{ko:'모래집게전갈',en:'Scorpion'}};
test('전용 외형 ID가 없는 야외 적도 같은 캐릭터·전투·결정타에 한해 복원한다',()=>{
  let storedMonsterText;
  Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{
    removeItem(){storedMonsterText=null},setItem(key,value){storedMonsterText=value},getItem(){return storedMonsterText}
  }});
  try {
    const observedFieldBattle={id:'battle',units:[fieldEnemyUnit]};
    rememberFieldMonster('player',observedFieldBattle,fieldVictoryResult);
    assert.equal(recallFieldMonster('player',fieldVictoryResult).units[0].nameTranslations.en,'Scorpion');
    assert.equal(recallFieldMonster('other',fieldVictoryResult),null);
    for(const change of [{battleId:'other'},{finalAction:{targetId:'other'}},{storySceneId:'scene'},{result:'LOSE'}])
      assert.equal(recallFieldMonster('player',{...fieldVictoryResult,...change}),null);
    for(const change of [{owner:'other'},{side:'ally'},{storyOpponent:'enemy'}]){
      rememberFieldMonster('player',{id:'battle',units:[{...fieldEnemyUnit,...change}]},fieldVictoryResult);
      assert.equal(recallFieldMonster('player',fieldVictoryResult),null);
    }
    storedMonsterText='{';
    assert.equal(recallFieldMonster('player',fieldVictoryResult),null);
  } finally {delete globalThis.sessionStorage}
});

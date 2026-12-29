import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const {outputFiles} = await build({entryPoints:['src/client/battleLoadout.ts'],bundle:true,write:false,format:'esm',platform:'node'});
const {battleLoadout} = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
const player = {
  skills: {sword:2},
  skillDefinitions:{sword:{id:'sword',actions:[
    {actionId:'cut',requiredLevel:1}, {actionId:'guard',requiredLevel:2}, {actionId:'thrust',requiredLevel:3}
  ]}},
  availableBattleActionIds:['cut','guard','thrust'],
  battleSkillLoadout:['sword']
};
test('스킬 단위 저장본은 습득한 액션만 펼치며 전체 해제 후 복원하지 않는다',()=>{
  assert.deepEqual(battleLoadout(player).selected,['cut','guard']);
  assert.deepEqual(battleLoadout({...player,battleActionLoadout:[]}).equipped,[]);
});
test('자동전투는 실제 장착 순서를 유지하고 소실된 액션을 선택하지 않는다',()=>{
  const {selected,equipped}=battleLoadout({...player,battleActionLoadout:['guard','removed','cut']});
  assert.deepEqual(selected,['guard','removed','cut']);
  assert.deepEqual(equipped.map(action=>action.actionId),['guard','cut']);
});

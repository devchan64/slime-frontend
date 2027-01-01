import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const {outputFiles} = await build({entryPoints:['src/client/battleLoadout.ts'],bundle:true,write:false,format:'esm',platform:'node'});
const {battleLoadout,hasLongswordAction,battleReviewGroups} = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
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
test('롱소드 안내는 저장 전 선택과 구형 검술을 반영하며 미선택·소실 액션은 제외한다',()=>{
  const choices=new Map([['cut',{skillId:'longsword_technique'}],['old',{skillId:'two_handed_swordsmanship'}],['guard',{skillId:'physical_activity'}]]);
  assert.equal(hasLongswordAction(['guard','cut'],choices),true);
  assert.equal(hasLongswordAction(['old'],choices),true);
  assert.equal(hasLongswordAction(['guard','removed'],choices),false);
  assert.equal(hasLongswordAction([],choices),false);
});
test('복기에는 슬롯에 없는 미습득 후보만 표시하고 서로 다른 전투의 선택권을 유지한다',()=>{
  const me={...player,learnedActionIds:['guard'],availableBattleActionIds:['guard'],
    battleLearningChoices:[{battleId:'a',actionIds:['cut','guard','missing']},{battleId:'b',actionIds:['cut']}]};
  assert.deepEqual(battleLoadout(me).choices.map(a=>a.actionId),['guard']);
  assert.deepEqual(battleReviewGroups(me).map(g=>[g.battleId,g.actions.map(a=>a.actionId)]),
    [['a',['cut']],['b',['cut']]]);
  assert.deepEqual(battleReviewGroups({...me,learnedActionIds:['guard','cut']}),[]);
  assert.deepEqual(battleReviewGroups(player),[]);
});

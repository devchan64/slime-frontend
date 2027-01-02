import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const {outputFiles} = await build({entryPoints:['src/client/battleLoadout.ts'],bundle:true,write:false,format:'esm',platform:'node'});
const {needsSwordNotice,orderedActionChoices,battleLoadout,hasLongswordAction,battleReviewGroups,battleSlots,actionProgress} = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
const player = {
  skills: {sword:2},
  skillDefinitions:{sword:{id:'sword',actions:[
    {actionId:'cut',requiredLevel:1}, {actionId:'guard',requiredLevel:2}, {actionId:'thrust',requiredLevel:3}
  ]}},
  availableBattleActionIds:['cut','guard','thrust'],
  battleSkillLoadout:['sword']
};
test('지식 단위 저장본은 습득한 액션만 펼치며 전체 해제 후 복원하지 않는다',()=>{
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
  assert.equal(needsSwordNotice({},['cut'],choices),true);
  assert.equal(needsSwordNotice({longswordEquipped:true},['cut'],choices),false);
  assert.equal(needsSwordNotice({longswordEquipped:false},['cut'],choices),true);
  assert.equal(needsSwordNotice({longswordEquipped:false},['guard'],choices),false);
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
test('전투 사본의 순서와 명시적 빈 편성은 현재 캐릭터 슬롯보다 우선한다',()=>{
  assert.deepEqual(battleSlots(['guard','cut'],['cut']),['guard','cut']);
  assert.deepEqual(battleSlots([],['cut']),[]);
  assert.deepEqual(battleSlots(undefined,['cut']),['cut']);
  assert.equal(battleSlots(undefined,undefined),undefined);
});
test('권리·조건·편성을 구분하고 자동 방어는 슬롯에서 제외한다',()=>{
  const me={...player,learnedActionIds:['cut'],actionLearningShortfalls:{guard:{spirit:{current:2,required:3}}}};
  assert.equal(actionProgress(me,[],'guard',false),'player.needsKnowledge');
  assert.equal(actionProgress(me,[],'guard',true),'player.needsPrerequisites');
  assert.equal(actionProgress({...me,actionLearningShortfalls:{guard:{}}},[],'guard',true),'player.needsLesson');
  assert.equal(actionProgress(me,[],'cut',true),'player.actionUnslotted');
  assert.equal(actionProgress(me,['cut'],'cut',true),'player.actionSlotted');
  assert.equal(actionProgress({...me,availableBattleActionIds:[]},[],'cut',true),'player.actionNotAvailable');
  assert.equal(actionProgress(me,[],'physical_guard',true),'player.actionUnlocked');
  assert.equal(actionProgress({...me,knowledgeReadOnly:true},[],'guard',true),'player.learningOnHold');
  assert.deepEqual(battleLoadout(me).selected,['cut']);
  assert.deepEqual(battleLoadout({...me,availableBattleActionIds:undefined,learnedActionIds:[]}).choices,[]);
});

test('이관 후 새 교습은 선택지만 늘리고 이전 편성은 유지한다',()=>{
  const migrated={...player,learnedActionIds:['cut','guard'],inheritedBattleActionIds:['cut']};
  assert.deepEqual(battleLoadout(migrated).choices.map(action=>action.actionId),['cut','guard']);
  assert.deepEqual(battleLoadout(migrated).selected,['cut']);
  assert.deepEqual(battleLoadout({...migrated,battleActionLoadout:[]}).selected,[]);
});

test('장착 슬롯 순서와 미장착 후보의 원래 순서를 보존한다',()=>{
  const choices = ['fire','heal','extra','body','rush','guard'].map(actionId=>({actionId}));
  const selected = ['body','rush','fire','heal'];
  assert.deepEqual(orderedActionChoices(choices,selected).map(a=>a.actionId),[...selected,'extra','guard']);
  assert.equal(choices[0].actionId,'fire');
});

test('전투 액션 12종은 영문 이름을 쓰고 한국어와 미등록 액션은 원문을 유지한다',async()=>{
  const bundle = await build({entryPoints:['src/client/actionName.ts'],bundle:true,write:false,format:'esm'});
  const {localizedActionName} = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
  for (const actionId of ['body_check','short_charge','fire_bolt','healing_weave','ice_shard','weakening_magic_1',
    'enhancement_magic_1','hunting_strike','longsword_guard','longsword_wind_path','escort_protect','longsword_cut']) {
    const action = {actionId,name:'원문'};
    assert.match(localizedActionName(action,'en'),/^[A-Za-z ]+$/);
    assert.equal(localizedActionName(action,'ko'),'원문');
  }
  assert.equal(localizedActionName({actionId:'unknown',name:'원문'},'en'),'원문');
});

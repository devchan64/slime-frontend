import {readFileSync} from 'node:fs';
import {parsePack,formatMessage} from '../src/i18n/catalog.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const { outputFiles } = await build({entryPoints:['src/client/skillText.ts'],bundle:true,write:false,format:'esm',platform:'node'});
const { displayPowerMultiplier, formatSkillRangeText, localizedSkill, skillDefenseModifier, trainedActionPower } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
const base = {id:'new_skill',name:'새 지식',description:'설명',icon:'◇'};
test('새 지식도 서버 번역을 선택하며 이전 정의는 원문을 보존한다', () => {
 const definition = {...base,translations:{ko:{name:'새 지식',description:'설명'},en:{name:'New skill',description:'Description'}}};
 assert.equal(localizedSkill(definition,'en').name,'New skill');
 assert.equal(localizedSkill(definition,'ko').name,'새 지식');
 assert.equal(localizedSkill(base,'en'),base);
 assert.equal(definition.name,'새 지식');
});
test('불완전한 번역은 원문으로 숨기지 않고 거절한다', () => {
 for (const translations of [null,{}, {en:{name:'X',description:'Y'}}, {ko:{name:'X',description:'Y'},en:{name:' ',description:'Y'}}])
  assert.throws(() => localizedSkill({...base,translations},'en'));
});

test('확정 액션 안내는 보존하고 잘못된 레벨·비용·장비·중복은 거절한다', () => {
 const currentActionDefinition={actionId:'longsword_crushing_cut',name:'분쇄 베기',requiredLevel:6,apCost:10,powerBasisPoints:32500,requiredEquipment:'longsword'};
 assert.deepEqual(localizedSkill({...base,actions:[currentActionDefinition]},'ko').actions,[currentActionDefinition]);
 for(const currentInvalidActions of [null,{},[{...currentActionDefinition,apCost:0}],[{...currentActionDefinition,requiredLevel:true}],
   [{...currentActionDefinition,powerBasisPoints:NaN}],[{...currentActionDefinition,requiredEquipment:'unknown'}],
   [currentActionDefinition,currentActionDefinition]])
   assert.throws(()=>localizedSkill({...base,actions:currentInvalidActions},'ko'));
});

test('마법·회복의 사거리와 장비 없는 정의를 읽고 불완전한 효과를 거절한다',()=>{
 const currentActionDefinition={actionId:'healing_weave',name:'상처 엮기',requiredLevel:1,apCost:4,powerBasisPoints:20000,requiredEquipment:null,effect:'healing',minimumRange:0,maximumRange:2,drainBasisPoints:0,requiresFeedingAnatomy:false};
 assert.equal(localizedSkill({...base,actions:[currentActionDefinition]},'ko').actions[0].effect,'healing');
 for(const currentInvalidFields of [{effect:'unknown'},{minimumRange:3},{maximumRange:undefined},{drainBasisPoints:10001},{requiresFeedingAnatomy:1}])
  assert.throws(()=>localizedSkill({...base,actions:[{...currentActionDefinition,...currentInvalidFields}]},'ko'));
});

test('구형 장비 분류는 읽되 서버 동작 ID는 보존한다',()=>{
 const previousActionDefinition={actionId:'two_hand_cut',name:'베기',requiredLevel:1,apCost:3,powerBasisPoints:11000,requiredEquipment:'two_handed_sword'};
 const previousSkillDefinition={...base,id:'two_handed_swordsmanship',actions:[previousActionDefinition]};
 assert.equal(localizedSkill(previousSkillDefinition,'ko').actions[0].actionId,'two_hand_cut');
});

test('방어력 반영률은 현재 응답을 우선하고 누락된 이전 틈새 찌르기만 절반으로 처리한다', () => {
  const oldThrustAction = {actionId: 'longsword_gap_thrust'};
  assert.deepEqual(skillDefenseModifier(oldThrustAction), {message: 'player.actionDefensePenetration', percent: 50});
  assert.equal(skillDefenseModifier({...oldThrustAction, defenseBasisPoints: 10000}), null);
  assert.equal(skillDefenseModifier({actionId: 'sample'}), null);
  for (const [defenseBasisPoints, expectedDefensePenetration] of [[0, 100], [2500, 75], [9999, 0.01]]) {
    assert.deepEqual(skillDefenseModifier({actionId: 'sample', defenseBasisPoints}),
      {message: 'player.actionDefensePenetration', percent: expectedDefensePenetration});
  }
  assert.deepEqual(skillDefenseModifier({actionId: 'sample', defenseBasisPoints: 12500}),
    {message: 'player.actionDefenseRate', percent: 125});
  for (const invalidDefenseRate of [-1, 0.1, null, true, NaN])
    assert.throws(() => skillDefenseModifier({...oldThrustAction, defenseBasisPoints: invalidDefenseRate}));
});

test('신체활동과 롱소드의 자기 방어 및 반격을 포함해 지식 목록을 읽는다', () => {
  const guard = {actionId:'physical_guard', name:'신체활동 방어', requiredLevel:1, apCost:1,
    powerBasisPoints:3000, requiredEquipment:null, effect:'skill_guard', minimumRange:0, maximumRange:0,
    drainBasisPoints:0, requiresFeedingAnatomy:false, growthBasisPoints:50, powerCapBasisPoints:4500};
  const swordGuard = {...guard, actionId:'longsword_guard', name:'롱소드 방어', requiredEquipment:'longsword',
    requiredLevel:2, powerBasisPoints:5000, powerCapBasisPoints:6500};
  const parry = {...swordGuard, actionId:'longsword_parry', name:'흘리기', effect:'sword_reaction',
    requiredLevel:6, apCost:3, minimumRange:1, maximumRange:1, powerBasisPoints:7500, powerCapBasisPoints:undefined};
  const point = {...parry, actionId:'longsword_point', name:'검끝 겨누기', requiredLevel:16, apCost:4, powerBasisPoints:9000};
  for (const actions of [[guard], [swordGuard, parry, point]]) {
    assert.deepEqual(localizedSkill({...base, actions}, 'ko').actions, actions);
  }
  for (const action of [{...guard, maximumRange:1}, {...guard, minimumRange:undefined},
      {...parry, minimumRange:0, maximumRange:0}, {...guard, effect:'physical_damage'}]) {
    assert.throws(() => localizedSkill({...base, actions:[action]}, 'ko'), /지식 효과 정의/);
  }
});

test('흘리기 위력은 성장량을 누적하고 만분율 미만을 버린다', () => {
  const parry = {requiredLevel:6, powerBasisPoints:6750, growthBasisPoints:67.5};
  assert.deepEqual([5, 6, 7, 8, 16].map(level => trainedActionPower(parry, level)),
    [6750, 6750, 6817, 6885, 7425]);
});

for (const [locale,expected] of [['ko',['사거리 1칸','사거리 2칸','사거리 1~3칸']],['en',['Range 1 cell','Range 2 cells','Range 1–3 cells']]]) {
  test('고정 사거리 단수·복수와 범위 번역 '+locale, () => {
    const playerLanguagePack = parsePack(readFileSync('src/i18n/locales/'+locale+'/player.yaml','utf8'),locale);
    const translateSkillRange = (key,values) => formatMessage(playerLanguagePack[key.split('.')[1]],values);
    assert.deepEqual([[1,1],[2,2],[1,3]].map(([min,max])=>formatSkillRangeText(min,max,translateSkillRange)),expected);
  });
}

test('웅크리기와 이탈은 자신을 대상으로 하는 사거리 0 동작이다', () => {
  for (const effect of ['crouch', 'retreat']) {
    const action = {actionId:effect, name:effect, effect, requiredLevel:1, apCost:2,
      minimumRange:0, maximumRange:0, requiredEquipment:null, powerBasisPoints:1,
      drainBasisPoints:0, requiresFeedingAnatomy:false};
    assert.doesNotThrow(() => localizedSkill({...base,actions:[action]},'ko'));
    assert.throws(() => localizedSkill({...base,actions:[{...action,maximumRange:1}]},'ko'));
  }
});

test('몸통박치기의 최소 공격력 가산치는 양의 정수만 표시한다', () => {
  const action = {actionId:'body_check', name:'몸통박치기', requiredLevel:1, apCost:4,
    powerBasisPoints:12000, requiredEquipment:null, minimumAttackBonus:1};
  assert.deepEqual(localizedSkill({...base, actions:[action]}, 'ko').actions, [action]);
  for (const minimumAttackBonus of [0, -1, 1.5, null]) {
    assert.throws(() => localizedSkill({...base, actions:[{...action, minimumAttackBonus}]}, 'ko'));
  }
});

test('지식 카드와 성장 아이콘은 같은 지식을 참조하고 액션은 개별 그림을 쓴다', async()=>{
  const {build}=await import('esbuild');
  const bundle=await build({entryPoints:['src/ui/playerGrowthIcons.ts'],bundle:true,write:false,format:'esm'});
  const {knowledgeIcons,actionIcons,cardKnowledge}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
  assert.equal(new Set(knowledgeIcons.values()).size,32);
  assert.equal(new Set(actionIcons.values()).size,30);
  assert.equal(new Set(cardKnowledge.values()).size,32);
  for (const id of cardKnowledge.values()) assert.ok(knowledgeIcons.has(id));
  assert.equal(cardKnowledge.get('fire-magic-card'),'thermal_studies');
});

test('베기 성장 배율은 전투 수치를 유지하고 표시만 반올림한다',()=>{
  const cut={requiredLevel:1,powerBasisPoints:9900,growthBasisPoints:99};
  assert.equal(trainedActionPower(cut,2),9999);
  assert.deepEqual([1,2,3].map(level=>displayPowerMultiplier(trainedActionPower(cut,level))),['0.99','≈1','≈1.01']);
  assert.equal(displayPowerMultiplier(1),'0.0001');
});

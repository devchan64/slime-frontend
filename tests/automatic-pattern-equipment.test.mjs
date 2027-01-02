import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const {outputFiles} = await build({
  entryPoints: ['src/ui/AutomaticBattlePatternPanel.tsx'],
  bundle: true, write: false, format: 'esm', platform: 'node', jsx: 'automatic', jsxImportSource: 'preact',
  plugins: [{name: 'pattern-view', setup(builder) {
    builder.onResolve({filter: /^(preact\/hooks|\.\.\/i18n)$/}, args => ({path: args.path, namespace: 'view'}));
    builder.onLoad({filter: /.*/, namespace: 'view'}, () => ({contents: `
      export const useLayoutEffect = () => {};
      export const useRef = current => ({current});
      export const useState = initial => [typeof initial === 'function' ? initial() : initial, () => {}];
      export const useTranslation = () => ({t: (key, params) => params?.number ? key + "#" + params.number : key});
    `}));
  }}],
});
const {AutomaticBattlePatternPanel} = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);

function patternView(action, actionId, equipped, earlierRules = [], longswordEquipped = false) {
  const skill = {id: 'longsword_technique', actions: [{actionId: 'cut', name: '베기', requiredLevel: 1}]};
  const panel = AutomaticBattlePatternPanel({
    currentPlayerState: {
      skills: {[skill.id]: 1}, skillDefinitions: {[skill.id]: skill}, battleActionLoadout: equipped, longswordEquipped,
    },
    initialDraftRules: [...earlierRules, {condition: 'ALWAYS', action, actionId}, {condition: 'ALWAYS', action: 'END_TURN'}],
    currentActionsDisabled: false,
  });
  return JSON.stringify(panel);
}

test('장착한 베기를 규칙에 선택한 경우에만 롱소드 장비 조건을 안내한다', () => {
  const requirement = /player\.slottedSwordRequirement/;
  const slash = patternView('SKILL', 'cut', ['cut']);
  assert.match(slash, requirement);
  assert.doesNotMatch(patternView('SKILL', 'cut', ['cut'], [], true), requirement);
  assert.doesNotMatch(slash, /battle\.patternMissingSkill/);
  assert.doesNotMatch(patternView('ATTACK', null, ['cut']), requirement);
  const removed = patternView('SKILL', 'cut', []);
  assert.match(removed, /battle\.patternMissingSkill/);
  assert.doesNotMatch(removed, requirement);
});

test('접근 누락과 무조건 종료 뒤의 실행 불가능한 규칙을 구분한다', () => {
  assert.match(patternView('ATTACK', null, []), /battle\.patternStationary/);
  assert.match(patternView('END_TURN', null, []), /battle\.patternEndOnly/);
  const approach = {condition: 'ALWAYS', action: 'APPROACH'};
  const end = {condition: 'ALWAYS', action: 'END_TURN'};
  const blocked = patternView('ATTACK', null, [], [approach, end]);
  assert.match(blocked, /battle\.patternEarlyEnd#2/);
  assert.doesNotMatch(blocked, /battle\.patternStationary/);
  const conditional = {...end, condition: 'SELF_HP', hpPercent: 10};
  const valid = patternView('ATTACK', null, [], [conditional, approach]);
  assert.doesNotMatch(valid, /battle\.pattern(EarlyEnd|EndOnly|Stationary)/);
});

test('접근 경고는 규칙을 자동으로 추가하거나 저장을 차단하지 않는다', () => {
  const rules = [
    {condition: 'ALWAYS', action: 'ATTACK'},
    {condition: 'ALWAYS', action: 'END_TURN'},
  ];
  const requests = [];
  const panel = AutomaticBattlePatternPanel({
    currentPlayerState: {skills: {}},
    initialDraftRules: rules,
    currentActionsDisabled: false,
    submitPatternCommand: (path, body) => requests.push({path, body}),
  });
  function findSaveButton(node) {
    if (Array.isArray(node)) return node.map(findSaveButton).find(Boolean);
    if (!node?.props) return;
    if (node.type === 'button' && node.props.children === 'battle.patternSave') return node;
    return findSaveButton(node.props.children);
  }
  const save = findSaveButton(panel);
  assert.equal(save.props.disabled, false);
  assert.equal(requests.length, 0);
  save.props.onClick();
  assert.deepEqual(requests, [{
    path: '/v2/players/me/automatic-pattern',
    body: {pattern: {version: 1, rules}},
  }]);
});

test('접근만 하는 패턴과 지식 실패 시 일반 공격이 없는 패턴을 구분한다', () => {
  const approach = {condition:'ALWAYS', action:'APPROACH'};
  const attack = {condition:'ALWAYS', action:'ATTACK'};
  const slash = {condition:'ALWAYS', action:'SKILL', actionId:'cut'};
  assert.match(patternView('APPROACH', null, []), /battle\.patternMoveOnly/);
  assert.match(patternView('APPROACH', null, ['cut'], [slash]), /battle\.patternSkillFallback/);
  assert.doesNotMatch(patternView('APPROACH', null, ['cut'], [slash, attack]), /battle\.pattern(SkillFallback|MoveOnly)/);
  const stopped = patternView('SKILL', 'cut', ['cut'], [approach, {condition:'ALWAYS',action:'END_TURN'}]);
  assert.match(stopped, /battle\.patternEarlyEnd/);
  assert.doesNotMatch(stopped, /battle\.patternSkillFallback/);
});

test('방어와 접근만 있는 패턴은 공격 부재를 먼저 알리고 반격과 구분한다', () => {
  const guard = {condition:'ALWAYS', action:'SKILL', actionId:'longsword_guard'};
  const warning = /battle\.patternGuardOnly/;
  for (const id of ['longsword_guard','physical_guard']) {
    const view = patternView('SKILL', id, [id]);
    assert.match(view, warning);
    assert.doesNotMatch(view, /battle\.patternStationary/);
  }
  assert.match(patternView('APPROACH', null, [], [guard]), warning);
  assert.doesNotMatch(patternView('ATTACK', null, [], [guard]), warning);
  assert.doesNotMatch(patternView('SKILL', 'longsword_parry', [], [guard]), warning);
  assert.doesNotMatch(patternView('SKILL', 'cut', ['cut'], [guard]), warning);
  assert.match(patternView('SKILL', guard.actionId, [], [{condition:'ALWAYS',action:'END_TURN'}]), /battle\.patternEarlyEnd/);
});

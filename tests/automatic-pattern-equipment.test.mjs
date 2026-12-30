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
      export const useTranslation = () => ({t: key => key});
    `}));
  }}],
});
const {AutomaticBattlePatternPanel} = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);

function patternView(action, actionId, equipped) {
  const skill = {id: 'longsword_technique', actions: [{actionId: 'cut', name: '베기', requiredLevel: 1}]};
  const panel = AutomaticBattlePatternPanel({
    currentPlayerState: {
      skills: {[skill.id]: 1}, skillDefinitions: {[skill.id]: skill}, battleActionLoadout: equipped,
    },
    initialDraftRules: [{condition: 'ALWAYS', action, actionId}, {condition: 'ALWAYS', action: 'END_TURN'}],
    currentActionsDisabled: false,
  });
  return JSON.stringify(panel);
}

test('장착한 베기를 규칙에 선택한 경우에만 롱소드 장비 조건을 안내한다', () => {
  const requirement = /player\.slottedSwordRequirement/;
  const slash = patternView('SKILL', 'cut', ['cut']);
  assert.match(slash, requirement);
  assert.doesNotMatch(slash, /battle\.patternMissingSkill/);
  assert.doesNotMatch(patternView('ATTACK', null, ['cut']), requirement);
  const removed = patternView('SKILL', 'cut', []);
  assert.match(removed, /battle\.patternMissingSkill/);
  assert.doesNotMatch(removed, requirement);
});

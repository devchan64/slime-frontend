import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const {outputFiles} = await build({
  entryPoints: ['src/ui/BattleActionLoadout.tsx'],
  bundle: true, write: false, format: 'esm', platform: 'node', jsx: 'automatic', jsxImportSource: 'preact',
  plugins: [{name: 'loadout-view', setup(builder) {
    builder.onResolve({filter: /^(preact\/hooks|\.\.\/i18n|\.\.\/client\/skillText)$/}, args => ({path: args.path, namespace: 'view'}));
    builder.onLoad({filter: /.*/, namespace: 'view'}, () => ({contents: `
      let draft = null;
      export const useState = () => [draft, value => {draft = value}];
      export const localizedSkill = skill => skill;
      export const useTranslation = () => ({t: (key, values) => values?.actions ?? key});
    `}));
  }}],
});
const {BattleActionLoadout} = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);

test('롱소드 액션을 저장한 상태에만 장착 관리를 열고 편집 중인 슬롯을 보호한다', () => {
  const skill = {id:'longsword_technique', actions:['cut','thrust'].map(actionId=>({actionId,name:actionId,requiredLevel:1}))};
  const me = {skills:{[skill.id]:1},skillDefinitions:{[skill.id]:skill},battleActionLoadout:['cut']};
  let opened = 0;
  const render = () => BattleActionLoadout({me,limit:10,openEquipment:()=>opened++});
  const link = panel => panel.props.children.find(child=>child?.props?.class==='ui-button-row')?.props.children[1];
  link(render()).props.onClick();
  assert.equal(opened,1);
  const choices = render().props.children.find(child=>child?.props?.class==='action-choices');
  choices.props.children[1].props.onClick();
  assert.ok(!link(render()));
  const summary = () => render().props.children.find(child=>child?.props?.class==='action-draft')?.props.children;
  const toggle = actionId => render().props.children.find(child=>child?.props?.class==='action-choices').props.children.find(button=>button.key===actionId).props.onClick();
  assert.equal(summary(),'cut → thrust');
  toggle('cut');
  assert.equal(summary(),'thrust');
  toggle('thrust');
  assert.equal(summary(),'player.pendingEmptyLoadout');
  render().props.children.find(child=>child?.type==='footer').props.children[0].props.onClick();
  assert.equal(summary(),undefined);
  assert.equal(link(render()).props.children,'player.checkWeapon');
});

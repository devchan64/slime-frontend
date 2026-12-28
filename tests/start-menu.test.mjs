import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const bundle = await build({
  entryPoints: ['src/ui/StartMenu.tsx'], bundle: true, write: false, format: 'esm',
  jsx: 'automatic', jsxImportSource: 'preact',
  plugins: [{name: 'menu-fixtures', setup(builder) {
    builder.onResolve({filter: /^(preact\/hooks|\.\.\/i18n)$/}, ({path}) => ({path, namespace: 'fixture'}));
    builder.onLoad({filter: /.*/, namespace: 'fixture'}, () => ({contents: `
      export const useTranslation = () => ({t: key => key});
      export const useState = value => globalThis.menuState(value);
    `}));
  }}],
});
const {StartMenu} = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));

function buttons(node) {
  if (Array.isArray(node)) return node.flatMap(buttons);
  if (!node?.props) return [];
  return node.type === 'button' ? [node.props] : buttons(node.props.children);
}

function setup(me = {}, client = {}) {
  const state = [];
  let cursor;
  globalThis.menuState = initial => {
    const index = cursor++;
    return [state[index] ?? initial, value => {state[index] = value;}];
  };
  return () => {
    cursor = 0;
    return StartMenu({me, client, disabled: false, settings: 'controls', children: 'player'});
  };
}

test('시작 메뉴에서 오픈월드는 잠기고 설정에서 돌아올 수 있다', () => {
  const render = setup();
  const home = buttons(render());
  assert.equal(home.length, 3);
  assert.equal(home[1].disabled, true);
  assert.equal(home[1].onClick, undefined);
  home[2].onClick();
  assert.match(JSON.stringify(render()), /controls/);
  buttons(render())[0].onClick();
  assert.equal(buttons(render()).length, 3);
});

test('여섯 명 중 가람만 기존 플레이어 화면을 열고 돌아온다', async () => {
  const render = setup({achievementSeasonId: 'initial'});
  buttons(render())[0].onClick();
  const roster = buttons(render());
  assert.equal(roster.length, 7);
  assert.equal(roster[0].children, 'player.garamStory');
  assert.ok(roster.slice(1, 6).every(button => button.disabled && !button.onClick));
  await roster[0].onClick();
  assert.equal(render().props.children[1], 'player');
  buttons(render())[0].onClick();
  assert.equal(buttons(render()).length, 7);
});

test('월드 세션에서 가람 전환에 실패하면 플레이어 화면을 열지 않는다', async () => {
  const calls = [];
  const render = setup({playMode: 'WORLD_STORY'}, {
    async switchStoryCharacter(...args) {calls.push(args); throw new Error();}
  });
  buttons(render())[0].onClick();
  await buttons(render())[0].onClick();
  assert.deepEqual(calls, [['initial', 'SEASON']]);
  assert.match(JSON.stringify(render()), /player.storyError/);
  assert.equal(buttons(render()).length, 7);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';

// 실제 버튼 처리기를 호출하고 네트워크와 훅 저장소만 대체한다.
async function loadCommunityWorld() {
  const {outputFiles} = await build({
    entryPoints: ['src/ui/CommunityWorld.tsx'], bundle: true, write: false, platform: 'node', format: 'esm',
    jsx: 'automatic', jsxImportSource: 'preact',
    plugins: [{name: 'world-hooks', setup(moduleBuildContext) {
      moduleBuildContext.onResolve({filter: /^preact\/hooks$/}, () => ({path: 'hooks', namespace: 'mock'}));
      moduleBuildContext.onLoad({filter: /.*/, namespace: 'mock'}, () => ({
        contents: 'export const useState = init => globalThis.takeWorldState(init), useEffect = () => {};',
      }));
    }}],
  });
  return import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
}

function collectWorldNodes(currentWorldNode) {
  if (Array.isArray(currentWorldNode)) return currentWorldNode.flatMap(collectWorldNodes);
  if (!currentWorldNode?.props) return [];
  return [currentWorldNode, ...collectWorldNodes(currentWorldNode.props.children)];
}

async function prepareExplorationSession(testRunContext) {
  const {CommunityWorld} = await loadCommunityWorld();
  const initialWorldState = {
    channel: 'sample', coins: 0, revision: 1, map: {columns: 3, rows: 3, blocked: []},
    position: {column: 0, row: 0}, encounter: {name: 'enemy', position: {column: 2, row: 2}, remaining: 1},
    pendingExploration: null,
  };
  const worldHookStates = ['token', initialWorldState];
  let nextHookIndex = 0;
  globalThis.takeWorldState = initialHookValue => {
    const currentHookIndex = nextHookIndex++;
    if (currentHookIndex >= worldHookStates.length) worldHookStates.push(initialHookValue);
    return [worldHookStates[currentHookIndex], nextHookValue => { worldHookStates[currentHookIndex] = nextHookValue; }];
  };
  testRunContext.after(() => { delete globalThis.takeWorldState; });
  function renderWorldNodes() {
    nextHookIndex = 0;
    return collectWorldNodes(CommunityWorld());
  }
  function clickWorldButton(worldButtonLabel) {
    const selectedWorldButton = renderWorldNodes().find(node => node.type === 'button'
      && [node.props.children].flat().join('') === worldButtonLabel);
    assert.ok(selectedWorldButton && !selectedWorldButton.props.disabled);
    return selectedWorldButton.props.onClick();
  }
  return {clickWorldButton, renderWorldNodes, initialWorldState};
}

test('응답 유실 후 이동으로 정산 상태를 읽어도 최초 탐사를 재조회한다', async testRunContext => {
  const {clickWorldButton, renderWorldNodes, initialWorldState} = await prepareExplorationSession(testRunContext);
  const submittedExplorationCommands = [];
  testRunContext.mock.method(globalThis, 'fetch', async (worldRequestPath, worldRequestOptions) => {
    if (worldRequestPath === '/v1/community/move') return Response.json({}, {status: 409});
    if (worldRequestPath === '/v1/community/world') return Response.json({...initialWorldState, revision: 2, coins: 10});
    assert.equal(worldRequestPath, '/v1/community/explorations');
    const currentExplorationCommand = JSON.parse(worldRequestOptions.body);
    submittedExplorationCommands.push(currentExplorationCommand);
    if (submittedExplorationCommands.length === 1) throw new TypeError('접수 응답 유실');
    return Response.json({requestId: currentExplorationCommand.requestId, settled: true, reward: 10});
  });
  await clickWorldButton('탐사하기');
  await clickWorldButton('동쪽 이동');
  await clickWorldButton('탐사하기');
  assert.deepEqual(submittedExplorationCommands[1], submittedExplorationCommands[0]);
  assert.equal(renderWorldNodes().find(node => node.props.role === 'status').props.children, '탐사 완료 · 10코인 획득');
  await clickWorldButton('탐사하기');
  assert.notEqual(submittedExplorationCommands[2].requestId, submittedExplorationCommands[0].requestId);
  assert.equal(submittedExplorationCommands[2].revision, 2);
});

test('접수가 거절되면 새 리비전으로 다시 시작하고 접수 후 조회 실패에는 원래 요청을 유지한다', async testRunContext => {
  const {clickWorldButton, initialWorldState} = await prepareExplorationSession(testRunContext);
  const submittedExplorationCommands = [];
  let worldReadCount = 0;
  testRunContext.mock.method(globalThis, 'fetch', async (worldRequestPath, worldRequestOptions) => {
    if (worldRequestPath === '/v1/community/world') {
      worldReadCount++;
      if (worldReadCount === 2) return Response.json({}, {status: 409});
      return Response.json({...initialWorldState, revision: 4});
    }
    const currentExplorationCommand = JSON.parse(worldRequestOptions.body);
    submittedExplorationCommands.push(currentExplorationCommand);
    if (submittedExplorationCommands.length === 1) return Response.json({}, {status: 409});
    return Response.json({requestId: currentExplorationCommand.requestId, reward: 5, settled: true});
  });
  await clickWorldButton('탐사하기');
  await clickWorldButton('탐사하기');
  await clickWorldButton('탐사하기');
  assert.equal(submittedExplorationCommands.length, 3);
  assert.notEqual(submittedExplorationCommands[0].requestId, submittedExplorationCommands[1].requestId);
  assert.equal(submittedExplorationCommands[1].revision, 4);
  assert.deepEqual(submittedExplorationCommands[2], submittedExplorationCommands[1]);
});

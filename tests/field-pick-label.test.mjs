import assert from 'node:assert/strict';
import {test} from 'node:test';
import {build} from 'esbuild';

const {outputFiles} = await build({
  entryPoints: ['src/client/fieldTarget.ts'], platform: 'node', format: 'esm', bundle: true, write: false,
});
const {fieldPickButtonLabel, sharedMonsterCoordinates, readFieldPickTargets} =
  await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

for (const name of ['등성이 멧돼지', 'Ridge Boar']) {
  test(name + ' 동명 후보만 바로가기와 같은 좌표를 표시한다', () => {
    const first = {id: 'monster:a', name, position: {column: 9, row: 8}};
    const second = {id: 'monster:b', name, position: {column: 7, row: 10}};
    const candidates = [first, second];
    assert.equal(sharedMonsterCoordinates(first, candidates), '(9, 8)');
    assert.equal(fieldPickButtonLabel(first, candidates), name + ' · (9, 8)');
    assert.equal(fieldPickButtonLabel(second, candidates), name + ' · (7, 10)');
    assert.equal(fieldPickButtonLabel(first, [first]), name);
    assert.equal(fieldPickButtonLabel(first, [first, {...second, name: 'Slime'}]), name);
    const member = {...second, id: 'member:b'};
    assert.equal(fieldPickButtonLabel(first, [first, member]), name);
    assert.equal(fieldPickButtonLabel(member, [...candidates, member]), name);
  });
}

test('같은 칸의 동명 개체는 표시 순번이 바뀌어도 ID와 선택 위치를 보존한다', () => {
  const position = {column: 8, row: 1};
  const monsters = ['a', 'b'].map(id => ({id, position, name: '고목 거인'}));
  const selectedMonsterKey = 'monster:a';
  for (const order of [monsters, [...monsters].reverse()]) {
    const candidates = readFieldPickTargets({monsters: order, members: [], map: {}}, monster => monster.name);
    assert.deepEqual(candidates.map(target => fieldPickButtonLabel(target, candidates)),
      ['고목 거인 · (8, 1) #1', '고목 거인 · (8, 1) #2']);
    assert.equal(candidates.find(target => target.id === selectedMonsterKey).position, position);
    assert.deepEqual(candidates.map(target => target.id), order.map(monster => 'monster:' + monster.id));
  }
});

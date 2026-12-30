import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const battleNoticeBundle = await build({
  entryPoints: ['src/client/battleSwingNotice.ts'], bundle: true, write: false, format: 'esm', platform: 'node',
});
const battleNoticeSource = Buffer.from(battleNoticeBundle.outputFiles[0].text).toString('base64');
const {battleSwingNotice} = await import(`data:text/javascript;base64,${battleNoticeSource}`);

test('같은 예고는 순서와 무관하게 묶고 이동 후 현재 칸을 다시 판정한다', () => {
  const a = {column: 8, row: 8};
  const b = {column: 6, row: 7};
  const units = [
    {name: '왼쪽', dangerCells: [a, b]},
    {name: '중심', dangerCells: [b, a]},
    {name: '오른쪽', dangerCells: [a]},
    {name: '파괴됨', hp: 0, dangerCells: [a]},
  ];
  const {groups, count} = battleSwingNotice(units, a);
  assert.deepEqual([...groups.values()], [['왼쪽', '중심'], ['오른쪽']]);
  assert.equal(count, 3);
  assert.equal(battleSwingNotice(units, b).count, 2);
  assert.equal(battleSwingNotice(units, {column: 8, row: 7}).count, 0);
  assert.equal(battleSwingNotice([]).groups.size, 0);
});

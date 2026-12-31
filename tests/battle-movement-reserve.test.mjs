import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const result = await build({entryPoints:['src/client/movementReserve.ts'], bundle:true, write:false, format:'esm'});
const {reserveColors, reserveBands} = await import('data:text/javascript;base64,' +
  Buffer.from(result.outputFiles[0].contents).toString('base64'));

test('주 렌더러와 전술 레이어가 같은 네 구간을 쓰고 구형·중단 경로는 제외한다', () => {
  const moves = ['both','attack','conditional','low',undefined,'unknown'].map((apReserve, column) =>
    ({position:{column,row:0},apReserve}));
  moves.push({position:{column:6,row:0},apReserve:'both',maxReachableSteps:2});
  const key = p => p.column;
  const colors = reserveColors({tactics:{moves}},key);
  assert.deepEqual([...colors.keys()],[0,1,2,3]);
  assert.equal(new Set(colors.values()).size,4);
  assert.equal(reserveColors(undefined,key).size,0);
  for (const [column,color] of colors)
    assert.equal(color,reserveBands[moves[column].apReserve].color);
});

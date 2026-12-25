import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const {outputFiles} = await build({
  stdin: {resolveDir: process.cwd(), contents: `
    export * from '@slime/engine/battle/boardContact';
    export {rotatedSurface} from '@slime/engine/camera/rotation';
    export {project} from './src/game/terrain/elevation';
  `},
  bundle: true, write: false, format: 'esm', platform: 'node',
});
const {drawBoardContact, isBoardEdge, rotatedSurface, project} =
  await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));

test('네 방향 모두 판 끝에서만 외곽선을 완화한다', () => {
  for (let turn = 0; turn < 4; turn++) {
    const surface = rotatedSurface({columns: 7, rows: 3}, turn);
    const edges = (column, row) => [0,1,2,3].filter(edge => isBoardEdge({column,row},surface,edge));
    assert.deepEqual(edges(0,0), [0,3]);
    assert.deepEqual(edges(surface.columns-1,surface.rows-1), [1,2]);
    assert.deepEqual(edges(1,1), []);
  }
});

test('회전한 직사각형 판 밑면에 그림자가 정렬되고 외곽으로 옅어진다', () => {
  for (let turn = 0; turn < 4; turn++) {
    const surface = rotatedSurface({columns: 7, rows: 3}, turn);
    const first = project({column:0,row:0},surface);
    const last = project({column:surface.columns-1,row:surface.rows-1},surface);
    const layers = [];
    drawBoardContact({
      fillStyle(_,alpha) {this.alpha = alpha; return this;},
      fillPoints(points,closed) {assert.ok(closed); layers.push({points,alpha:this.alpha});},
    },surface);
    assert.equal(layers.length, 7*4 + 1);
    const outlines = [];
    let opacity = 0;
    for (let band=0; band<8; band++) {
      opacity += (1-opacity)*(band+1)*0.014;
      const parts = layers.slice(band*4,band*4+4);
      for (const part of parts) assert.ok(Math.abs(part.alpha-opacity)<1e-10);
      const points = band===7 ? parts[0].points : parts.map(part=>part.points[0]);
      outlines.push(points);
      assert.equal(points[0].x,first.x);
      assert.equal(points[2].x,last.x);
      assert.ok(points[0].y < first.y && points[2].y > last.y);
      if (band) assert.equal(outlines[band-1][1].x-points[1].x,4);
    }
    // 각 사다리꼴은 이웃한 두 윤곽의 대응 변을 빈틈과 중복 없이 잇는다.
    for(let band=0;band<7;band++){
      for(let edge=0;edge<4;edge++){
        const next=(edge+1)%4;
        const outer=outlines[band],inner=outlines[band+1];
        assert.deepEqual(layers[band*4+edge].points,[outer[edge],outer[next],inner[next],inner[edge]]);
      }
    }
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const bundle = await build({entryPoints:['src/ui/speakerPortrait.ts'],bundle:true,write:false,format:'esm'});
const {clearBlackBackdrop} = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));

function portrait(rows) {
  const data = new Uint8ClampedArray(rows.flat().flatMap(value => [value,value,value,255]));
  return {width:rows[0].length, height:rows.length, data};
}

test('검은 바탕만 걷어내고 얼굴 안쪽의 검은 선과 하단 어깨를 보존한다', () => {
  const image = portrait([[0,1,0,2,0],[0,90,90,90,0],[0,90,0,90,0],[70,70,70,70,70]]);
  assert.equal(clearBlackBackdrop(image),true);
  assert.deepEqual([...image.data].filter((_,i)=>i%4===3),[
    0,0,0,0,0, 0,255,255,255,0, 0,255,255,255,0, 255,255,255,255,255,
  ]);
});

test('이미 밝은 배경의 초상화에는 검은색 제거를 적용하지 않는다', () => {
  const image = portrait([[240,0,240],[0,0,0]]);
  const before = image.data.slice();
  assert.equal(clearBlackBackdrop(image),false);
  assert.deepEqual(image.data,before);
});

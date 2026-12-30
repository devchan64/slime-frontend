import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const {outputFiles} = await build({entryPoints:['src/game/terrain/battleRoadEdges.ts'], bundle:true, write:false, format:'esm'});
const {battleRoadEdges, roadCoverage} = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const identity = cell => cell;
const field = {
  id:'mist-lake-field-11', columns:3, rows:3,
  cells:Array.from({length:9}, (_,i)=>({column:i%3,row:Math.floor(i/3),terrain:i===4?'dirt-road':'grass'})),
  groundOverrides:[{position:{column:1,row:0},textureKey:'dirt-road'}]
};

test('덧씌운 길과 실제 지형을 화면 회전에 맞춰 연결하고 원본은 보존한다',()=>{
  const original = structuredClone(field);
  const edges = battleRoadEdges(field,identity);
  assert.equal(edges(1,1).mask, 18);
  assert.equal(edges(1,0).mask, 146);
  assert.equal(battleRoadEdges(field,({column,row})=>({column:2-row,row:column}))(1,1).mask,48);
  assert.deepEqual(field,original);
});

test('모든 평지에서 도로를 잇고 고도·장식·제3 재질이 있으면 일반 혼합에 맡긴다',()=>{
  assert.equal(battleRoadEdges({...field,id:'new-field'},identity)(1,1).mask,18);
  for (const patch of [{elevations:[[1]]},
    {ramps:[{}]}, {elevationTiles:[{}]}, {groundDecals:[{}]},
    {groundOverrides:[{position:{column:1,row:0},textureKey:'boulder'}]}]) {
    assert.equal(battleRoadEdges({...field,...patch},identity),undefined);
  }
  const dry = {...field,id:'dry-creek-field-4',cells:field.cells.map(c=>({...c,terrain:c.terrain==='grass'?'dry-soil-branches':c.terrain}))};
  assert.equal(battleRoadEdges(dry,identity)(1,1).background,'terrain-source-dry-soil-branches');
});

test('모든 인접 마스크에서 공유 경계의 농도가 일치하고 직선 폭을 보존한다',()=>{
  for (let mask=0; mask<512; mask++) {
    for (let i=0;i<=8;i++) {
      const t=i/8;
      assert.equal(roadCoverage(mask,1,t),roadCoverage((mask>>1)&0b011011011,0,t));
      assert.equal(roadCoverage(mask,t,1),roadCoverage(mask>>3,t,0));
      assert.equal(roadCoverage(0b011011011,1,t),.5);
    }
  }
});

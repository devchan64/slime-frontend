import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const bundle=await build({entryPoints:['src/game/terrain/cityDetails.ts'],bundle:true,write:false,platform:'node',format:'esm'});
const details=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const port={id:'waterknot',terrainCodes:{h:'shallow-water',w:'water',q:'deep-water',g:'grass',r:'reed-bed'}};
const pass={id:'potpass',elevations:[[0,4,0],[1,3,2],[2,2,2]]};
const cell=(column,row)=>({column,row});

test('수심 혼합은 물매듭의 수면에 한정하고 원래 지형 코드를 보존한다',()=>{
  assert.deepEqual(details.waterSurface(port).terrainCodes,{h:'shallow-water',w:'water',q:'deep-water'});
  assert.equal(port.terrainCodes.r,'reed-bed');
  assert.equal(details.waterSurface(pass),undefined);
});
test('두 텃밭의 흙에만 두둑을 두고 남서쪽 가운데 통로를 비운다',()=>{
  const bed=(x,y)=>details.gardenBed(port,cell(x,y),'dry-soil-branches');
  assert.ok(bed(7,16) && bed(4,24) && bed(8,25));
  assert.equal(bed(6,24),undefined);
  assert.equal(details.gardenBed(port,cell(7,16),'paving'),undefined);
});
test('남북 경사면의 방향을 구분하고 절벽과 비포장면을 제외한다',()=>{
  assert.equal(details.stairDirection(pass,cell(0,1),'paving'),1);
  assert.equal(details.stairDirection(pass,cell(1,1),'stone'),-1);
  assert.equal(details.stairDirection(pass,cell(2,1),'stone'),0);
  assert.equal(details.stairDirection(pass,cell(0,1),'grass'),0);
});
test('서로 어긋난 두 담이 모두 존재할 때만 마감돌을 그린다',()=>{
  for(const [row,direction] of [[11,1],[14,-1]]){
    const walls=[cell(20,row-direction),cell(23,row)].map(position=>({position,textureKey:'field-dry-wall-v1'}));
    assert.equal(details.wallReturn(pass,cell(23,row),walls),direction);
    assert.equal(details.wallReturn(pass,cell(23,row),walls.slice(1)),0);
  }
});

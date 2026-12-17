import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const {outputFiles:currentCompiledFiles}=await build({entryPoints:['src/game/terrain/buildingDisplaySize.ts'],bundle:true,write:false,platform:'node',format:'esm'});
const {buildingViewCorners,calculateBuildingDisplaySize}=await import('data:text/javascript;base64,'+Buffer.from(currentCompiledFiles[0].text).toString('base64'));
test('건물 크기 보정은 기존 비율을 기본값으로 유지하고 각 축을 독립적으로 변경한다',()=>{
 assert.deepEqual(calculateBuildingDisplaySize(400,512,256),{width:400,height:200});
 assert.deepEqual(calculateBuildingDisplaySize(400,512,256,10,-15),{width:410,height:185});
 assert.throws(()=>calculateBuildingDisplaySize(400,512,256,0,-200),/양수/);
 assert.throws(()=>calculateBuildingDisplaySize(400,512,256,Infinity,0),/입력/);
});
test('네 방향에서 건물 전면은 그림자 중심 아래에 있고 폭은 점유 두 축의 합이다',()=>{
 for(const [width,height] of [[2,2],[2,3]])for(let rotation=0;rotation<4;rotation++){
  const corners=buildingViewCorners({column:4,row:6},width,height,rotation);
  function project({column,row}){
   let x=column-3.5-width/2,y=row-5.5-height/2;
   for(let turn=0;turn<rotation;turn++)[x,y]=[-y,x];
   return {x:x-y,y:x+y};
  }
  assert.equal(project(corners.right).x-project(corners.left).x,width+height);
  assert.equal(project(corners.front).y,(width+height)/2);
  assert.equal(project(corners.back).y,-(width+height)/2);
 }
});

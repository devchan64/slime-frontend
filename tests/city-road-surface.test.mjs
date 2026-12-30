import {gameSurfacePolicy} from '../packages/field-renderer/surface-policy.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readRoadSurfaceVertexHeight,buildSurfaceCliffs,FIELD_RENDER_METRICS} from '../packages/field-surface/field-surface.mjs';
import {buildFieldCellGeometry} from '../packages/field-renderer/field-renderer.mjs';
const currentRoadSurface={...gameSurfacePolicy({id:'saltford'}),columns:3,rows:4,terrainRows:['ppp','ppp','ppp','ppp'],terrainCodes:{p:'paving'},elevations:[[3,3,3],[2,2,2],[1,1,1],[0,0,0]]};
test('소금여울 3칸 운송로의 경사에 원래 높이 차의 37.5%를 남긴다',()=>{
 for(let currentColumnIndex=0;currentColumnIndex<3;currentColumnIndex++){
  const currentUpperCell={column:currentColumnIndex,row:1},currentLowerCell={column:currentColumnIndex,row:2};
  assert.equal(readRoadSurfaceVertexHeight(currentUpperCell,.5,.5,currentRoadSurface),1.6875);
  assert.equal(readRoadSurfaceVertexHeight(currentLowerCell,.5,-.5,currentRoadSurface),1.3125);
 }
 assert.equal(buildSurfaceCliffs({column:1,row:1},currentRoadSurface,FIELD_RENDER_METRICS).length,1);
 assert.deepEqual(currentRoadSurface.elevations,[[3,3,3],[2,2,2],[1,1,1],[0,0,0]]);
});
test('지도 ID와 무관하게 도시와 일반 지면 모두 한 단을 잇고 절벽은 보존한다',()=>{
 for(const id of ['iseulon','new-field']){
  const surface={...currentRoadSurface,...gameSurfacePolicy({id}),terrainCodes:{p:'stone'}};
  assert.equal(readRoadSurfaceVertexHeight({column:1,row:1},.5,.5,surface),1.6875);
  assert.equal(buildSurfaceCliffs({column:1,row:1},surface,FIELD_RENDER_METRICS).length,1);
  surface.elevations=[[3,3,3],[2,2,2],[0,0,0],[0,0,0]];
  assert.equal(buildSurfaceCliffs({column:1,row:1},surface,FIELD_RENDER_METRICS).length,1);
 }
});
test('회전된 경사 지형도 유한한 메시와 기저 벽면을 만든다',()=>{
 for(let currentRotationIndex=0;currentRotationIndex<4;currentRotationIndex++){
  const currentCellFaces=buildFieldCellGeometry({column:1,row:1},currentRoadSurface,{...FIELD_RENDER_METRICS,rotation:currentRotationIndex});
  assert.ok(currentCellFaces.every(currentFaceRecord=>currentFaceRecord.points.every(currentPointValue=>Number.isFinite(currentPointValue.x)&&Number.isFinite(currentPointValue.y))));
 }
 assert.ok(buildSurfaceCliffs({column:2,row:3},currentRoadSurface,FIELD_RENDER_METRICS).length>0);
});

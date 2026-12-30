import {DEFAULT_TERRAIN_RELIEF, TERRAIN_EDGE_PROFILES} from '@slime/engine/surface';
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
test('도시·야외·전장과 신규 맵은 엔진의 단차·모서리·그림자·재질 설정을 공유한다',()=>{
 const sharedRelief=currentRoadSurface.terrainRelief;
 for(const map of [{id:'iseulon'},{id:'root-trail'},{id:'root-trail-field-1'},{}]){
  assert.equal(gameSurfacePolicy(map).terrainRelief,sharedRelief);
 }
 for(const [parameter,expected] of Object.entries(DEFAULT_TERRAIN_RELIEF)){
  assert.equal(sharedRelief[parameter],expected,parameter);
 }
 for(const material of ['moss','dew','reed-bed','upland-rock-grass']){
  assert.equal(sharedRelief.edgeMaterials[material],TERRAIN_EDGE_PROFILES.grass,material);
 }
 assert.equal(sharedRelief.edgeMaterials.paving,TERRAIN_EDGE_PROFILES.stone);
 assert.equal(sharedRelief.defaultEdge,TERRAIN_EDGE_PROFILES.earth);
});

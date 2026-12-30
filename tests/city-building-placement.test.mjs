import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const placementModuleBundle = await build({
  entryPoints:['src/game/terrain/cityBuildingPlacement.ts'],bundle:true,write:false,platform:'node',format:'esm',
});
const {cityBuildingProjection} = await import('data:text/javascript;base64,' +
  Buffer.from(placementModuleBundle.outputFiles[0].text).toString('base64'));

test('반대 시점에서 시장 진열대와 여관 지붕을 분리해도 입구와 점유 영역은 유지한다',()=>{
  const projectTerrainPosition = ({column,row}) => ({x:(row-column)*40,y:-(column+row)*20});
  const projectedBuildingPoints = [];
  for (const [cityBuildingId,originColumnIndex,originRowIndex,buildingEntranceCell] of [
    ['windknot-market',11,16,{column:13,row:20}],['windknot-inn',3,14,{column:7,row:16}],
  ]) {
    const buildingOriginCell = {column:originColumnIndex,row:originRowIndex};
    const currentCityBuilding = Object.freeze({id:cityBuildingId,origin:buildingOriginCell,entrance:buildingEntranceCell});
    for (const currentMapRotation of [0,1,2,3]) {
      const projectBuildingPosition = cityBuildingProjection(currentCityBuilding,currentMapRotation,projectTerrainPosition);
      assert.deepEqual(projectBuildingPosition({...buildingEntranceCell}),projectTerrainPosition(buildingEntranceCell));
      if (currentMapRotation !== 2) {
        assert.equal(projectBuildingPosition,projectTerrainPosition);
        continue;
      }
      const projectedBuildingOrigin = projectBuildingPosition(buildingOriginCell);
      const projectedBuildingCorner = projectBuildingPosition({column:originColumnIndex-.5,row:originRowIndex-.5});
      assert.deepEqual(projectedBuildingCorner,{x:projectedBuildingOrigin.x,y:projectedBuildingOrigin.y+20});
      projectedBuildingPoints.push(projectedBuildingOrigin);
    }
  }
  const [marketDisplayPoint,innDisplayPoint] = projectedBuildingPoints;
  // 두 그림의 불투명 외곽이 분리되는 최소 간격을 화면 픽셀로 검증한다.
  assert.ok(innDisplayPoint.x-marketDisplayPoint.x >= 295);
  assert.ok(innDisplayPoint.y-marketDisplayPoint.y >= 272);
  assert.equal(cityBuildingProjection({id:'another-market'},2,projectTerrainPosition),projectTerrainPosition);
});

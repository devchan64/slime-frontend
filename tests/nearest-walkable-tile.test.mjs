import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const currentBundle = await build({entryPoints:['src/game/terrain/nearestWalkableTile.ts'],bundle:true,write:false,platform:'node',format:'esm'});
const {findNearestWalkableTile} = await import(`data:text/javascript;base64,${Buffer.from(currentBundle.outputFiles[0].text).toString('base64')}`);
test('클릭 좌표에서 가장 가까운 이동 가능 타일을 선택한다',()=>{
 const currentSurface={columns:4,rows:3,blocked:[{column:1,row:1},{column:2,row:1}]};
 const projectTilePosition=currentTilePosition=>({x:currentTilePosition.column*10,y:currentTilePosition.row*10});
 assert.deepEqual(findNearestWalkableTile({x:11,y:10},currentSurface,projectTilePosition),{column:1,row:0});
 assert.deepEqual(findNearestWalkableTile({x:29,y:10},currentSurface,projectTilePosition),{column:3,row:1});
 assert.equal(findNearestWalkableTile({x:0,y:0},{columns:1,rows:1,blocked:[{column:0,row:0}]},projectTilePosition),null);
});

const selectedSurfaceCell = {column:2, row:2};
const neighboringTilePosition = {column:3, row:2};
const interiorSidePoint = {x:27, y:6};
const sampleCitySurface = {safeTown:true, columns:5, rows:5, blocked:[], buildings:[], connections:[]};

function projectSampleTile({column, row}) {
  return {x:(column-row)*40, y:(column+row-4)*20};
}

function selectSampleSurface(currentMapSurface, currentClickPoint = interiorSidePoint) {
  return findNearestWalkableTile(currentClickPoint, currentMapSurface, projectSampleTile, selectedSurfaceCell);
}

test('평지 내부에서는 누른 칸을 선택하고 정확한 경계와 바깥은 기존 중심 거리 판정을 유지한다', () => {
  assert.deepEqual(selectSampleSurface(sampleCitySurface), selectedSurfaceCell);
  for (const currentClickOffset of [28 - 1e-10, 28, 29]) {
    assert.deepEqual(selectSampleSurface(sampleCitySurface, {x:currentClickOffset, y:6}), neighboringTilePosition);
  }
  assert.deepEqual(findNearestWalkableTile(interiorSidePoint, sampleCitySurface, projectSampleTile), neighboringTilePosition);
  assert.deepEqual(selectSampleSurface({...sampleCitySurface, safeTown:false}), neighboringTilePosition);
});

test('차단 지면은 가장 가까운 통행 칸으로 대체하고 여관과 출구의 양방향 선택을 보존한다', () => {
  assert.deepEqual(selectSampleSurface({...sampleCitySurface, blocked:[selectedSurfaceCell]}), neighboringTilePosition);
  for (const currentEntrancePosition of [selectedSurfaceCell, neighboringTilePosition]) {
    const sampleInnBuilding = {facilityKind:'inn', entrance:currentEntrancePosition};
    assert.deepEqual(selectSampleSurface({...sampleCitySurface, buildings:[sampleInnBuilding]}), neighboringTilePosition);
    assert.deepEqual(selectSampleSurface({...sampleCitySurface, connections:[currentEntrancePosition]}), neighboringTilePosition);
  }
});

test('높이가 다른 두 칸과 대각선 급단차 근처는 표면 우선 보정을 적용하지 않는다', () => {
  const sampleTerrainHeights = Array.from({length:5}, () => Array(5).fill(0));
  const elevatedCitySurface = {...sampleCitySurface, elevations:sampleTerrainHeights};
  sampleTerrainHeights[2][3] = 1;
  assert.deepEqual(selectSampleSurface(elevatedCitySurface), neighboringTilePosition);
  sampleTerrainHeights[2][3] = 0;
  sampleTerrainHeights[1][1] = 2;
  assert.deepEqual(selectSampleSurface(elevatedCitySurface), neighboringTilePosition);
  sampleTerrainHeights[1][1] = 1;
  assert.deepEqual(selectSampleSurface(elevatedCitySurface), selectedSurfaceCell);
});

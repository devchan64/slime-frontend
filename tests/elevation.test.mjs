import {prepareBattlefieldPreviewData} from '../scripts/battlefield-preview-data.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {readFile} from 'node:fs/promises';
const moduleAt=async path=>{
 const {outputFiles}=await build({entryPoints:[path],bundle:true,write:false,format:'esm',platform:'node'});
 return import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
};
const {project,pickSurface,canStep,cliffFaces}=await moduleAt('src/game/terrain/elevation.ts');
const {fieldRoute}=await moduleAt('src/ui/fieldNavigation.ts');
const {buildMeadowRoad}=await moduleAt('src/game/terrain/meadow.ts');
const fixtures=JSON.parse(await readFile(prepareBattlefieldPreviewData(),'utf8'));
const {elevationRange}=await moduleAt('@slime/engine/camera/viewport');
for(const state of fixtures)test(`${state.battle.field.name}: 지면 선택과 계단 경로`,()=>{
 const d=state.battle.field;
 for(const cell of d.cells){
   const p=project(cell,d),picked=pickSurface(p.x,p.y,d,elevationRange(d));
   // 지면 중심이 앞쪽 절벽에 가려질 수는 있지만 다른 뒤쪽 지면을 선택하면 안 된다.
   if(picked)assert.ok(picked.column+picked.row>=cell.column+cell.row);
 }
 for(const edge of d.ramps){assert.ok(canStep(edge.start,edge.end,d));assert.ok(canStep(edge.end,edge.start,d));}
 for(const move of state.battle.tactics.moves){
   let p=state.battle.units.find(u=>u.id===state.me.id).position;
   for(const q of move.path){assert.ok(canStep(p,q,d));p=q;}
 }
});
test('절벽 옆 칸으로 바로 건너가지 않고 명시적인 계단으로 우회한다',()=>{
 const map={columns:5,rows:5,blocked:[],elevations:Array.from({length:5},()=>[0,0,1,1,1]),ramps:[{start:{column:1,row:4},end:{column:2,row:4}}]};
 const start={column:1,row:1},end={column:2,row:1};
 assert.equal(canStep(start,end,map),false);
 const route=fieldRoute(start,end,map);assert.equal(route.length,7);
 let previous=start;for(const cell of route){assert.ok(canStep(previous,cell,map));previous=cell;}
 const top=project(end,map);assert.deepEqual(pickSurface(top.x,top.y,map,elevationRange(map)),end);
 const front={column:4,row:4};const face=cliffFaces(front,map)[0];
 const center=face.reduce((s,p)=>({x:s.x+p.x/4,y:s.y+p.y/4}),{x:0,y:0});
 assert.equal(pickSurface(center.x,center.y,map,elevationRange(map)),null);
});
test('필드 세 길은 높이가 다른 지면에서도 모든 목적지에 이어진다',()=>{
 const map=fixtures[0].map,road=buildMeadowRoad(map);
 for(const gate of map.connections){
   assert.ok(road.has(`${gate.column},${gate.row}`));
   assert.ok(fieldRoute(map.startPoint,gate,map));
 }
});
test('고도 없는 기존 평면 지면 선택과 이동을 유지한다',()=>{
 const d={columns:12,rows:10};const p={column:5,row:4};const s=project(p,d);
 assert.deepEqual(pickSurface(s.x,s.y,d,elevationRange(d)),p);assert.ok(canStep(p,{column:6,row:4},d));
});


test('새 이동 규칙은 상하 한 단계만 허용하며 과거 연결로 두 단계를 우회하지 않는다',()=>{
 const currentMapSurface={columns:5,rows:5,terrainMovementVersion:2,elevations:Array.from({length:5},()=>[0,1,2,0,0]),ramps:[{start:{column:2,row:1},end:{column:3,row:1}}]};
 for(const [currentStartColumn,currentEndColumn,currentAllowedValue] of [[0,1,true],[1,0,true],[1,2,true],[2,1,true],[2,3,false],[3,2,false],[0,2,false]])assert.equal(canStep({column:currentStartColumn,row:1},{column:currentEndColumn,row:1},currentMapSurface),currentAllowedValue);
 assert.equal(canStep({column:0,row:1},{column:1,row:1},{...currentMapSurface,terrainMovementVersion:1}),false);
 const currentLowerPoint=project({column:0,row:1},currentMapSurface),currentUpperPoint=project({column:1,row:1},currentMapSurface);
 // 공통 80×40 타일과 높이 단계 10: 인접 중심의 화면 높이 차이는 10이다.
 assert.equal(currentUpperPoint.y-currentLowerPoint.y,10);
});

{
 const currentMapSurface={columns:5,rows:4,terrainMovementVersion:2,objects:[{position:{column:1,row:1},groundFootprintColumns:3,groundFootprintRows:2}]};
 const currentStartPosition={column:2,row:1},currentEndPosition={column:2,row:2};
 assert.equal(canStep(currentStartPosition,currentEndPosition,currentMapSurface),false);
 assert.equal(canStep(currentEndPosition,currentStartPosition,currentMapSurface),false);
 assert.equal(canStep({column:1,row:1},currentStartPosition,currentMapSurface),true);
 assert.equal(canStep({column:1,row:2},currentEndPosition,currentMapSurface),true);
}

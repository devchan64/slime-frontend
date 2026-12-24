import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles}=await build({stdin:{contents:`export * from '@slime/engine/camera/rotation'; export {canStep} from './src/game/terrain/elevation';`,resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
const {rotatedSurface,toView,canStep}=await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);

for(const kind of ['stairs','ladder']){
 test(`이전 ${kind} 연결은 네 시점에서 통행을 보존하고 표시용 계단은 생성하지 않는다`,()=>{
  const start={column:0,row:0},end={column:1,row:0};
  const map={columns:2,rows:1,elevations:[[0,1]],terrainMovementVersion:1,
   ramps:[{id:'old',kind,asset:kind==='stairs'?'stone-stairs':'timber-ladder',start,end}]};
  if(kind==='stairs')map.elevationTiles=[{id:'old',kind,asset:'stone-step-tile',cell:end,lower:start}];
  const original=structuredClone(map);
  for(let rotation=0;rotation<4;rotation++){
   const view=rotatedSurface(map,rotation);
   const from=toView(start,map,rotation),to=toView(end,map,rotation);
   assert.deepEqual(view.elevationTiles,[]);
   assert.equal(canStep(from,to,view),true);
   assert.equal(canStep(to,from,view),true);
   assert.equal(canStep(from,to,{...view,ramps:[]}),false);
   assert.equal(canStep(from,to,{...view,ramps:[],terrainMovementVersion:2}),true);
  }
  assert.deepEqual(map,original);
 });
}

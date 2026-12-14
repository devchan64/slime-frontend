import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const result=await build({entryPoints:['src/game/battle/actionLayout.ts'],bundle:true,write:false,platform:'node',format:'esm'});
const {calculateBattleViewport}=await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
test('소형 중형 대형의 배경과 몸체 크기 기준이 같다',()=>{
 const views=[0.5,1,1.5].map(size=>calculateBattleViewport(720,360,size,0.32,0.64));
 assert.deepEqual(views,[views[0],views[0],views[0]]);
 assert.equal(views[0].baseHeight,115.2);
 assert.equal(views[0].ground,230.4);
 assert.equal(views[0].backgroundHeight,216);
});

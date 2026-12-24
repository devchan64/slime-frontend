import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const result=await build({entryPoints:['@slime/engine/battle/actionLayout'],bundle:true,write:false,platform:'node',format:'esm'});
const {calculateBattleViewport}=await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
test('소형부터 초대형까지 초대형 기준으로 같은 화면 구도를 쓴다',()=>{
 const views=[0.5,1,1.5,2].map(size=>calculateBattleViewport(720,360,size,2/3,5/6));
 assert.deepEqual(views,[views[0],views[0],views[0],views[0]]);
 assert.equal(views[0].baseHeight,72);
 assert.equal(views[3].baseHeight*2,144);
 assert.equal(views[0].ground,252);
 assert.equal(views[0].backgroundHeight,216);
 assert.equal(views[0].ground,72+216*5/6);
 assert.equal(views[0].ground-views[3].baseHeight*2,108);
});

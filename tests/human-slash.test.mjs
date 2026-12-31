import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const bundle=await build({entryPoints:['src/game/animation/humanSlash.ts'],bundle:true,write:false,format:'esm',platform:'browser',loader:{'.yaml':'text'},define:{'import.meta.url':JSON.stringify('file:///sprite-test.ts')}});
const {HUMAN_SLASH_ASSET,queueHumanSlashAsset,updateHumanSlashFrame}=await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
test('베기 이미지를 전투에서 불러오고 8프레임의 앵커와 신체 크기를 적용한다',()=>{
 const data=HUMAN_SLASH_ASSET.animation.data;
 assert.equal(data.frames.length,8);
 assert.equal(data.clips[0].frames.reduce((ms,f)=>ms+f.durationMs,0),1333);
 assert.deepEqual(data.markers,[{clipId:'slash.down_right',frameIndex:5,type:'hit'}]);
 const queued=[]; const registered=new Set();
 const texture={getSourceImage:()=>({width:1504,height:768}),has:name=>registered.has(name),add(name){registered.add(name);return {};}};
 const scene={textures:{exists:()=>true,get:()=>texture},load:{image:(...args)=>queued.push(args[0])}};
 queueHumanSlashAsset({...scene,textures:{exists:()=>false}});
 assert.deepEqual(queued,[HUMAN_SLASH_ASSET.key,'player-push-kick-main','player-heavy-slash-main','player-rising-slash-main','player-thrust-main','player-strong-strike-main','player-parry-main','player-hurt-main']);
 const values=new Map([['actorDisplayHeight',80]]);
 const image={scene,scaleX:0.4,frame:{name:''},getData:key=>values.get(key),setData(key,value){values.set(key,value);return this;},setTexture(key,name){this.frame.name=name;return this;},setOrigin(x,y){this.originX=x;this.originY=y;return this;},setScale(scale){this.scaleX=scale;return this;}};
 for(const [elapsed,frameIndex] of [[0,0],[833,5],[1300,7]]){
  assert.equal(updateHumanSlashFrame(image,elapsed),true);
  assert.ok(image.frame.name.endsWith(`slash.${frameIndex}`));
  assert.equal(image.scaleX,80/249);
  assert.equal(image.originX,51/376); assert.equal(image.originY,382/384);
 }
 assert.equal(values.get('slashIdleScale'),0.4);
});

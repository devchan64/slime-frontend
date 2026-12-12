import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const bundle=await build({entryPoints:['src/game/animation/playerSlash.ts'],bundle:true,write:false,format:'esm',platform:'browser',loader:{'.yaml':'text'},define:{'import.meta.url':JSON.stringify('file:///sprite-test.ts')}});
const {PLAYER_SLASH_ASSET,queuePlayerSlashAsset,updatePlayerSlashFrame}=await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
test('베기 이미지를 전투에서 불러오고 32프레임의 앵커와 신체 크기를 적용한다',()=>{
 let queued; const registered=new Set();
 const texture={getSourceImage:()=>({width:1080,height:1792}),has:name=>registered.has(name),add(name){registered.add(name);return {};}};
 const scene={textures:{exists:()=>true,get:()=>texture},load:{image:(...args)=>queued=args}};
 queuePlayerSlashAsset({...scene,textures:{exists:()=>false}});
 assert.equal(queued[0],PLAYER_SLASH_ASSET.key);
 const values=new Map([['actorDisplayHeight',80]]);
 const image={scene,scaleX:0.4,frame:{name:''},getData:key=>values.get(key),setData(key,value){values.set(key,value);return this;},setTexture(key,name){this.frame.name=name;return this;},setOrigin(x,y){this.originX=x;this.originY=y;return this;},setScale(scale){this.scaleX=scale;return this;}};
 for(const [elapsed,frameIndex] of [[0,0],[1333,16],[2583,31]]){
  assert.equal(updatePlayerSlashFrame(image,elapsed),true);
  assert.ok(image.frame.name.endsWith(`slash.${frameIndex}`));
  assert.equal(image.scaleX,80/123);
  assert.equal(image.originX,115/270); assert.equal(image.originY,207/224);
 }
 assert.equal(values.get('slashIdleScale'),0.4);
});

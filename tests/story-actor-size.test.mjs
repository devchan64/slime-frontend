import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {readFileSync} from 'node:fs';

test('재사용한 동료 시트의 첫 프레임에도 발 위치와 배율을 적용한다',async()=>{
  const {outputFiles}=await build({entryPoints:['src/game/story-actors.ts'],bundle:true,write:false,format:'esm',
    define:{'import.meta.url':JSON.stringify(new URL('../src/game/story-actors.ts',import.meta.url).href)},
    banner:{js:`class Image {
      naturalWidth=2048; naturalHeight=3072; async decode(){}
    }
    const document={createElement:()=>({getContext:()=>({
      drawImage(){},getImageData:()=>({data:[]}),putImageData(){}
    })})};`}});
  const {loadStoryActors}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
  const drawStoryActor=await loadStoryActors(['라온','미레']);
  for(const [actorName,actorId] of [['라온','raon'],['미레','mire']]){
    const assetRoot=new URL('slime-assets/assets/characters/'+actorId+'/animations/field/field-v1.',new URL('../../',import.meta.url));
    const metadata=kind=>JSON.parse(readFileSync(new URL(assetRoot.href+kind+'.json'),'utf8'));
    const firstFrame=metadata('animation').frames[0];
    const image={frame:{name:firstFrame.frameId},flipX:false,scale:1,
      setData(){return this;},setFrame(name){this.frame={name};return this;},setFlipX(value){this.flipX=value;return this;},
      setOrigin(x,y){this.anchor=[x,y];return this;},setScale(value){this.scale=value;return this;},once(){}};
    const scene={textures:{exists:()=>true},add:{image:()=>image},events:{on(){}}};
    drawStoryActor(scene,{name:actorName,direction:'right'},0,0,160);
    assert.equal(image.scale,160/metadata('source').clips.idle.bodyHeight);
    assert.deepEqual(image.anchor,[firstFrame.anchor.x/firstFrame.rect.width,firstFrame.anchor.y/firstFrame.rect.height]);
  }
});

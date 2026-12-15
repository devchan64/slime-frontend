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

test('필드 시트는 잠금에 포함된 등록 자료 세 개를 모두 요구한다',async()=>{
  const {storyActorModule}=await import('../scripts/story-actor-catalog.mjs');
  const {parse}=await import('yaml');
  const {fileURLToPath}=await import('node:url');
  const root=fileURLToPath(new URL('../../slime-assets/',import.meta.url));
  const files=parse(readFileSync(new URL('../sprite-assets.lock.yaml',import.meta.url),'utf8')).files;
  assert.equal(storyActorModule(files,root),readFileSync(new URL('../src/game/story-actor-catalog.ts',import.meta.url),'utf8'));
  const one=files.filter(f=>f.source_path.includes('/mire/animations/field/'));
  assert.doesNotMatch(storyActorModule(one,root),/raon/);
  assert.throws(()=>storyActorModule(one.slice(1),root),/누락/);
});

test('유나는 투명 걷기 시트를 6fps로 사용하고 정지 시 첫 프레임을 표시한다',async()=>{
  const {outputFiles}=await build({entryPoints:['src/game/story-actors.ts'],bundle:true,write:false,format:'esm',
    define:{'import.meta.url':JSON.stringify(new URL('../src/game/story-actors.ts',import.meta.url).href)},
    banner:{js:`class Image { naturalWidth=2048; naturalHeight=3072; async decode(){} }
    const document={createElement:()=>({getContext:()=>({drawImage(){},getImageData(){throw Error('투명 시트의 색상을 변경하면 안 됩니다.')},putImageData(){}})})};`}});
  const {loadStoryActors,storyActorClips}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
  assert.deepEqual(storyActorClips['유나'],['idle','walk']);
  const draw=await loadStoryActors(['유나']);
  const image={frame:{name:''},flipX:false,setData(k,v){this[k]=v;return this;},getData(k){return this[k]},setFrame(name){this.frame={name};return this;},setFlipX(value){this.flipX=value;return this;},setOrigin(x,y){this.anchor=[x,y];return this;},setScale(value){this.scale=value;return this;},once(){}};
  const scene={textures:{exists:()=>true},add:{image:()=>image},events:{on(){}}};
  draw(scene,{name:'유나',clip:'idle'},0,0,80);
  assert.equal(image.frame.name,'idle.0');assert.equal(image.scale,80/656);
  image.applyStoryPose({name:'유나',clip:'walk',frameMs:500});
  assert.equal(image.frame.name,'walk.3');assert.equal(image.anchor[1],675/768);
});

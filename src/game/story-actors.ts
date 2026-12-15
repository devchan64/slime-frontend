import type Phaser from 'phaser';
import mire from '../../../slime-assets/assets/characters/mire/animations/field/field-v1.animation.json';
import raon from '../../../slime-assets/assets/characters/raon/animations/field/field-v1.animation.json';

import mireProfile from '../../../slime-assets/assets/characters/mire/animations/field/field-v1.source.json';
import raonProfile from '../../../slime-assets/assets/characters/raon/animations/field/field-v1.source.json';

const actors = [
  {meta:{...mire,...mireProfile},url:()=>new URL('../../../slime-assets/assets/characters/mire/animations/field/field-v1.png',import.meta.url).href},
  {meta:{...raon,...raonProfile},url:()=>new URL('../../../slime-assets/assets/characters/raon/animations/field/field-v1.png',import.meta.url).href},
];
const sheets = new Map<string, Promise<HTMLCanvasElement>>();
const definition = (name:string) => actors.find(({meta})=>meta.actorId===name||meta.displayName===name);
export const storyActorClips=Object.fromEntries(actors.flatMap(({meta})=>
  [meta.actorId,meta.displayName].map(name=>[name,Object.keys(meta.clips)])));
export type StoryActorPose = {name:string;direction?:string;clip?:string|null;frameMs?:number};

async function decodeSheet({meta,url}:typeof actors[number]){
  const source=new Image();
  source.src=url();
  await source.decode();
  if(source.naturalWidth!==meta.sheet.width||source.naturalHeight!==meta.sheet.height)throw Error(meta.animationId);
  const atlas=document.createElement('canvas');
  atlas.width=source.naturalWidth;
  atlas.height=source.naturalHeight;
  const context=atlas.getContext('2d',{willReadFrequently:true})!;
  context.drawImage(source,0,0);
  // The registered frames are unmodified RGB on white. Key once at upload, before filtering.
  const pixels=context.getImageData(0,0,atlas.width,atlas.height);
  const data=pixels.data;
  for(let i=0;i<data.length;i+=4){
    const low=Math.min(data[i],data[i+1],data[i+2]);
    if(low<=162)continue;
    const a=Math.max(0,(232-low)/70);
    data[i+3]=255*a;
    if(a>0)for(let c=i;c<i+3;c++)data[c]=255-(255-data[c])/a;
  }
  context.putImageData(pixels,0,0);
  return atlas;
}

export async function loadStoryActors(names:string[]){
  const ready=new Map<string,HTMLCanvasElement>();
  await Promise.all([...new Set(names)].map(async name=>{
    const entry=definition(name);
    if(!entry)return;
    const key=entry.meta.animationId;
    if(!sheets.has(key))sheets.set(key,decodeSheet(entry).catch(error=>{sheets.delete(key);throw error;}));
    ready.set(key,await sheets.get(key)!);
  }));
  return function drawStoryActor(scene:Phaser.Scene,pose:StoryActorPose,x:number,y:number,height:number){
    const meta=definition(pose.name)?.meta;
    if(!meta)return null;
    const source=ready.get(meta.animationId);
    if(!source)throw Error(meta.animationId);
    const key=meta.animationId+'.'+meta.version;
    if(!scene.textures.exists(key)){
      const texture=scene.textures.addCanvas(key,source);
      if(!texture)throw Error(key);
      for(const {frameId,rect} of meta.frames)texture.add(frameId,0,rect.x,rect.y,rect.width,rect.height);
    }
    const image=scene.add.image(x,y,key).setData('fieldActorVisibility',true);
    const clips={idle:meta.frames.filter(f=>f.frameId.startsWith('idle.')),walk:meta.frames.filter(f=>f.frameId.startsWith('walk.'))};
    // Phaser는 재사용하는 시트의 첫 프레임을 미리 선택해도 앵커와 배율은 초기값이다.
    let initialPoseApplied=false;
    const applyPose=(current:StoryActorPose)=>{
      const clip=current.clip==='walk'?'walk':'idle';
      const frames=clips[clip],profile=meta.clips[clip];
      const frame=frames[Math.floor((current.frameMs??0)*profile.fps/1000)%frames.length];
      const mirror=current.direction==='left'||current.direction?.endsWith('_left')===true;
      if(initialPoseApplied&&image.frame.name===frame.frameId&&mirror===image.flipX)return;
      const origin=frame.anchor.x/frame.rect.width;
      image.setFrame(frame.frameId).setFlipX(mirror)
        .setOrigin(mirror?1-origin:origin,frame.anchor.y/frame.rect.height).setScale(height/profile.bodyHeight);
      initialPoseApplied=true;
    }
    image.setData('applyStoryPose',applyPose);
    applyPose(pose);
    if(pose.clip!=='walk'){
      const tick=(time:number)=>{
        if(!image.getData('movingStoryActor'))applyPose({...pose,frameMs:time});
      };
      scene.events.on('update',tick);
      image.once('destroy',()=>scene.events.off('update',tick));
    }
    return image;
  };
}

import {retimeActorClip} from './animation/boardAnimation';
import {playActorSpriteFrame,selectActorSpriteAction} from './animation/actorSpriteEngine';
import {CellAnimation,validateCellAnimation} from './animation/cellAnimation';
import type Phaser from 'phaser';
import {actors} from './story-actor-catalog';

type StorySheetRecord = typeof actors[number]['sheets'][number];

function compileStorySheet(currentSheetRecord:StorySheetRecord){
  const originalSheetData=validateCellAnimation(currentSheetRecord.meta);
  const clipPlaybackProfiles:Record<string,{fps:number;bodyHeight:number}>={walk:currentSheetRecord.profiles.walk};
  if("idle" in currentSheetRecord.profiles && currentSheetRecord.profiles.idle)clipPlaybackProfiles.idle=currentSheetRecord.profiles.idle;
  const normalizedSheetClips=originalSheetData.clips.map(currentClipRecord=>
    retimeActorClip(currentClipRecord,clipPlaybackProfiles[currentClipRecord.action].fps));
  if(currentSheetRecord.idleFrame!==null){
    clipPlaybackProfiles.idle=clipPlaybackProfiles.walk;
    normalizedSheetClips.push({...normalizedSheetClips[0],action:'idle',clipId:'idle',loop:false,nextClipId:null,
      frames:[{frameId:originalSheetData.frames[currentSheetRecord.idleFrame].frameId,durationMs:1000}]});
  }
  const compiledSheetAnimation=new CellAnimation({...originalSheetData,clips:normalizedSheetClips});
  return {...currentSheetRecord,key:originalSheetData.animationId+'.'+originalSheetData.version,
    animation:compiledSheetAnimation,profiles:clipPlaybackProfiles};
}

const registeredStoryActors=actors.map(currentActorEntry=>{
  const registeredActorSheets=currentActorEntry.sheets.map(compileStorySheet);
  const registeredActorActions=new Map<string,ReturnType<typeof compileStorySheet>>();
  for(const currentActorSheet of registeredActorSheets)
    for(const currentActorClip of currentActorSheet.animation.data.clips)
      registeredActorActions.set(currentActorClip.action,currentActorSheet);
  const idleActorSheet=registeredActorActions.get('idle');
  if(!idleActorSheet)throw Error('필드 배우 대기 누락 '+currentActorEntry.actorId);
  return {...currentActorEntry,sheets:registeredActorSheets,actions:{idle:idleActorSheet,walk:registeredActorActions.get('walk')}};

});
export const storyActorNames=registeredStoryActors.map(currentActorEntry=>currentActorEntry.displayName);
const sheets = new Map<string, Promise<HTMLCanvasElement>>();
const definition = (name:string) => registeredStoryActors.find(currentActorEntry=>currentActorEntry.actorId===name||currentActorEntry.displayName===name);
export const storyActorClips=Object.fromEntries(registeredStoryActors.flatMap(currentActorEntry=>
  [currentActorEntry.actorId,currentActorEntry.displayName].map(currentActorName=>[currentActorName,['idle','walk'].filter(currentActionName=>currentActorEntry.actions[currentActionName as "idle"|"walk"]!==undefined)])));
export type StoryActorPose = {name:string;direction?:string;clip?:string|null;frameMs?:number};

async function decodeSheet({meta,url,transparent}:{meta:{sheet:{width:number;height:number};animationId:string};url:()=>string;transparent:boolean}){
  const source=new Image();
  source.src=url();
  await source.decode();
  if(source.naturalWidth!==meta.sheet.width||source.naturalHeight!==meta.sheet.height)throw Error(meta.animationId);
  const atlas=document.createElement('canvas');
  atlas.width=source.naturalWidth;
  atlas.height=source.naturalHeight;
  const context=atlas.getContext('2d',{willReadFrequently:true})!;
  context.drawImage(source,0,0);
  if(transparent)return atlas;
  // 흰 배경 원본은 필터링 전에 한 번만 투명 처리한다.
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
    await Promise.all(entry.sheets.map(async currentActorSheet=>{
      const selectedSheetKey=currentActorSheet.key;
      if(!sheets.has(selectedSheetKey))sheets.set(selectedSheetKey,decodeSheet(currentActorSheet).catch(currentLoadError=>{
        sheets.delete(selectedSheetKey);throw currentLoadError;
      }));
      ready.set(selectedSheetKey,await sheets.get(selectedSheetKey)!);
    }));
  }));
  return function drawStoryActor(scene:Phaser.Scene,pose:StoryActorPose,x:number,y:number,height:number){
    const entry=definition(pose.name);
    if(!entry)return null;
    for(const currentActorSheet of entry.sheets){
      const selectedSheetCanvas=ready.get(currentActorSheet.key);
      if(!selectedSheetCanvas)throw Error(currentActorSheet.key);
      if(!scene.textures.exists(currentActorSheet.key)&&!scene.textures.addCanvas(currentActorSheet.key,selectedSheetCanvas))
        throw Error(currentActorSheet.key);
    }
    const image=scene.add.image(x,y,entry.sheets[0].key).setData('fieldActorVisibility',true);
    const applyPose=(current:StoryActorPose)=>{
      const {sheet:selectedActorSheet,action:selectedActionName,time:selectedActionTime}=
        selectActorSpriteAction<ReturnType<typeof compileStorySheet>,'idle'|'walk'>(entry.actions,{
          walk:current.clip==='walk'?current.frameMs??0:undefined,idle:current.frameMs??0,
        });
      const selectedActionClip=selectedActorSheet.animation.data.clips.find(currentClipRecord=>currentClipRecord.action===selectedActionName)!;
      const actorFacesLeft=current.direction==='left'||current.direction?.endsWith('_left')===true;
      const mirrorActorSprite=actorFacesLeft!==selectedActionClip.direction.endsWith('_left');
      playActorSpriteFrame(image,selectedActorSheet,selectedActionTime,mirrorActorSprite,selectedActionClip.clipId);
      image.setFlipX(mirrorActorSprite).setScale(height/selectedActorSheet.profiles[selectedActionName].bodyHeight);
    };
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

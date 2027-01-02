import {BOARD_ANIMATION_FRAME_RATE,retimeActorClip} from './animation/boardAnimation';
import {playActorSpriteFrame,selectActorSpriteAction} from '@slime/engine/actor/actorSpriteEngine';
import {CellAnimation,validateCellAnimation,type CellClip} from './animation/cellAnimation';
import type Phaser from 'phaser';
import {actors} from './story-actor-catalog';
import {resolveActorDisplayHeight} from './animation/actorScale';

import {registeredMonsterSheets,registeredFieldUrls} from './animation/monster-field-catalog';
import {registeredMonsterSources} from './animation/monster-source-catalog';
import {GUILD_NOVICE_ROLE} from '../client/actorContract';
import {ACTOR_CLIP_ACTION} from './animation/clipContract';
import {STORY_ACTOR_DIRECTION} from '../client/story-playback.mjs';
const SERK_ACTOR_ID = 'serk';


// 세르크는 동료 명단에 넣지 않고 필드 원장의 왼쪽 방향 시트를 그대로 재생한다.
const serkStorySheets = (['idle','walk'] as const).map(currentActionName=>{
  const matchingFieldSheet = registeredMonsterSheets.find(
    currentSheetRecord=>currentSheetRecord.id===SERK_ACTOR_ID && currentSheetRecord.action===currentActionName);
  if(!matchingFieldSheet)throw Error('세르크 필드 동작 누락 '+currentActionName);
  const currentSourceProfile = registeredMonsterSources[`assets/sprites/monsters/registered/serk/${currentActionName}-v1/sheet.png`];
  return {...matchingFieldSheet, url:registeredFieldUrls[matchingFieldSheet.urlIndex], idleFrame:null, transparent:true,
    profiles:{[currentActionName]:{fps:BOARD_ANIMATION_FRAME_RATE,bodyHeight:currentSourceProfile.referenceBodyHeight}}};
});
const storyFieldActors = [...actors,{actorId:SERK_ACTOR_ID,displayName:'세르크',sheets:serkStorySheets}];
type StorySheetRecord = typeof storyFieldActors[number]['sheets'][number];

function compileStorySheet(currentSheetRecord:StorySheetRecord){
  const originalSheetData=validateCellAnimation(currentSheetRecord.meta);
  // 분리 시트에는 해당 동작만 등록된다. 실제 클립이 요구하는 프로필만 검증한다.
  const profiles: Partial<Record<string, {fps:number; bodyHeight:number}>> = {...currentSheetRecord.profiles};
  function profileFor(action:string) {
    const profile = profiles[action];
    const source = originalSheetData.animationId + '/' + action;
    if (!profile) throw Error('스토리 배우 재생 프로필 누락 ' + source);
    if (!Number.isSafeInteger(profile.fps) || profile.fps < 1 || profile.fps > 1000 ||
        !Number.isFinite(profile.bodyHeight) || profile.bodyHeight <= 0)
      throw Error('스토리 배우 재생 프로필 오류 ' + source);
    return profile;
  }
  const actions = new Map<string, {clip:CellClip; bodyHeight:number}>();
  const normalizedSheetClips = originalSheetData.clips.map(clip => {
    const profile = profileFor(clip.action);
    const timedClip = retimeActorClip(clip, profile.fps);
    // 같은 동작의 방향이 여럿이면 기존처럼 첫 클립을 기준으로 좌우 반전한다.
    if (!actions.has(clip.action)) actions.set(clip.action, {clip:timedClip, bodyHeight:profile.bodyHeight});
    return timedClip;
  });
  if(currentSheetRecord.idleFrame!==null){
    const walk = actions.get('walk');
    const frame = originalSheetData.frames[currentSheetRecord.idleFrame];
    if (!walk || !frame) throw Error('걷기 전용 배우 정지 프레임 오류 ' + originalSheetData.animationId);
    const idle = {...walk.clip, action:'idle', clipId:'idle', loop:false, nextClipId:null,
      frames:[{frameId:frame.frameId,durationMs:1000}]};
    normalizedSheetClips.push(idle);
    actions.set('idle', {clip:idle, bodyHeight:walk.bodyHeight});
  }
  const compiledSheetAnimation=new CellAnimation({...originalSheetData,clips:normalizedSheetClips});
  return {...currentSheetRecord,key:originalSheetData.animationId+'.'+originalSheetData.version,
    animation:compiledSheetAnimation,actions};
}

type StoryAction = {sheet:ReturnType<typeof compileStorySheet>; clip:CellClip; bodyHeight:number};

// 시트의 기존 배치명은 저장된 장면에서 계속 조회하고, 대사와 이름 목록에는 채택명을 쓴다.
const storyDisplayNames = new Map<string, string>([
  ['damho', '토빈'],
  ['doyun', '카일'],
  ['eungyeol', '키란'],
  ['goram', '볼커'],
  ['harin', '리네'],
  ['jiseo', '베라'],
  ['jiwan', '줄리안'],
  ['mugyeom', '브루노'],
  ['suan', '니카'],
  ['yeonsu', '샛별'],
]);
const registeredStoryActors=storyFieldActors.map(currentActorEntry=>{
  const registeredActorSheets=currentActorEntry.sheets.map(compileStorySheet);
  const registeredActorActions = new Map<string, StoryAction>();
  for (const sheet of registeredActorSheets) {
    for (const [action, binding] of sheet.actions) registeredActorActions.set(action, {sheet, ...binding});
  }
  const idleActorSheet=registeredActorActions.get('idle');
  if(!idleActorSheet)throw Error('필드 배우 대기 누락 '+currentActorEntry.actorId);
  const displayName = storyDisplayNames.get(currentActorEntry.actorId) ?? currentActorEntry.displayName;
  return {...currentActorEntry,displayName,castName:currentActorEntry.displayName,sheets:registeredActorSheets,actions:{idle:idleActorSheet,walk:registeredActorActions.get(ACTOR_CLIP_ACTION.walk),rest:registeredActorActions.get(ACTOR_CLIP_ACTION.rest)}};

});
const storyActorsById=new Map(registeredStoryActors.map(actor=>[actor.actorId,actor]));
const storyActorsByName=new Map(registeredStoryActors.flatMap(actor=>
  [actor.displayName, actor.castName].map(name=>[name, actor] as const)));
const companionActorIds=new Set(actors.map(actor=>actor.actorId));
// 저장된 편성 ID와 에셋 원장의 배우 ID가 다른 경우에만 조회할 때 변환한다.
const fieldActorAliases = new Map([
  ['guild:novice', 'guild-novice'],
  [GUILD_NOVICE_ROLE, 'guild-novice'],
  ['tessa', 'tesa'],
]);
const fieldActorId = (value:string) => fieldActorAliases.get(value) ?? value;
const definition=(value:string)=>storyActorsById.get(fieldActorId(value))??storyActorsByName.get(value);

// 명시된 배우 식별자만 변환한다. 플레이어 닉네임은 조회하지 않는다.
export function resolveStoryActorId(value?:string){
  return value && (definition(value)?.actorId ?? value);
}
export function companionMotion(actorNameOrId:string){
  const actor=definition(actorNameOrId);
  return actor && companionActorIds.has(actor.actorId) ? actor.actions : undefined;
}

export function renderCompanionMotion(image:Phaser.GameObjects.Image,
  actions:{idle:StoryAction;walk?:StoryAction},height:number,idle:number,walk?:number,facesLeft?:boolean){
  const {sheet:binding,time,action}=selectActorSpriteAction<StoryAction,'idle'|'walk'>(actions,{idle,walk});
  const {sheet,clip,bodyHeight}=binding;
  const mirror=facesLeft===undefined?image.flipX:facesLeft!==clip.direction.endsWith('_left');
  playActorSpriteFrame(image,sheet,time,mirror,clip.clipId);
  image.setFlipX(mirror).setScale(height/bodyHeight);
  return action;
}

export const storyActorNames=registeredStoryActors.map(currentActorEntry=>currentActorEntry.displayName);
const sheets = new Map<string, Promise<HTMLCanvasElement>>();
// 카메라에는 표시 이름이, 렌더러에는 원장 ID가 들어올 수 있다.
export function storyActorHeight(actorNameOrId:string, referenceBodyHeight:number) {
  const storyActorId = resolveStoryActorId(actorNameOrId);
  return resolveActorDisplayHeight(referenceBodyHeight, storyActorId);
}
export const storyActorClips=Object.fromEntries(registeredStoryActors.flatMap(currentActorEntry=>
  [currentActorEntry.actorId,currentActorEntry.displayName,currentActorEntry.castName].map(currentActorName=>[currentActorName,Object.entries(currentActorEntry.actions).filter(([,binding])=>binding!==undefined).map(([action])=>action)])));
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
    // 대기와 걷기의 셀 여백은 달라도 같은 신장과 프레임별 발 앵커를 사용한다.
    const fieldBodyHeight = storyActorHeight(entry.actorId,height);
    const applyPose=(current:StoryActorPose)=>{
      const elapsed=current.frameMs??0;
      const left=current.direction===STORY_ACTOR_DIRECTION.left||current.direction?.endsWith('_left')===true;
      if(current.clip===ACTOR_CLIP_ACTION.rest && entry.actions.rest){
        const {sheet,clip,bodyHeight}=entry.actions.rest;
        const mirror=left!==clip.direction.endsWith('_left');
        playActorSpriteFrame(image,sheet,elapsed,mirror,clip.clipId);
        image.setFlipX(mirror).setScale(fieldBodyHeight/bodyHeight);
        return;
      }
      renderCompanionMotion(image,entry.actions,fieldBodyHeight,elapsed,current.clip===ACTOR_CLIP_ACTION.walk?elapsed:undefined,left);
    };
    image.setData('applyStoryPose',applyPose);
    applyPose(pose);
    if(pose.clip!==ACTOR_CLIP_ACTION.walk){
      // 단발 휴식은 장면 전체 시간이 아닌 배우를 그린 시점부터 재생한다.
      const startedAt=pose.clip===ACTOR_CLIP_ACTION.rest ? scene.time.now : 0;
      const tick=(time:number)=>{
        const frameMs=pose.clip===ACTOR_CLIP_ACTION.rest ? (pose.frameMs??0)+Math.max(0,time-startedAt) : time;
        if(!image.getData('movingStoryActor'))applyPose({...pose,frameMs});
      };
      scene.events.on('update',tick);
      image.once('destroy',()=>scene.events.off('update',tick));
    }
    return image;
  };
}

export function mazeActorAction(name:string, clip:string) {
  const actions=definition(name)?.actions;
  if(clip===ACTOR_CLIP_ACTION.rest && actions?.rest)return actions.rest;
  return clip===ACTOR_CLIP_ACTION.walk ? actions?.walk : actions?.idle;
}

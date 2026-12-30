import {CONTACT_SHADOW_STOPS} from '@slime/engine/core';
import {placeSpectatorName, type Obstacle} from './namePlacement';
import type {State} from '../../client/types';
import {battleActionSheets,planActionSheets} from './actionSheets';
import {actionBackground,BATTLE_HEALING_SOURCE_URL,BATTLE_IMPACT_SOURCE_URL} from './actionEffects';
import {BATTLE_PRESENTATION_DEFINITION as settings} from './actionDefinitions';
import {transformSpriteHitPoint,advanceBattlePlayback,hasPresentationPlaybackCompleted,sampleBattleCombatant} from './actionTimeline';
import {resolveBattleSpriteShadow} from './battleShadow';
import {battleEffectFrame,guardDuration,guardFrame,calculateBattleComposition,selectBattleActorSheet} from '@slime/engine/battle/battleActorRenderer';
import {actorSize,ACTOR_SIZES} from '../terrain/sizes';
import {calculateBattleViewport,shouldMirrorPresentationActor} from '@slime/engine/battle/actionLayout';
import {readBattleSpriteGeometry} from '@slime/engine/battle/spriteGeometry';
import {battleCompanionId,spectatorActorKind} from './unitAppearance';
import {spectatorSpriteScale} from './spectatorSpriteScale';
import {publicHitResults,sceneReadiness} from './spectatorPlayback';
import {resolveStoryActorId} from '../story-actors';
import {battleMonsterKind,combatActorKind,combatSheetId} from '../animation/monsterProfiles';
import {BOARD_IDLE_ASSETS,type IdleActorKind} from '../animation/idleActors';
import {resolveActorDisplayHeight,spectatorCombatFrameHeight} from '../animation/actorScale';
import {resolveActorArtworkDirection} from '../animation/facing';
import {companionPresentationSheets} from '../animation/companionBattle';
import {HUMAN_READY_BODY_HEIGHT} from '../animation/humanReady';
import {humanAttackHeight} from '../animation/humanSlash';
import {frontDistances} from '../animation/ledger.generated';
import {hurtMarkerOffset} from '../animation/cellAnimation';
import {sampleActorSpriteFrame,type ActorSpriteSheet} from '@slime/engine/actor/actorSpriteEngine';
import {ACTOR_APPEARANCE_ID, BATTLE_UNIT_SIDE} from '../../client/actorContract';
import {ACTOR_CLIP_ACTION} from '../animation/clipContract';
import {BATTLE_HIT_OUTCOME, BATTLE_PRESENTATION_MOTION, isSpectatorMeleeMotion} from './motionContract';
const IMAGE_LOAD_WAITING = 'waiting';
const IMAGE_LOAD_FAILED = 'failed';


type Snapshot=NonNullable<State['spectating']>;
export type PublicPresentation=NonNullable<Snapshot['actions'][number]['presentation']>&{action:string};
type Sheet=ActorSpriteSheet & {url:string|(()=>string)};


export function createSpectatorRenderer(context:CanvasRenderingContext2D,mapId:string,load:(url:string)=>HTMLImageElement){
  const {width,height}=context.canvas;
  const {baseHeight,ground,backgroundHeight}=calculateBattleViewport(width,height,ACTOR_SIZES.huge.scale,settings.heightViewportRatio,settings.groundViewportRatio);
  const geometry=new Map<string,ReturnType<typeof readBattleSpriteGeometry>>();
  const imageFor=(sheet:Sheet)=>load(typeof sheet.url==='string'?sheet.url:sheet.url());
  function sheetGeometry(sheet:Sheet){
    if(!geometry.has(sheet.key))geometry.set(sheet.key,readBattleSpriteGeometry(imageFor(sheet),sheet.animation));
    return geometry.get(sheet.key)!;
  }
  const background=load(actionBackground(mapId).url);
  function participant(unit:Snapshot['units'][number],facesRight:boolean,scene?:PublicPresentation){
    const kind=battleMonsterKind(spectatorActorKind(unit));
    const combat=combatActorKind(kind);
    const actorKind=(Object.hasOwn(BOARD_IDLE_ASSETS,combat)?combat:'slime') as IdleActorKind;
    const companion=kind===ACTOR_APPEARANCE_ID.human?companionPresentationSheets(battleCompanionId(unit)):undefined;
    const sheetId=combatSheetId(actorKind,unit.sizeClass);
    const sheets=battleActionSheets(actorKind,companion,sheetId,scene && {action:scene.action,presentationMotion:scene.motion});
    const profileId=resolveStoryActorId(kind===ACTOR_APPEARANCE_ID.human?battleCompanionId(unit):kind);
    const defaultSizeRatio=actorSize(kind===ACTOR_APPEARANCE_ID.human?undefined:unit).scale;
    const mirror=shouldMirrorPresentationActor(companion?.idle.direction??resolveActorArtworkDirection(actorKind),facesRight);
    const idle=sheets.idle.animation.data;
    const scale=(action:'idle'|'attack'|'hurt',version:string,frameHeight:number)=>spectatorSpriteScale({
      kind,profileId,sheetId,defaultSizeRatio,readyVersion:idle.version,referenceHeight:baseHeight,frameHeight:spectatorCombatFrameHeight(sheetId,action,frameHeight),standingFrameHeight:idle.frames[0].rect.height,action,version,
      companionBodyHeight:action===ACTOR_CLIP_ACTION.hurt&&sheets.hurt&&'bodyHeight' in sheets.hurt?sheets.hurt.bodyHeight:companion?.[action]?.bodyHeight,
      humanIdleHeight:HUMAN_READY_BODY_HEIGHT,humanAttackHeight:humanAttackHeight(sheets.attack?.key),
    });
    function bounds(){
      const sheet=sheets.idle;
      return {side:unit.side,mirror,scale:scale('idle',idle.version,idle.frames[0].rect.height),
        geometries:sheetGeometry(sheet).values(),frontDistance:frontDistances[idle.animationId+'@'+idle.version]};
    }
    return {unit,actorKind,sheetId,companion,sheets,mirror,bounds,scale,bodyHeight:resolveActorDisplayHeight(baseHeight,profileId,defaultSizeRatio)};
  }

  return function prepare(scene:PublicPresentation,snapshot:Snapshot){
    const actor=snapshot.units[scene.actorIndex],target=snapshot.units[scene.targetIndex];
    if(!actor||!target)throw Error('관전 대상이 없습니다.');
    const units=actor===target?[actor]:[actor,target];
    const people=units.map((unit,index)=>participant(unit,units.length===2&&actor.side===target.side?index===0:unit.side===BATTLE_UNIT_SIDE.ally,index===0?scene:undefined));
    const plan=planActionSheets(people[0].actorKind,people[0].companion,people[1]?.actorKind,
      {action:scene.action,presentationMotion:scene.motion,...publicHitResults(scene)},undefined,people[0].sheetId,people[1]?.companion);
    if(plan.totalDuration>settings.maximumDurationMs)throw Error('관전 연출 재생 한도 초과');
    const effect=load(scene.motion===BATTLE_PRESENTATION_MOTION.support?BATTLE_HEALING_SOURCE_URL:BATTLE_IMPACT_SOURCE_URL);
    const images=[background,effect,...people.map(person=>imageFor(person.sheets.idle))];
    if(plan.attack)images.push(imageFor(plan.attack));
    const targetHurtSheet=plan.hurtDuration>0?people[1]?.sheets.hurt:undefined;
    if(targetHurtSheet)images.push(imageFor(targetHurtSheet));
    const queued=performance.now();
    let started:number|undefined,layout:ReturnType<typeof calculateBattleComposition>;
    let previousClip=-1;
    let reaction:Parameters<typeof advanceBattlePlayback>[0]['reaction']={lastHitTime:null,lastObserved:null,initial:0,peak:0};

    return function draw(now:number){
      if(started===undefined){
        const status=sceneReadiness(images,now-queued,settings.maximumDurationMs);
        if(status===IMAGE_LOAD_WAITING)return 'waiting';
        if(status===IMAGE_LOAD_FAILED)throw Error('관전 연출 이미지 로드 실패');
        layout=calculateBattleComposition({width,baseHeight,contactBodyGapRatio:settings.contactBodyGapRatio,
          initialGapViewportRatio:settings.initialGapViewportRatio,actors:people.map(person=>person.bounds())});
        if(targetHurtSheet)sheetGeometry(targetHurtSheet);
        started=now;
      }
      const elapsed=now-started;
      const frame=advanceBattlePlayback({active:true,elapsed,layoutDuration:settings.layoutDurationMs,
        attackStart:plan.attackStart,clipDuration:plan.clipDuration,markers:plan.hitMarkers,previousClip,reaction,
        riseMs:settings.reactionRiseMs,recoveryMs:settings.recoveryDurationMs,hitRatio:settings.hitBodyRatio,
        guardRatio:settings.guardBodyRatio,missRatio:settings.missBodyRatio});
      previousClip=frame.clock.previousClip;
      reaction=frame.reaction;
      const {reactionElapsed,result}=frame.reaction;
      if(hasPresentationPlaybackCompleted(elapsed,plan.totalDuration,reactionElapsed,settings.recoveryDurationMs,plan.effectDuration,plan.hurtDuration))return 'finished';
      const zoom=Math.max(width/background.naturalWidth,backgroundHeight/background.naturalHeight);
      const w=background.naturalWidth*zoom,h=background.naturalHeight*zoom;
      context.save();
      context.fillStyle='#07131b';
      context.fillRect(0,0,width,height);
      context.beginPath();
      context.rect(0,(height-backgroundHeight)/2,width,backgroundHeight);
      context.clip();
      context.drawImage(background,(width-w)/2,(height-h)/2,w,h);
      context.restore();
      const direction=people.length===1?0:Math.sign(layout.positions[1]-layout.positions[0]);
      let hit={x:0,y:0},bodyHeight=0;
      const names:{x:number;name:string}[]=[];
      for(const [index,person] of people.entries()){
        const {clock}=frame;
        const {x,playback}=sampleBattleCombatant({active:true,position:{
          baseX:layout.positions[index],direction,actorIndex:index,elapsed:clock.clipElapsed,
          firstHitTime:plan.hitTimes[0],lastHitTime:plan.lastHitTime,reactionElapsed,reactionInitial:reaction.initial,
          reactionPeak:reaction.peak,bodyHeight:person.bodyHeight*layout.scale,approachDistance:layout.approachDistance,
          preparationRatio:settings.preparationBodyRatio,attackRatio:settings.attackBodyRatio,reactionRiseMs:settings.reactionRiseMs,
          recoveryMs:settings.recoveryDurationMs,melee:isSpectatorMeleeMotion(scene.motion)},
          playback:{isAttacker:index===0,isTarget:index===1&&!!result,attackActive:clock.attackActive,clipElapsed:clock.clipElapsed,
            attackElapsed:clock.attackElapsed,reactionElapsed,hurtDuration:plan.hurtDuration,outcome:result?.outcome}});
        const {action,sheet,time}=selectBattleActorSheet(person.sheets,playback);
        const data=sheet.animation.data;
        const offset=action===ACTOR_CLIP_ACTION.hurt?hurtMarkerOffset(data,sheet.clipId??data.clips[0].clipId):0;
        const {rect,anchor,frameId}=sampleActorSpriteFrame(sheet,time+offset);
        const scale=person.scale(action,data.version,rect.height)*layout.scale;
        const image=imageFor(person.sheets[action]!);
        const shadow=resolveBattleSpriteShadow(image.src,BOARD_IDLE_ASSETS[person.actorKind].url);
        bodyHeight=person.bodyHeight*layout.scale;
        context.save();
        context.translate(x,ground);
        context.save();
        context.scale(bodyHeight*shadow.width/2,bodyHeight*shadow.height/2);
        const gradient=context.createRadialGradient(0,0,0,0,0,1);
        for(const stop of CONTACT_SHADOW_STOPS) {
          gradient.addColorStop(stop.radius,`rgba(0,0,0,${shadow.opacity*stop.opacity})`);
        }
        context.fillStyle=gradient;
        context.fillRect(-1,-1,2,2);
        context.restore();
        context.scale(person.mirror?-scale:scale,scale);
        context.drawImage(image,rect.x,rect.y,rect.width,rect.height,-anchor.x,-anchor.y,rect.width,rect.height);
        context.restore();
        names.push({name:person.unit.name,x});
        if(person.unit===target){
          const bounds=geometry.get(sheet.key)?.get(`cell:${data.animationId}@${data.version}:${frameId}`);
          hit=bounds?transformSpriteHitPoint(bounds,{x,y:ground,scale,rotation:0,flipped:person.mirror}):{x,y:ground-bodyHeight/2};
        }
      }
      if(result?.outcome===BATTLE_HIT_OUTCOME.guarded){
        if(reactionElapsed<guardDuration)drawShield(context,hit,bodyHeight,reactionElapsed);
      }else if(reactionElapsed<plan.effectDuration && result?.outcome!==BATTLE_HIT_OUTCOME.miss && result?.outcome!==BATTLE_HIT_OUTCOME.immune){
        const {height:size,y,alpha}=battleEffectFrame({y:hit.y,bodyHeight,referenceHeight:baseHeight,
          elapsed:reactionElapsed,duration:plan.effectDuration,healing:scene.motion===BATTLE_PRESENTATION_MOTION.support});
        context.save();
        context.globalAlpha=alpha;
        context.drawImage(effect,hit.x-size/2,y-size/2,size,size);
        context.restore();
      }
      // 두 배우가 접촉해도 이름은 서로 가리지 않도록 연출을 그린 뒤 배치한다.
      const occupied:Obstacle[]=[];
      context.save();
      context.font='bold 17px sans-serif';
      context.textAlign='center';
      context.textBaseline='top';
      context.fillStyle='#fff';
      for(const {name,x} of names){
        const textWidth=Math.min(context.measureText(name).width,width/2-8);
        const box=placeSpectatorName({x,y:ground+4,width:textWidth,height:20},occupied,
          {left:0,right:width,top:ground,bottom:height},4);
        if(!box)continue;
        context.fillText(name,box.x,box.top,textWidth);
        occupied.push(box);
      }
      context.restore();
      return 'playing';
    };
  };
}

function drawShield(context:CanvasRenderingContext2D,hit:{x:number;y:number},height:number,elapsed:number){
  const {outline,edge,opacity}=guardFrame(hit.x,hit.y,height,elapsed/guardDuration);
  context.save();
  context.beginPath();
  for(const point of outline)context.lineTo(point.x,point.y);
  context.closePath();
  context.globalAlpha=opacity;
  context.fillStyle='rgba(7,80,100,.78)';
  context.fill();
  context.strokeStyle='rgba(54,224,234,.36)';
  context.lineWidth=edge*3;
  context.stroke();
  context.strokeStyle='#caffff';
  context.lineWidth=edge;
  context.stroke();
  context.beginPath();
  for(const point of outline.slice(0,4))context.lineTo(point.x,point.y);
  context.fillStyle='rgba(132,250,255,.55)';
  context.fill();
  context.restore();
}

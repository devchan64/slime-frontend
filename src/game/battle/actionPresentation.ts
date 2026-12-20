import {resolveStoryActorId} from '../story-actors';
import {companionPresentationSheets} from '../animation/companionBattle';
import {battleMonsterAppearance,battleAttackMotion} from './unitAppearance';
import {frontDistances} from '../animation/ledger.generated';
import {combatActorKind} from '../animation/monsterProfiles';
import {createBattleStage} from './battleBackdrop';
import {readBattleSpriteGeometry} from './spriteGeometry';
import {resolveHitHealthChange,prepareBattlePlayback,sampleBattleCombatant,advanceBattlePlayback} from './actionTimeline';
import {firstHitMarkerFrame,hitMarkerFrames} from '../animation/cellAnimation';
import {getMonsterAttackClip,updateMonsterActionFrame,getMonsterHurtDuration,MONSTER_ATTACK_ASSETS,MONSTER_HURT_ASSETS,MONSTER_READY_ASSETS} from '../animation/monsterAttack';
import {battleMonsterKind} from '../animation/monsterBattleAssets';
import {calculateMonsterIdleScale,resolveActorDisplayHeight} from '../animation/actorScale';
import {calculateBattleActorSheetScale} from './battleSpriteScale';
import {HUMAN_SLASH_ASSET,HUMAN_SLASH_BODY_HEIGHT} from '../animation/humanSlash';
import {HUMAN_READY_ASSET,HUMAN_READY_BODY_HEIGHT} from '../animation/humanReady';
import {renderBattleActor,renderBattleActorFrame,renderBattleSceneFrame,placeBattleActors,createBattleActorLabel} from './battleActorRenderer';
import {BATTLE_HEALING_TEXTURE_KEY,BATTLE_IMPACT_TEXTURE_KEY} from './actionEffects';
import {resolveActorArtworkDirection} from '../animation/facing';
import {shouldMirrorPresentationActor,calculateBattleViewport} from './actionLayout';
import {BATTLE_PRESENTATION_DEFINITION} from './actionDefinitions';
import {resolveBattleSpriteShadow} from './battleShadow';
import Phaser from 'phaser';
import {BattleResultOverlay} from './battleResultOverlay';
import type {Battle,Unit} from '../../client/types';
import {BOARD_IDLE_ASSETS,createActorIdleImage,type IdleActorKind} from '../animation/idleActors';
import {actorSize} from '../terrain/sizes';
import {readMapViewportStatus} from '../mapViewportRendering';
import {BattleActionTimeline,hasPresentationPlaybackCompleted,type PresentationHitMarker,type BattleActionEntry,type SpriteHitGeometry} from './actionTimeline';
import {initializeBattleActionSettings,readBattleActionSettings,publishBattleActionBusy,subscribeBattleActionSettings,subscribeBattleActionSkip} from './actionSettings';

const PRESENTATION_LAYER_DEPTH=9000000;
const PRESENTATION_HEIGHT_RATIO=BATTLE_PRESENTATION_DEFINITION.heightViewportRatio;
const PRESENTATION_GROUND_RATIO=BATTLE_PRESENTATION_DEFINITION.groundViewportRatio;
const PRESENTATION_BODY_GAP=BATTLE_PRESENTATION_DEFINITION.contactBodyGapRatio;
const PRESENTATION_RESULT_GAP_RATIO=0.04;
const PRESENTATION_EFFECT_DURATION=BATTLE_PRESENTATION_DEFINITION.effectDurationMs;
const PRESENTATION_MAX_DURATION=BATTLE_PRESENTATION_DEFINITION.maximumDurationMs;
const ACTION_LAYOUT_DURATION=BATTLE_PRESENTATION_DEFINITION.layoutDurationMs;
const ACTION_RECOVERY_DURATION=BATTLE_PRESENTATION_DEFINITION.recoveryDurationMs;
type PresentationActor={companion:ReturnType<typeof companionPresentationSheets>;renderImage:Phaser.GameObjects.Image;actorKind:IdleActorKind;displayHeight:number;basePositionX:number;basePositionY:number;frameGeometry:Map<string,SpriteHitGeometry>;hitGeometry:Map<string,SpriteHitGeometry>;actorNameLabel:Phaser.GameObjects.Text|null};
type PresentationExecution={actionEntry:BattleActionEntry;startedTimestamp:number;previousElapsedTime:number;hitTimes:number[];hitMarkers:PresentationHitMarker[];attackStart:number|null;clipDuration:number;totalDuration:number;actorObjects:PresentationActor[];effectGraphics:Phaser.GameObjects.Graphics;effectImage:Phaser.GameObjects.Image;effectReferenceHeight:number;effectDuration:number;hurtDuration:number;shadowGraphics:Phaser.GameObjects.Graphics;lastHitTimestamp:number|null;lastObservedHitTimestamp:number|null;reactionInitialOffset:number;reactionPeakOffset:number;actorApproachDistance:number;viewportWidth:number;viewportHeight:number};
/** 기존 WebGL 장면 위의 전용 객체만 소유하며 서버 상태와 카메라를 변경하지 않는다. */
export class BattleActionPresentation {
  private resultVisibleUntil = 0;
  private shieldStartedAt = -Infinity;
  private playbackPausedAt:number|null=null;
  private currentActionTimeline=new BattleActionTimeline();
  private currentSessionBattleIdentity='';
  private activeActionExecution:PresentationExecution|null=null;
  private ownedRenderObjects=new Set<Phaser.GameObjects.GameObject>();
  private hiddenRenderObjects=new Map<Phaser.GameObjects.GameObject,boolean>();
  private spriteGeometryCache=new Map<string,Map<string,SpriteHitGeometry>>();
  private releaseSettingsListener:()=>void;
  private releaseSkipListener:()=>void;
  private battleResultOverlay:BattleResultOverlay;
  constructor(private currentRenderScene:Phaser.Scene, private readBackgroundTextureKey: () => string, private readSessionPlayerId: () => string | undefined){
    this.battleResultOverlay=new BattleResultOverlay(currentRenderScene,PRESENTATION_LAYER_DEPTH+5);
    initializeBattleActionSettings();
    this.releaseSettingsListener=subscribeBattleActionSettings(()=>{if(!readBattleActionSettings().enabled)this.skipActionPresentation();});
    this.releaseSkipListener=subscribeBattleActionSkip(()=>this.skipActionPresentation());
  }
  ownsPresentationObject(currentRenderObject:Phaser.GameObjects.GameObject){return this.ownedRenderObjects.has(currentRenderObject)||this.battleResultOverlay.owns(currentRenderObject);}
  isRenderingAction(){return this.activeActionExecution!==null;}
  isPresentationActive(){return this.activeActionExecution!==null||this.currentActionTimeline.pendingActionEntries.length>0;}
  synchronizePresentationState(currentBattleState:Battle|null,currentSessionIdentity:string){
    const currentNextBattleIdentity=currentBattleState?`${currentSessionIdentity}:${currentBattleState.id}`:'';
    if(currentNextBattleIdentity!==this.currentSessionBattleIdentity){this.skipActionPresentation();this.currentActionTimeline.clearActionTimeline();this.currentSessionBattleIdentity=currentNextBattleIdentity;}
    if(!currentBattleState||currentBattleState.status!=='ACTIVE'){this.skipActionPresentation();this.currentActionTimeline.clearActionTimeline();return;}
    try{this.currentActionTimeline.synchronizeActionResults(currentBattleState,currentSessionIdentity,readBattleActionSettings().enabled);publishBattleActionBusy(this.isPresentationActive());}
    catch(currentPresentationError){this.currentActionTimeline.synchronizeActionResults(currentBattleState,currentSessionIdentity,false);this.failActionPresentation(currentPresentationError);}
  }
  skipActionPresentation(currentFinishReason='skipped'){this.playbackPausedAt=null;this.currentActionTimeline.pendingActionEntries.length=0;this.finishActionPresentation(currentFinishReason);}
  destroyActionPresentation(){this.skipActionPresentation();this.currentActionTimeline.clearActionTimeline();this.releaseSettingsListener();this.releaseSkipListener();this.spriteGeometryCache.clear();}
  private failActionPresentation(currentPresentationError:unknown){console.error('전투 액션 연출 중단',this.activeActionExecution?.actionEntry.executionIdentifier,currentPresentationError);this.skipActionPresentation('error');}
  private finishActionPresentation(currentFinishReason='completed'){
    this.battleResultOverlay.clear();
    this.resultVisibleUntil = 0;
    this.shieldStartedAt = -Infinity;
    const currentFinishedExecution=this.activeActionExecution;
    for(const currentOwnedObject of this.ownedRenderObjects)if(currentOwnedObject.scene)currentOwnedObject.destroy();
    this.ownedRenderObjects.clear();
    for(const [currentHiddenObject,currentWasVisible] of this.hiddenRenderObjects)if(currentHiddenObject.scene&&(currentHiddenObject as Phaser.GameObjects.Image).setVisible)(currentHiddenObject as Phaser.GameObjects.Image).setVisible(currentWasVisible);
    if(currentFinishedExecution)console.debug('전투 액션 연출 종료',{executionId:currentFinishedExecution.actionEntry.executionIdentifier,reason:currentFinishReason,remainingOwnedObjects:this.ownedRenderObjects.size,sceneObjects:this.currentRenderScene.children.list.length});
    this.hiddenRenderObjects.clear();if(this.currentRenderScene.game?.canvas){delete this.currentRenderScene.game.canvas.dataset.battleAction;delete this.currentRenderScene.game.canvas.dataset.battleHitPoint;delete this.currentRenderScene.game.canvas.dataset.battleEffect;}this.activeActionExecution=null;publishBattleActionBusy(this.currentActionTimeline.pendingActionEntries.length>0);
  }
  private resolvePresentationKind(currentUnitRecord:Unit):IdleActorKind{
    if(!battleMonsterAppearance(currentUnitRecord))return 'human';
    const currentActorKind=currentUnitRecord.monsterTypeId??currentUnitRecord.appearance;
    if(!currentActorKind||!Object.hasOwn(BOARD_IDLE_ASSETS,currentActorKind))throw Error('미등록 전투 액터: '+currentActorKind);
    return combatActorKind(currentActorKind);
  }
  private readSpriteGeometry(currentActorAsset:{key:string;animation:typeof BOARD_IDLE_ASSETS[IdleActorKind]['animation']}){
    const currentCachedGeometry=this.spriteGeometryCache.get(currentActorAsset.key);if(currentCachedGeometry)return currentCachedGeometry;
    const currentTextureSource=this.currentRenderScene.textures.get(currentActorAsset.key).getSourceImage() as HTMLImageElement;
    const currentFrameGeometries=readBattleSpriteGeometry(currentTextureSource,currentActorAsset.animation);
    this.spriteGeometryCache.set(currentActorAsset.key,currentFrameGeometries);return currentFrameGeometries;
  }
  private beginActionPresentation(currentActionEntry:BattleActionEntry,currentRenderTimestamp:number){
    const currentSceneChildren=new Set(this.currentRenderScene.children.list);
    try{
      const currentMainCamera=this.currentRenderScene.cameras.main;
      const currentViewWidth=currentMainCamera.width/currentMainCamera.zoom,currentViewHeight=currentMainCamera.height/currentMainCamera.zoom;
      const currentViewOrigin=currentMainCamera.getWorldPoint(0,0);
      const currentActorUnits=currentActionEntry.actorSnapshot.id===currentActionEntry.targetSnapshot.id?[currentActionEntry.actorSnapshot]:[currentActionEntry.actorSnapshot,currentActionEntry.targetSnapshot];
      const presentationHeightRatios=currentActorUnits.map(currentUnitRecord=>{
        const monsterAppearanceRecord=battleMonsterAppearance(currentUnitRecord);
        const actorProfileId=monsterAppearanceRecord?.monsterTypeId || currentUnitRecord.storyCompanion;
        return resolveActorDisplayHeight(1,resolveStoryActorId(actorProfileId),actorSize(monsterAppearanceRecord).scale);
      });
      const currentMaximumRatio=Math.max(...presentationHeightRatios);
      const currentViewport=calculateBattleViewport(currentViewWidth,currentViewHeight,currentMaximumRatio,PRESENTATION_HEIGHT_RATIO,PRESENTATION_GROUND_RATIO);
      const currentBaseHeight=currentViewport.baseHeight;
      const currentGroundPosition=currentViewOrigin.y+currentViewport.ground;
      const currentBackgroundTextureKey = this.readBackgroundTextureKey();
      const currentHealingAction=currentActionEntry.resultRecord.presentationMotion==='support'||currentActionEntry.resultRecord.healing!==undefined;
      const currentStage=createBattleStage(this.currentRenderScene,{backgroundKey:currentBackgroundTextureKey,effectKey:currentHealingAction?BATTLE_HEALING_TEXTURE_KEY:BATTLE_IMPACT_TEXTURE_KEY,origin:currentViewOrigin,width:currentViewWidth,height:currentViewHeight,backgroundHeight:currentViewport.backgroundHeight,depth:PRESENTATION_LAYER_DEPTH});
      const currentActorObjects=currentActorUnits.map((currentUnitRecord,currentActorIndex)=>{
        const currentActorKind=this.resolvePresentationKind(currentUnitRecord);
        const currentDisplayHeight=currentBaseHeight*presentationHeightRatios[currentActorIndex];
        const currentBasePositionX=currentViewOrigin.x+currentViewWidth*(currentActorUnits.length===1?0.5:currentActorIndex===0?0.34:0.66);
        const currentRenderImage=createActorIdleImage(this.currentRenderScene,currentActorKind,{x:currentBasePositionX,y:currentGroundPosition},currentDisplayHeight,'down_left',currentUnitRecord.id).setDepth(PRESENTATION_LAYER_DEPTH+2);
        const companion=currentActorKind==='human'?companionPresentationSheets(currentUnitRecord.storyCompanion):undefined;
        const currentReadyAsset=currentActorKind==='human'?companion?.idle??HUMAN_READY_ASSET:MONSTER_READY_ASSETS[battleMonsterKind(currentActorKind)];
        if(currentReadyAsset){
          if(!this.currentRenderScene.textures.exists(currentReadyAsset.key))throw Error('전투 준비 시트가 로드되지 않았습니다: '+currentActorKind);
          if(currentActorKind==='human'){
            renderBattleActorFrame(currentRenderImage,currentReadyAsset,0,{x:currentBasePositionX,y:currentGroundPosition,scale:currentDisplayHeight/(companion?.idle.bodyHeight??HUMAN_READY_BODY_HEIGHT),mirror:false});
          }else{
            if(!updateMonsterActionFrame(currentRenderImage,currentReadyAsset as NonNullable<typeof MONSTER_READY_ASSETS[string]>,0))throw Error('전투 준비 시트를 표시하지 못했습니다: '+currentActorKind);
            currentRenderImage.setScale(calculateMonsterIdleScale(currentDisplayHeight,currentReadyAsset.animation.data.frames[0].rect.height,currentActorKind));
          }
        }
        // 사용자 지정: 왼쪽 객체는 오른쪽, 오른쪽 객체는 왼쪽을 바라본다.
        const currentSameSide=currentActorUnits.every(currentOtherUnit=>currentOtherUnit.side===currentUnitRecord.side);
        const currentFacesRight=currentActorUnits.length===1?currentUnitRecord.side==='ally':currentSameSide?currentActorIndex===0:currentUnitRecord.side==='ally';
        currentRenderImage.setFlipX(shouldMirrorPresentationActor(companion?.idle.direction??resolveActorArtworkDirection(currentActorKind),currentFacesRight));
        const currentActorLabel=currentUnitRecord.id===this.readSessionPlayerId()?null:createBattleActorLabel(this.currentRenderScene,{x:currentBasePositionX,ground:currentGroundPosition,baseHeight:currentBaseHeight,text:currentUnitRecord.name,side:currentUnitRecord.side,zoom:currentMainCamera.zoom,depth:PRESENTATION_LAYER_DEPTH+4});
        const currentIdleAsset=currentReadyAsset ?? BOARD_IDLE_ASSETS[currentActorKind];
        const frameGeometry=this.readSpriteGeometry(currentIdleAsset);
        const currentHurtAsset=MONSTER_HURT_ASSETS[battleMonsterKind(currentActorKind)];
        const hitGeometry=currentHurtAsset&&this.currentRenderScene.textures.exists(currentHurtAsset.key)?new Map([...frameGeometry,...this.readSpriteGeometry(currentHurtAsset)]):frameGeometry;
        const sheet=currentIdleAsset.animation.data;
        return {companion,frontDistance:frontDistances[sheet.animationId+'@'+sheet.version],renderImage:currentRenderImage,actorKind:currentActorKind,displayHeight:currentDisplayHeight,basePositionX:currentBasePositionX,basePositionY:currentGroundPosition,frameGeometry,hitGeometry,actorNameLabel:currentActorLabel};
      });
      const currentActorLayout=placeBattleActors({width:currentViewWidth,originX:currentViewOrigin.x,ground:currentGroundPosition,baseHeight:currentBaseHeight,contactBodyGapRatio:PRESENTATION_BODY_GAP,initialGapViewportRatio:BATTLE_PRESENTATION_DEFINITION.initialGapViewportRatio,actors:currentActorObjects.map((actor,index)=>({frontDistance:actor.frontDistance,image:actor.renderImage,label:actor.actorNameLabel,geometries:actor.frameGeometry.values(),side:currentActorUnits[index].side,height:actor.displayHeight}))});
      for(const [index,actor] of currentActorObjects.entries()){
        actor.basePositionX=currentActorLayout.actors[index].x;
        actor.displayHeight=currentActorLayout.actors[index].height;
      }
      const currentActorAnimation=currentActorObjects[0].companion?.idle.animation??BOARD_IDLE_ASSETS[currentActorObjects[0].actorKind].animation;
      const currentActorClip=currentActorObjects[0].companion?.idle.clip??currentActorAnimation.data.clips.find(currentClipRecord=>currentClipRecord.action==='idle')!;
      const motion=battleAttackMotion(currentActorObjects[0].actorKind,currentActionEntry.resultRecord);
      const currentUsesMonsterAttack=motion==='monster';
      // 전용 공격이 없는 동료는 전진과 타격 중에도 본인 대기 그림을 유지한다.
      const attackerCompanionSheets=currentActorObjects[0].companion;
      const humanAttack=attackerCompanionSheets?attackerCompanionSheets.attack:HUMAN_SLASH_ASSET;
      const currentUsesHumanSlash=motion==='slash' && !!humanAttack && this.currentRenderScene.textures.exists(humanAttack.key);
      const currentMonsterClip=currentUsesMonsterAttack ? getMonsterAttackClip(currentActorObjects[0].actorKind) : undefined;
      const currentAttackClip=currentUsesHumanSlash?(currentActorObjects[0].companion?.attack?.clip??humanAttack.animation.data.clips[0]):currentMonsterClip;
      const currentFrameDurations=(currentAttackClip ?? currentActorClip).frames.map(currentFrameRecord=>currentFrameRecord.durationMs);
      const currentEffectDuration=currentHealingAction?BATTLE_PRESENTATION_DEFINITION.healingEffectDurationMs:PRESENTATION_EFFECT_DURATION;
      const currentTargetHurtDuration=currentActorObjects.length>1?getMonsterHurtDuration(currentActorObjects[currentActorObjects.length-1].actorKind):0;
      const currentAttackAnimation=currentUsesHumanSlash?humanAttack.animation:MONSTER_ATTACK_ASSETS[battleMonsterKind(currentActorObjects[0].actorKind)]?.animation;
      const contactFrameIndex=currentAttackClip&&currentAttackAnimation?firstHitMarkerFrame(currentAttackAnimation.data,currentAttackClip.clipId):undefined;
      const contactFrameIndices=currentAttackClip&&currentAttackAnimation?hitMarkerFrames(currentAttackAnimation.data,currentAttackClip.clipId):[];
      const {hitMarkers:currentHitMarkers,hitTimes:currentHitTimes,attackStart,clipDuration:currentClipDuration,totalDuration:currentTotalDuration}=prepareBattlePlayback({frameDurations:currentFrameDurations,hasAttackClip:!!currentAttackClip,humanSlash:currentUsesHumanSlash,supportWithoutAttack:currentHealingAction,contactFrameIndex,contactFrameIndices,result:currentActionEntry.resultRecord,layoutDuration:ACTION_LAYOUT_DURATION,recoveryDuration:ACTION_RECOVERY_DURATION,effectDuration:currentEffectDuration,hurtDuration:currentTargetHurtDuration});
      if(currentTotalDuration>PRESENTATION_MAX_DURATION)throw Error('액션 연출 재생 한도 초과');
      const currentEffectImage=currentStage.effect;
      const currentShadowGraphics=currentStage.shadows;
      const currentEffectGraphics=this.currentRenderScene.add.graphics().setDepth(PRESENTATION_LAYER_DEPTH+3);
      this.activeActionExecution={actionEntry:currentActionEntry,startedTimestamp:currentRenderTimestamp,previousElapsedTime:-1,hitTimes:currentHitTimes,hitMarkers:currentHitMarkers,attackStart,clipDuration:currentClipDuration,totalDuration:currentTotalDuration,actorObjects:currentActorObjects,effectGraphics:currentEffectGraphics,effectImage:currentEffectImage,effectReferenceHeight:currentBaseHeight,effectDuration:currentEffectDuration,hurtDuration:currentTargetHurtDuration,shadowGraphics:currentShadowGraphics,lastHitTimestamp:null,lastObservedHitTimestamp:null,reactionInitialOffset:0,reactionPeakOffset:0,actorApproachDistance:currentActorLayout.approachDistance,viewportWidth:currentMainCamera.width,viewportHeight:currentMainCamera.height};
    }finally{for(const currentRenderObject of this.currentRenderScene.children.list)if(!currentSceneChildren.has(currentRenderObject))this.ownedRenderObjects.add(currentRenderObject);}
    console.debug('전투 액션 연출 시작',{executionId:currentActionEntry.executionIdentifier,definitionVersion:BATTLE_PRESENTATION_DEFINITION.definitionVersion,clipPolicy:BATTLE_PRESENTATION_DEFINITION.attackClipPolicy,markers:this.activeActionExecution?.hitTimes});
    publishBattleActionBusy(true);
  }
  updateActionPresentation(currentRenderTimestamp:number, battlePlaybackBlocked=false, settling?:(id:string)=>boolean){
    if(battlePlaybackBlocked){
      this.playbackPausedAt ??= currentRenderTimestamp;
      return;
    }
    if(this.playbackPausedAt!==null){
      if(this.activeActionExecution)this.activeActionExecution.startedTimestamp+=currentRenderTimestamp-this.playbackPausedAt;
      this.playbackPausedAt=null;
    }
    try{
      if(document.hidden||readMapViewportStatus()==='suspended'||!readBattleActionSettings().enabled){this.skipActionPresentation('hidden-or-disabled');return;}
      this.battleResultOverlay.update(currentRenderTimestamp);
      if (!this.activeActionExecution) {
        const pending = this.currentActionTimeline.pendingActionEntries;
        const next = pending[0];
        if (!next || settling?.(next.actorSnapshot.id) || settling?.(next.targetSnapshot.id)) return;
        pending.shift();
        this.beginActionPresentation(next,currentRenderTimestamp);
      }
      const currentExecution=this.activeActionExecution;if(!currentExecution)return;
      if(this.currentRenderScene.cameras.main.width!==currentExecution.viewportWidth||this.currentRenderScene.cameras.main.height!==currentExecution.viewportHeight){this.skipActionPresentation('resized');return;}
      const currentElapsedTime=(currentRenderTimestamp-currentExecution.startedTimestamp)*(currentExecution.attackStart===null?(currentExecution.actionEntry.playbackSpeedMultiplier??1):1);
      if(currentElapsedTime>PRESENTATION_MAX_DURATION)throw Error('전투 액션 연출 실제 재생 시간 한도 초과');
      for(const currentRenderObject of this.currentRenderScene.children.list){
        if(this.ownsPresentationObject(currentRenderObject)||currentRenderObject.getData('actorOutlineLayer'))continue;
        const currentVisibleObject=currentRenderObject as Phaser.GameObjects.Image;
        if(currentVisibleObject.setVisible){if(!this.hiddenRenderObjects.has(currentRenderObject))this.hiddenRenderObjects.set(currentRenderObject,currentVisibleObject.visible);currentVisibleObject.setVisible(false);}
      }
      const {clock:currentClock,reaction:currentReaction}=advanceBattlePlayback({active:true,elapsed:currentElapsedTime,layoutDuration:ACTION_LAYOUT_DURATION,attackStart:currentExecution.attackStart,clipDuration:currentExecution.clipDuration,markers:currentExecution.hitMarkers,previousClip:currentExecution.previousElapsedTime,reaction:{lastHitTime:currentExecution.lastHitTimestamp,lastObserved:currentExecution.lastObservedHitTimestamp,initial:currentExecution.reactionInitialOffset,peak:currentExecution.reactionPeakOffset},riseMs:BATTLE_PRESENTATION_DEFINITION.reactionRiseMs,recoveryMs:ACTION_RECOVERY_DURATION,hitRatio:BATTLE_PRESENTATION_DEFINITION.hitBodyRatio,guardRatio:BATTLE_PRESENTATION_DEFINITION.guardBodyRatio,missRatio:BATTLE_PRESENTATION_DEFINITION.missBodyRatio});
      const currentClipElapsed=currentClock.clipElapsed;
      const currentCrossedHits=currentClock.crossed;
      for(const currentHitIndex of currentCrossedHits){
        const currentMarkerTime=currentExecution.hitTimes[currentHitIndex];
        console.debug('전투 액션 타격',{executionId:currentExecution.actionEntry.executionIdentifier,hitIndex:currentHitIndex,expectedMs:currentMarkerTime,observedMs:currentClipElapsed,delayMs:currentClipElapsed-currentMarkerTime});
      }
      currentExecution.lastHitTimestamp=currentReaction.lastHitTime;
      currentExecution.lastObservedHitTimestamp=currentReaction.lastObserved;
      currentExecution.reactionInitialOffset=currentReaction.initial;
      currentExecution.reactionPeakOffset=currentReaction.peak;
      currentExecution.previousElapsedTime=currentClock.previousClip;
      const currentPresentationMotion=currentExecution.actionEntry.resultRecord.presentationMotion??(currentExecution.actionEntry.resultRecord.healing!==undefined?'support':'melee');
      const currentAttackDirection=currentExecution.actorObjects.length===1?0:Math.sign(currentExecution.actorObjects[1].basePositionX-currentExecution.actorObjects[0].basePositionX);
      const currentReactionResult=currentReaction.result;
      const currentHitOutcome=currentReactionResult?.outcome;
      const currentReactionElapsed=currentReaction.reactionElapsed;
      currentExecution.effectGraphics.clear();
      const currentRenderActors:Parameters<typeof renderBattleActor>[0][]=[];
      for(const [currentActorIndex,currentActorObject] of currentExecution.actorObjects.entries()){
        const currentActorImage=currentActorObject.renderImage;
        const currentLastMarker=currentExecution.hitTimes[currentExecution.hitTimes.length-1];
        // 다단 연출 중 사라진 대상이 다음 타격에서 다시 나타나지 않도록 마지막 접촉에서만 퇴장한다.
        currentActorImage.setAlpha(currentActorIndex===currentExecution.actorObjects.length-1&&currentReactionResult?.targetHealthDepleted&&currentReaction.lastHitTime===currentLastMarker
          ? Math.max(0, 1 - currentReactionElapsed / ACTION_RECOVERY_DURATION) : 1);
        const currentMonsterKind=battleMonsterKind(currentActorObject.actorKind);
        const companion=currentActorObject.companion;
        const currentIdleAsset=currentActorObject.actorKind==='human'?companion?.idle??HUMAN_READY_ASSET:MONSTER_READY_ASSETS[currentMonsterKind]??BOARD_IDLE_ASSETS[currentActorObject.actorKind];
        const currentAttackAsset=currentActorObject.actorKind==='human'?(companion?companion.attack:HUMAN_SLASH_ASSET):MONSTER_ATTACK_ASSETS[currentMonsterKind];
        const currentHurtAsset=MONSTER_HURT_ASSETS[currentMonsterKind];
        const currentAvailable=(asset:typeof currentAttackAsset)=>asset&&this.currentRenderScene.textures.exists(asset.key)?asset:undefined;
        const {x:currentPosition,playback:currentPlayback}=sampleBattleCombatant({active:true,position:{baseX:currentActorObject.basePositionX,direction:currentAttackDirection,actorIndex:currentActorIndex,elapsed:currentClipElapsed,firstHitTime:currentExecution.hitTimes[0],lastHitTime:currentLastMarker,reactionElapsed:currentReactionElapsed,reactionInitial:currentExecution.reactionInitialOffset,reactionPeak:currentExecution.reactionPeakOffset,bodyHeight:currentActorObject.displayHeight,approachDistance:currentExecution.actorApproachDistance,preparationRatio:BATTLE_PRESENTATION_DEFINITION.preparationBodyRatio,attackRatio:BATTLE_PRESENTATION_DEFINITION.attackBodyRatio,reactionRiseMs:BATTLE_PRESENTATION_DEFINITION.reactionRiseMs,recoveryMs:ACTION_RECOVERY_DURATION,melee:currentPresentationMotion==='melee'},playback:{isAttacker:currentActorIndex===0,isTarget:currentActorIndex===currentExecution.actorObjects.length-1&&currentExecution.actorObjects.length>1&&currentReactionResult!==undefined,attackActive:currentClock.attackActive,clipElapsed:currentClipElapsed,attackElapsed:currentClock.attackElapsed,reactionElapsed:currentReactionElapsed,hurtDuration:getMonsterHurtDuration(currentActorObject.actorKind),outcome:currentHitOutcome}});
        currentRenderActors.push({image:currentActorImage,label:currentActorObject.actorNameLabel,shadows:currentExecution.shadowGraphics,sheets:{idle:currentIdleAsset,attack:currentAvailable(currentAttackAsset),hurt:currentAvailable(currentHurtAsset)},playback:currentPlayback,x:currentPosition,y:currentActorObject.basePositionY,bodyHeight:currentActorObject.displayHeight,mirror:currentActorImage.flipX,style:selection=>{
          const sheet=selection.action==='attack'?companion?.attack:companion?.idle;
          if(sheet){
            return {scale:currentActorObject.displayHeight/sheet.bodyHeight,shadow:resolveBattleSpriteShadow(sheet.url)};
          }
          const scale=selection.sheet.key===HUMAN_READY_ASSET.key?currentActorObject.displayHeight/HUMAN_READY_BODY_HEIGHT:calculateBattleActorSheetScale({actorKind:currentActorObject.actorKind,action:selection.action,version:selection.sheet.animation.data.version,bodyHeight:currentActorObject.displayHeight,baseScale:currentActorImage.getData('battleBaseScale'),playerAttackBodyHeight:HUMAN_SLASH_BODY_HEIGHT});
          const currentShadowActorKind=battleMonsterKind(currentActorObject.actorKind);
          const url=selection.sheet.key===HUMAN_READY_ASSET.key?HUMAN_READY_ASSET.url:selection.action==='attack'&&currentActorObject.actorKind!=='human'?MONSTER_ATTACK_ASSETS[currentShadowActorKind]?.url():selection.action==='hurt'?MONSTER_HURT_ASSETS[currentShadowActorKind]?.url():MONSTER_READY_ASSETS[currentShadowActorKind]?.url() ?? BOARD_IDLE_ASSETS[currentActorObject.actorKind].url;
          return {scale,shadow:resolveBattleSpriteShadow(url ?? BOARD_IDLE_ASSETS[currentActorObject.actorKind].url)};
        }});
      }
      const currentTargetActor=currentExecution.actorObjects[currentExecution.actorObjects.length-1];
      // 피격 시트는 대기 시트의 픽셀 맵과 다르므로 프레임과 앵커에서 효과 위치를 계산한다.
      const currentEffectVisible=currentReactionElapsed<currentExecution.effectDuration&&currentHitOutcome!=='miss'&&currentHitOutcome!=='immune';
      const {hit:{geometry:currentFrameGeometry,point:currentHitPosition}}=renderBattleSceneFrame({actors:currentRenderActors,targetGeometry:currentTargetActor.hitGeometry,effect:currentExecution.effectImage,effectState:{visible:currentEffectVisible && currentHitOutcome !== 'guarded',elapsed:currentReactionElapsed,duration:currentExecution.effectDuration,healing:currentPresentationMotion==='support',referenceHeight:currentExecution.effectReferenceHeight}});
      // 방패는 자동전투 배속과 무관하게 실제 표시 시각부터 유지한다.
      if (currentCrossedHits.length) this.shieldStartedAt = currentHitOutcome === 'guarded' ? currentRenderTimestamp : -Infinity;
      const shieldProgress = (currentRenderTimestamp - this.shieldStartedAt) / 420;
      const showShield = shieldProgress < 1 && currentHitOutcome === 'guarded';
      if (showShield) {
        drawGuardImpact(currentExecution.effectGraphics, currentHitPosition.x, currentHitPosition.y,
          currentTargetActor.displayHeight, shieldProgress);
      }
      const targetHeadY = currentTargetActor.renderImage.y + (currentFrameGeometry.minimumY! - currentFrameGeometry.anchorY) * currentTargetActor.renderImage.scaleY - currentTargetActor.displayHeight * PRESENTATION_RESULT_GAP_RATIO;
      for (const hitIndex of currentCrossedHits) {
        const result = currentExecution.hitMarkers[hitIndex].result;
        if (result.visualOnly) continue;
        const automatic = (currentExecution.actionEntry.playbackSpeedMultiplier ?? 1) > 1;
        const hold = result.targetHealthDepleted ? 900 : automatic ? 470 : 620;
        this.resultVisibleUntil = Math.max(this.resultVisibleUntil, currentRenderTimestamp + hold);
        this.battleResultOverlay.show(result, currentHitPosition.x, targetHeadY, currentRenderTimestamp,
          resolveHitHealthChange(currentExecution.actionEntry,currentExecution.hitMarkers,hitIndex));
      }
      if(showShield)this.currentRenderScene.game.canvas.dataset.battleEffect='guard';
      else if(currentEffectVisible && currentHitOutcome!=='guarded')this.currentRenderScene.game.canvas.dataset.battleEffect=currentPresentationMotion==='support'?'healing':'impact';
      else delete this.currentRenderScene.game.canvas.dataset.battleEffect;
      if(currentRenderTimestamp >= this.resultVisibleUntil && hasPresentationPlaybackCompleted(currentElapsedTime,currentExecution.totalDuration,currentReactionElapsed,ACTION_RECOVERY_DURATION,currentExecution.effectDuration,currentExecution.hurtDuration)){this.finishActionPresentation();return;}
      this.currentRenderScene.game.canvas.dataset.battleAction=currentExecution.actionEntry.executionIdentifier;
      this.currentRenderScene.game.canvas.dataset.battleHitPoint=`${currentHitPosition.x.toFixed(2)},${currentHitPosition.y.toFixed(2)}`;
    }catch(currentPresentationError){this.failActionPresentation(currentPresentationError);}
  }
}


// 방어 판정은 일반 타격의 폭발 대신 접촉 지점에 짧게 빛나는 방패로 표시한다.
function drawGuardImpact(graphics: Phaser.GameObjects.Graphics, x:number, y:number, height:number, progress:number) {
  const radius = height * 0.29;
  const opacity = 1 - progress ** 4;
  const edge = Math.max(1, radius * 0.085);
  const outline = [{x, y:y-radius}, {x:x+radius*.84,y:y-radius*.68},
    {x:x+radius*.72,y:y+radius*.38}, {x,y:y+radius},
    {x:x-radius*.72,y:y+radius*.38}, {x:x-radius*.84,y:y-radius*.68}];
  graphics.fillStyle(0x075064, .78 * opacity).fillPoints(outline, true);
  graphics.lineStyle(edge * 3, 0x36e0ea, .36 * opacity).strokePoints(outline, true);
  graphics.lineStyle(edge, 0xcaffff, opacity).strokePoints(outline, true);
  graphics.fillStyle(0x84faff, .55 * opacity).fillPoints([outline[0],outline[1],outline[2],outline[3]], true);
}

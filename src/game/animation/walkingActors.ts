import {companionMotion,renderCompanionMotion} from '../story-actors';
import {fieldPlaybackSettings} from './field-playback-catalog';
import {selectedSheetMetadata as walkingActorMetadata, selectedSourceMetadata as walkingActorSource, selectedSheetUrl as walkSheetUrl} from './player-walk-catalog';
import { resolveActorBodyHeight } from './actorBodyHeight';
import { createBoardActorAnimation } from './boardAnimation';
import type Phaser from "phaser";
import { type Direction } from "./cellAnimation";
import { playActorSpriteFrame, selectActorSpriteAction, type ActorSpriteSheet } from "./actorSpriteEngine";
import type { RestPlaybackSample } from "./fieldRestAnimation";
import { BOARD_IDLE_ASSETS, registeredBoardAssets, updateActorIdleFrame, updateActorRestPlayback, type IdleActorKind } from "./idleActors";

const WALKING_REFERENCE_BODY_HEIGHT = resolveActorBodyHeight(walkingActorSource, walkingActorMetadata);
export const DEFAULT_HUMAN_WALK_ASSET = {
  key: "walking-human-light-leather-cropped-v1",
  url: walkSheetUrl,
  animation: createBoardActorAnimation(walkingActorMetadata),
} as const;

// 걷기 시트가 없는 개체는 이동 중에도 자신의 대기를 재생한다.
export const actorWalkingProfiles: Partial<Record<IdleActorKind, {
  sheet: ActorSpriteSheet & {url:string}; direction: Direction; height: number;
}>> = {
  ...Object.fromEntries(Object.entries(registeredBoardAssets('walk')).map(([currentActorId,currentActorSheet])=>[
    currentActorId,{sheet:currentActorSheet,direction:currentActorSheet.animation.data.clips[0].direction,height:currentActorSheet.animation.data.frames[0].rect.height*fieldPlaybackSettings.monster_height_ratio},
  ])),
  human: {sheet: DEFAULT_HUMAN_WALK_ASSET, direction: DEFAULT_HUMAN_WALK_ASSET.animation.data.clips[0].direction, height: WALKING_REFERENCE_BODY_HEIGHT},
};

export function updateBoardActorSprite(actorRenderImage: Phaser.GameObjects.Image, actorScreenDirection: Direction,
  actorPlaybackState: {rest: RestPlaybackSample | null; movement?: number; idle?: number}) {
  // 전투 진입 직후 로딩 중에는 기본 시트를 유지한다. 동료에 플레이어 걷기 시트를 섞지 않는다.
  const companionId=actorRenderImage.getData('storyCompanion');
  const actions=companionId && companionMotion(companionId);
  if(actions && actorRenderImage.scene.textures.exists(actions.idle.sheet.key)) {
    const elapsed=actorRenderImage.scene.time.now+actorRenderImage.getData('idlePhaseOffset');
    const movement=actions.walk && actorRenderImage.scene.textures.exists(actions.walk.sheet.key)
      ? actorPlaybackState.movement : undefined;
    const companionBattleReady=actorRenderImage.getData('companionBattleReady');
    if(movement===undefined && companionBattleReady && actorRenderImage.scene.textures.exists(companionBattleReady.key)){
      playActorSpriteFrame(actorRenderImage,companionBattleReady,elapsed,actorRenderImage.flipX,companionBattleReady.clipId);
      actorRenderImage.setScale(actorRenderImage.getData('actorDisplayHeight')/companionBattleReady.bodyHeight);
      return 'idle';
    }
    return renderCompanionMotion(actorRenderImage,actions,actorRenderImage.getData('actorDisplayHeight'),elapsed,movement);
  }
  const currentActorKind = actorRenderImage.getData("actorIdleKind") as IdleActorKind;
  const currentRestSample=actorPlaybackState.rest;
  const supportsRestPlayback=currentActorKind==='human'||currentActorKind==='human-rest';
  if(supportsRestPlayback&&!currentRestSample)updateActorRestPlayback(actorRenderImage,null);
  const activeActorKind=actorRenderImage.getData('actorIdleKind') as IdleActorKind;
  const selectedWalkProfile=actorWalkingProfiles[activeActorKind];
  const restingActorSheet=supportsRestPlayback?BOARD_IDLE_ASSETS['human-rest']:undefined;
  const selectedActorAction=selectActorSpriteAction<ActorSpriteSheet,'idle'|'walk'|'rest-entry'|'rest-exit'>({
    idle:BOARD_IDLE_ASSETS[activeActorKind],walk:selectedWalkProfile?.sheet,
    'rest-entry':restingActorSheet,'rest-exit':restingActorSheet,
  },{
    'rest-entry':currentRestSample?.actionNameValue==='rest-entry'?currentRestSample.elapsedTimeValue:undefined,
    'rest-exit':currentRestSample?.actionNameValue==='rest-exit'?currentRestSample.elapsedTimeValue:undefined,
    walk:actorPlaybackState.movement,idle:actorPlaybackState.idle??0,
  });
  if(selectedActorAction.action==='rest-entry'||selectedActorAction.action==='rest-exit'){
    updateActorRestPlayback(actorRenderImage,currentRestSample);
    return selectedActorAction.action;
  }
  const savedIdleScaleValue = actorRenderImage.getData("walkingIdleScale");
  if (selectedActorAction.action==='walk' && selectedWalkProfile) {
    const selectedWalkSheet = selectedActorAction.sheet;
    playActorSpriteFrame(actorRenderImage, selectedWalkSheet, selectedActorAction.time,
      actorRenderImage.flipX, selectedWalkSheet.animation.clip("walk", selectedWalkProfile.direction));
    if (savedIdleScaleValue === undefined) actorRenderImage.setData("walkingIdleScale", actorRenderImage.scaleX);
    actorRenderImage.setScale(actorRenderImage.getData("actorDisplayHeight") / selectedWalkProfile.height);
    return "walk";
  }
  if (savedIdleScaleValue !== undefined)
    actorRenderImage.setScale(savedIdleScaleValue).setData("walkingIdleScale", undefined);
  updateActorIdleFrame(actorRenderImage, actorScreenDirection, actorPlaybackState.idle);
  return "idle";
}

import {preloadActorSheets} from '../animation/actorSheetLoader';
import {resolveStoryActorId} from '../story-actors';
import {resolveActorDisplayHeight} from '../animation/actorScale';
import {attachMonsterShadow} from "./monsterField";
import {HUMAN_REST_HEIGHT_RATIO,SLIME_RATIO,MAX_MONSTER_RATIO,ACTOR_CONTACT_SHADOW_CONTRACT,SPRITE_DEPTH_OFFSET} from '@slime/engine/core';
export {HUMAN_REST_HEIGHT_RATIO,SLIME_RATIO,MAX_MONSTER_RATIO,ACTOR_CONTACT_SHADOW_CONTRACT,SPRITE_DEPTH_OFFSET} from '@slime/engine/core';
import {drawActorContactShadow} from '@slime/engine/actor/actorContactShadow';
import { actorWalkingProfiles } from "../animation/walkingActors";
import {HUMAN_BODY_HEIGHT} from "@slime/engine/camera/renderMetrics";
import Phaser from "phaser";
import type { Direction } from "../animation/cellAnimation";
import { ACTOR_IDLE_TEXTURES, BOARD_IDLE_ASSETS, createActorIdleImage, type IdleActorKind } from "../animation/idleActors";
import {drawFieldActorContactShadow} from '../../../packages/field-renderer/field-renderer.mjs';
import {ACTOR_APPEARANCE_ID} from '../../client/actorContract';


export const HUMAN_HEIGHT = HUMAN_BODY_HEIGHT;
export function preloadActors(scene: Phaser.Scene,currentActorResourceKinds:string[] | undefined,onFailure:(error:Error)=>void) {
  const currentSelectedAssets=currentActorResourceKinds?[...new Set(currentActorResourceKinds)].map(currentActorKind=>{
    const currentActorAsset=BOARD_IDLE_ASSETS[currentActorKind as IdleActorKind];
    if(!currentActorAsset)throw Error('등록되지 않은 맵 액터: '+currentActorKind);
    return currentActorAsset;
  }):ACTOR_IDLE_TEXTURES;
  const currentWalkingAssets=Object.entries(actorWalkingProfiles).flatMap(([currentActorId,currentWalkProfile])=>
    currentWalkProfile&&(!currentActorResourceKinds||currentActorResourceKinds.includes(currentActorId))?[currentWalkProfile.sheet]:[]);
  preloadActorSheets(scene,[...currentSelectedAssets,...currentWalkingAssets],onFailure);
}

// 발밑 좌표가 논리 셀이다. 신장 변경은 점유 칸 수에 영향을 주지 않는다.
export function drawActor(g: Phaser.GameObjects.Graphics, x: number, y: number,
  kind: "human" | "slime" | "beast" | "giant", ratio: number, tiles: number, actorScreenDirection: Direction = kind === ACTOR_APPEARANCE_ID.human ? "down_right" : "down_left", actorMonsterTypeId?: string, actorStableIdentifier?: string, actorRestIsActive: boolean = false, outdoor = false, storyCompanionId?: string) {
  if (!Number.isFinite(ratio) || ratio < SLIME_RATIO || ratio > MAX_MONSTER_RATIO)
    throw new Error(`지원하지 않는 몬스터 크기입니다: ${ratio}`);
  if (tiles !== 1 && tiles !== 2) throw new Error(`지원하지 않는 표시 영역입니다: ${tiles}`);
  const standingBodyHeight = resolveActorDisplayHeight(HUMAN_HEIGHT, resolveStoryActorId(actorMonsterTypeId || storyCompanionId), kind === ACTOR_APPEARANCE_ID.human ? 1 : ratio);
  const height = kind === ACTOR_APPEARANCE_ID.human && actorRestIsActive ? standingBodyHeight * HUMAN_REST_HEIGHT_RATIO : standingBodyHeight;
  if (kind === ACTOR_APPEARANCE_ID.human) drawActorContactShadow(g,{x,y});
  const selectedIdleKind = kind === ACTOR_APPEARANCE_ID.human && actorRestIsActive ? ACTOR_APPEARANCE_ID.restingHuman : actorMonsterTypeId && Object.hasOwn(BOARD_IDLE_ASSETS, actorMonsterTypeId)
    ? actorMonsterTypeId as IdleActorKind : kind;
  if (!actorStableIdentifier) throw new Error("개체 대기 ID가 누락되었습니다.");
  const image = createActorIdleImage(g.scene, selectedIdleKind, {x, y}, height, actorScreenDirection, actorStableIdentifier)
    .setDepth(g.depth + SPRITE_DEPTH_OFFSET);
  if (kind !== ACTOR_APPEARANCE_ID.human && !(outdoor && attachMonsterShadow(g,image,BOARD_IDLE_ASSETS[selectedIdleKind].url,x,y,height)))
    drawFieldActorContactShadow(g,{x,y},ACTOR_CONTACT_SHADOW_CONTRACT.profile);
  return { height, image };
}

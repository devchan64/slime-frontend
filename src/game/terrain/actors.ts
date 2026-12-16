import {attachMonsterShadow} from "./monsterField";
import {HUMAN_REST_HEIGHT_RATIO,SLIME_RATIO,MAX_MONSTER_RATIO,ACTOR_CONTACT_SHADOW_CONTRACT,SPRITE_DEPTH_OFFSET} from '../../../packages/field-renderer/render-constants.mjs';
export {HUMAN_REST_HEIGHT_RATIO,SLIME_RATIO,MAX_MONSTER_RATIO,ACTOR_CONTACT_SHADOW_CONTRACT,SPRITE_DEPTH_OFFSET} from '../../../packages/field-renderer/render-constants.mjs';
import {drawCharacterContactShadow} from './characterContactShadow';
import { actorWalkingProfiles } from "../animation/walkingActors";
import {CHARACTER_BODY_HEIGHT} from "./renderMetrics";
import Phaser from "phaser";
import type { Direction } from "../animation/cellAnimation";
import { ACTOR_IDLE_TEXTURES, ACTOR_IDLE_ASSETS, createActorIdleImage, type IdleActorKind } from "../animation/idleActors";
import {drawFieldActorContactShadow} from '../../../packages/field-renderer/field-renderer.mjs';

export const HUMAN_HEIGHT = CHARACTER_BODY_HEIGHT;
export function preloadActors(scene: Phaser.Scene,currentActorResourceKinds?:string[]) {
  const currentSelectedAssets=currentActorResourceKinds?[...new Set(currentActorResourceKinds)].map(currentActorKind=>{
    const currentActorAsset=ACTOR_IDLE_ASSETS[currentActorKind as IdleActorKind];
    if(!currentActorAsset)throw Error('등록되지 않은 맵 액터: '+currentActorKind);
    return currentActorAsset;
  }):ACTOR_IDLE_TEXTURES;
  const currentWalkingAssets=Object.entries(actorWalkingProfiles).flatMap(([currentActorId,currentWalkProfile])=>
    currentWalkProfile&&(!currentActorResourceKinds||currentActorResourceKinds.includes(currentActorId))?[currentWalkProfile.sheet]:[]);
  for (const { key, url } of [...currentSelectedAssets,...currentWalkingAssets]) scene.load.image(key, url);
}

// 발밑 좌표가 논리 셀이다. 사람은 머리 1 : 몸통 2 : 다리 2의 5등신이다.
export function drawActor(g: Phaser.GameObjects.Graphics, x: number, y: number,
  kind: "human" | "slime" | "beast" | "giant", ratio: number, tiles: number, actorScreenDirection: Direction = kind === "human" ? "down_right" : "down_left", actorMonsterTypeId?: string, actorStableIdentifier?: string, actorRestIsActive: boolean = false, outdoor = false) {
  if (!Number.isFinite(ratio) || ratio < SLIME_RATIO || ratio > MAX_MONSTER_RATIO)
    throw new Error(`지원하지 않는 몬스터 크기입니다: ${ratio}`);
  if (tiles !== 1 && tiles !== 2) throw new Error(`지원하지 않는 표시 영역입니다: ${tiles}`);
  const height = kind === "human" ? HUMAN_HEIGHT * (actorRestIsActive ? HUMAN_REST_HEIGHT_RATIO : 1) : HUMAN_HEIGHT * ratio;
  if (kind === 'human') drawCharacterContactShadow(g,{x,y});
  const selectedIdleKind = kind === "human" && actorRestIsActive ? "human-rest" : actorMonsterTypeId && Object.hasOwn(ACTOR_IDLE_ASSETS, actorMonsterTypeId)
    ? actorMonsterTypeId as IdleActorKind : kind;
  if (!actorStableIdentifier) throw new Error("개체 대기 ID가 누락되었습니다.");
  const image = createActorIdleImage(g.scene, selectedIdleKind, {x, y}, height, actorScreenDirection, actorStableIdentifier)
    .setDepth(g.depth + SPRITE_DEPTH_OFFSET);
  if (kind !== "human" && !(outdoor && attachMonsterShadow(g,image,ACTOR_IDLE_ASSETS[selectedIdleKind].url,x,y,height)))
    drawFieldActorContactShadow(g,{x,y},ACTOR_CONTACT_SHADOW_CONTRACT.profile);
  return { height, image };
}

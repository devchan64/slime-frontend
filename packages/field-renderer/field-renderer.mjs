import * as field from '@slime/engine/field';
import { courtyardWall, wallJoins } from './surface-policy.mjs';
export * from '@slime/engine/field';
export {gameSurfacePolicy} from './surface-policy.mjs';
// 검수 화면도 게임과 같은 시점 좌표, 고도, 발 기준점을 사용한다.
export {toView, rotatedSurface} from '@slime/engine/camera/rotation';
export {project as projectGameCell, cliffFaces, MAP_ORIGIN} from '@slime/engine/camera/elevation';
export {resolveActorSpriteMirror, HUMAN_SCREEN_DIRECTION} from '@slime/engine/actor/facing';
export {applyActorSpriteAnchor} from '@slime/engine/actor/actorSpriteEngine';


// 게임과 검수 번들에서 같은 돌담에만 열 정렬 규칙을 부여한다.
function gameScenery(record, map) {
  return record.textureKey === courtyardWall ? { ...record, alignToColumn: true, columnJoins: wallJoins(record,map) } : record;
}

export function resolveFieldSceneryPlacement(record, center, options) {
  return field.resolveFieldSceneryPlacement(gameScenery(record), center, options);
}

export function resolveFieldSceneryDepth(record, surface, options) {
  return field.resolveFieldSceneryDepth(gameScenery(record), surface, options);
}

export function drawFieldSceneryObject(scene, record, screen, depth, tower, options) {
  return field.drawFieldSceneryObject(scene, gameScenery(record,options?.shadowSurface), screen, depth, tower, options);
}

export function drawBillboardContactShadow(scene, record, screen, depth, options) {
  return field.drawBillboardContactShadow(scene, gameScenery(record,options?.shadowSurface), screen, depth, options);
}

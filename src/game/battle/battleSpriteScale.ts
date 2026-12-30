import {battleSheetScale} from '@slime/engine/battle/actionLayout';
import {hasActorHeightProfile} from '../animation/actorScale';
import {combatGuideHeights} from '../animation/monster-source-catalog';
import {battleSheetScales} from '../animation/monster-settings-catalog';
import {battleMonsterKind} from '../animation/monsterProfiles';
import {ACTOR_APPEARANCE_ID} from '../../client/actorContract';
import {ACTOR_CLIP_ACTION} from '../animation/clipContract';

const MIN_BATTLE_NAME_PX = 14;

/** 전투 구도가 배우를 축소해도 이름은 화면에서 읽을 수 있는 크기로 유지한다. */
export function battleNameScale(layoutScale:number, fontSize:number, cameraZoom:number, canvas:Pick<HTMLCanvasElement,'width'|'clientWidth'>):number {
  // 고해상도 캔버스의 내부 픽셀을 CSS 픽셀로 환산한다. 숨겨진 동안은 원래 배율을 사용한다.
  const displayRatio = canvas.width > 0 && canvas.clientWidth > 0 ? canvas.clientWidth / canvas.width : 1;
  return Math.max(layoutScale, MIN_BATTLE_NAME_PX / (fontSize * cameraZoom * displayRatio));
}

// v1 각 8프레임에서 알파 128 초과 픽셀 수의 중앙값. 자세에 따라 배율이 흔들리지 않도록
// 동작별로 한 번만 면적비를 길이비로 환산한다. 발 앵커와 프레임별 자세는 그대로 둔다.
const BEAST_SHEET_VERSION = 'v1';
const BEAST_SILHOUETTE_AREA = {
  ready: 31355,
  attack: 37381,
  hurt: 30162.5,
} as const;

export function battleSpriteScale(kind:string,action:'ready'|'attack'|'hurt',version:string):number {
  const baseVersion=version.split('.edit-')[0];
  if (battleMonsterKind(kind) === ACTOR_APPEARANCE_ID.beast && baseVersion === BEAST_SHEET_VERSION) {
    return Math.sqrt(BEAST_SILHOUETTE_AREA.ready / BEAST_SILHOUETTE_AREA[action]);
  }
  return battleSheetScales[`${battleMonsterKind(kind)}/${action}-${baseVersion}`] ?? 1;
}

/** 전투자 체급과 시트별 기준 신체 높이를 양쪽 화면에 같은 방식으로 적용한다. */
export function calculateBattleActorSheetScale(options:{actorKind:string;action:'idle'|'attack'|'hurt';version:string;bodyHeight:number;baseScale:number;playerAttackBodyHeight:number}):number {
  if(options.actorKind===ACTOR_APPEARANCE_ID.human||options.actorKind===ACTOR_APPEARANCE_ID.player){
    if(options.action===ACTOR_CLIP_ACTION.attack){
      if(!Number.isFinite(options.playerAttackBodyHeight)||options.playerAttackBodyHeight<=0)throw Error('공격 시트의 기준 신체 높이가 올바르지 않습니다.');
      return battleSheetScale(options.bodyHeight,options.playerAttackBodyHeight);
    }
    return options.baseScale;
  }
  const kind=battleMonsterKind(options.actorKind);
  const action=options.action===ACTOR_CLIP_ACTION.idle?'ready':options.action;
  // 머리 기준과 배치 앵커로 보정한 신장에는 이전 시트 배율을 중복 적용하지 않는다.
  const guide=combatGuideHeights[`${kind}/${action}-${options.version.split('.edit-')[0]}`];
  return battleSheetScale(options.bodyHeight,hasActorHeightProfile(kind)?guide:undefined,
    options.baseScale,battleSpriteScale(kind,action,options.version));
}

/** 엔진의 전투 API와 게임별 카탈로그를 관리도구용 번들로 결합한다. */
export {createBattleActorImage,renderBattleSceneFrame,placeBattleActors,createBattleActorLabel,calculateBattleActorBounds} from '@slime/engine/battle/battleActorRenderer';
export {createBattleStage} from '@slime/engine/battle/battleBackdrop';
export {readBattleSpriteGeometry} from '@slime/engine/battle/spriteGeometry';
export {BATTLE_PRESENTATION_DEFINITION} from '../../src/game/battle/actionDefinitions';
export {CellAnimation,firstHitMarkerFrame,hitMarkerFrames,hurtMarkerOffset} from '../../src/game/animation/cellAnimation';
export {createBoardActorAnimation} from '../../src/game/animation/boardAnimation';
export {bindCellTexture} from '../../src/game/animation/cellActor';
export {calculateMonsterReadyScale,calculateMonsterIdleScale,resolveActorDisplayHeight} from '../../src/game/animation/actorScale';
export {resolveActorBodyHeight} from '../../src/game/animation/actorBodyHeight';
export {calculateBattleActorSheetScale} from '../../src/game/battle/battleSpriteScale';
export {ACTOR_SIZES} from '../../src/game/terrain/sizes';
export {registeredMonsterBattleSheetPath,MONSTER_BATTLE_OPTIONS} from '../../src/game/animation/monsterBattleMetadata';
export {resolveActorArtworkDirection} from '../../src/game/animation/facing';
export {battleSheetScale,shouldMirrorPresentationActor,calculateBattleViewport} from '@slime/engine/battle/actionLayout';
export {prepareBattlePlayback,sampleBattleCombatant,advanceBattlePlayback,hasPresentationPlaybackCompleted} from '@slime/engine/battle/actionTimeline';
export {BATTLE_BACKGROUND_OPTIONS} from 'virtual:battle-background-catalog';

import {registeredMonsterSheets as fieldSheets} from '../../src/game/animation/monster-field-catalog';
export {combatSheetId} from '../../src/game/animation/monsterProfiles';
import {combatActorKind} from '../../src/game/animation/monsterProfiles';
import {ACTOR_CLIP_ACTION} from '../../src/game/animation/clipContract';


export function registeredMonsterIdlePath(id:string){
  const sheet=fieldSheets.find(s=>s.id===combatActorKind(id)&&s.action===ACTOR_CLIP_ACTION.idle);
  if(!sheet)return undefined;
  return `assets/sprites/monsters/registered/${id}/${sheet.folder}/sheet.png`;
}

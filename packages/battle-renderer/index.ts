/** 게임 소유 구현을 관리도구 배포본으로 내보내는 진입점. */
export {createBattleActorImage,renderBattleSceneFrame,placeBattleActors,createBattleActorLabel,calculateBattleActorBounds} from '../../src/game/battle/battleActorRenderer';
export {createBattleStage} from '../../src/game/battle/battleBackdrop';
export {readBattleSpriteGeometry} from '../../src/game/battle/spriteGeometry';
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
export {shouldMirrorPresentationActor,calculateBattleViewport} from '../../src/game/battle/actionLayout';
export {prepareBattlePlayback,sampleBattleCombatant,advanceBattlePlayback,hasPresentationPlaybackCompleted} from '../../src/game/battle/actionTimeline';
export {BATTLE_BACKGROUND_OPTIONS} from 'virtual:battle-background-catalog';

import {registeredMonsterSheets as fieldSheets} from '../../src/game/animation/monster-field-catalog';
export {combatSheetId} from '../../src/game/animation/monsterProfiles';
import {combatActorKind} from '../../src/game/animation/monsterProfiles';

export function registeredMonsterIdlePath(id:string){
  const sheet=fieldSheets.find(s=>s.id===combatActorKind(id)&&s.action==='idle');
  if(!sheet)return undefined;
  return `assets/sprites/monsters/registered/${id}/${sheet.folder}/sheet.png`;
}

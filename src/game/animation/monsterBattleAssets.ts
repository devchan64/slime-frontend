import {CellAnimation} from './cellAnimation';
import {registeredMonsterSheets,registeredBattleUrls} from './monster-battle-catalog';
export {battleMonsterKind} from './monsterProfiles';

export type MonsterBattleAsset = {key:string; animation:CellAnimation; url:()=>string};
function registeredBattleAssets(selectedActionName:string):Record<string,MonsterBattleAsset>{
  return Object.fromEntries(registeredMonsterSheets.filter(currentSheetRecord=>currentSheetRecord.action===selectedActionName)
    .map(currentSheetRecord=>[currentSheetRecord.id,{
      key:selectedActionName+'-'+currentSheetRecord.id,animation:new CellAnimation(currentSheetRecord.meta),url:registeredBattleUrls[currentSheetRecord.urlIndex],
    }]));
}

export const MONSTER_READY_ASSETS=registeredBattleAssets('ready');
export const MONSTER_ATTACK_ASSETS=registeredBattleAssets('attack');
export const MONSTER_HURT_ASSETS=registeredBattleAssets('hurt');
export const MONSTER_HIDE_ASSETS=registeredBattleAssets('hide');
export const MONSTER_RELEASE_ASSETS=registeredBattleAssets('release');

import type {Battle, State} from './types';
import {BATTLE_UNIT_SIDE} from './actorContract';
import {BATTLE_WIN} from './gameContract';

const RECENT_FIELD_MONSTER = 'slime.recentFieldMonster';
type BattleResultRecord = State['me']['lastResult'];

// 같은 탭에서 직접 본 야외 승리 한 건만 보관한다. 캐릭터명과 전투 원문은 저장하지 않는다.
export function rememberFieldMonster(playerId:string, battle:Battle | undefined, result:BattleResultRecord) {
  try {
    sessionStorage.removeItem(RECENT_FIELD_MONSTER);
    if (!battle || battle.storySceneId || result?.storySceneId || result?.result !== BATTLE_WIN ||
        !result.battleId || result.battleId !== battle.id || !result.finalAction?.targetId) return;
    const defeatedMonster = battle.units.find(unit => unit.id === result.finalAction?.targetId);
    if (!defeatedMonster || defeatedMonster.side !== BATTLE_UNIT_SIDE.enemy || defeatedMonster.owner !== null ||
        defeatedMonster.storyOpponent || !hasMonsterText(defeatedMonster.name)) return;
    const {id, name, nameTranslations} = defeatedMonster;
    sessionStorage.setItem(RECENT_FIELD_MONSTER, JSON.stringify({
      playerId, battleId:battle.id, id, name, nameTranslations,
    }));
  } catch {
    // 저장이 차단된 환경에서도 전투 리포트는 계속 연다.
  }
}

function hasMonsterText(value:unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function recallFieldMonster(playerId:string, result:BattleResultRecord) {
  if (!playerId || result?.result !== BATTLE_WIN || result.storySceneId ||
      !result.battleId || !result.finalAction?.targetId) return null;
  try {
    const storedMonster = JSON.parse(sessionStorage.getItem(RECENT_FIELD_MONSTER) ?? 'null');
    if (storedMonster?.playerId !== playerId || storedMonster.battleId !== result.battleId ||
        storedMonster.id !== result.finalAction.targetId) return null;
    const {name, nameTranslations} = storedMonster;
    if (!hasMonsterText(name)) return null;
    if (nameTranslations !== undefined && (!hasMonsterText(nameTranslations?.ko) || !hasMonsterText(nameTranslations?.en))) return null;
    return {playerId, battleId:result.battleId, units:[{
      id:result.finalAction.targetId, name, owner:null,
      nameTranslations:nameTranslations && {ko:nameTranslations.ko, en:nameTranslations.en},
    }]};
  } catch {
    return null;
  }
}

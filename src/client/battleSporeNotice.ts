import {isHealthDepleted} from './health-state.mjs';
import type {Unit} from './types';

export const BATTLE_SPORE_PHASE = {warning: 'warning', ready: 'ready', spent: 'spent'} as const;
export type BattleSporePhase = typeof BATTLE_SPORE_PHASE[keyof typeof BATTLE_SPORE_PHASE];

const SPORE_NOTICE_KEYS = {
  warning: 'battle.sporeWarning',
  ready: 'battle.sporeReady',
  poison: 'battle.sporePoison',
} as const;

type BattleSporeNotice = {
  id: string;
  key: typeof SPORE_NOTICE_KEYS[keyof typeof SPORE_NOTICE_KEYS];
  noticeParameters: {name: string; count: number};
};

export function battleSporeNotices(battleUnitList: Unit[]) {
  return battleUnitList.flatMap<BattleSporeNotice>(currentBattleUnit => {
    if (isHealthDepleted(currentBattleUnit)) return [];
    const {id, name, sporePhase, sporePoisonActions = 0} = currentBattleUnit;
    const noticeParameters = {name, count: sporePoisonActions};
    if (sporePhase === BATTLE_SPORE_PHASE.warning || sporePhase === BATTLE_SPORE_PHASE.ready) {
      return [{id, key: SPORE_NOTICE_KEYS[sporePhase], noticeParameters}];
    }
    if (Number.isInteger(sporePoisonActions) && sporePoisonActions > 0) {
      return [{id, key: SPORE_NOTICE_KEYS.poison, noticeParameters}];
    }
    return [];
  });
}

import {spectatorTurnIndex} from '../game/battle/unitAppearance';
import type { Battle, State, Appearance } from './types';
import {ACTOR_APPEARANCE_ID, GUILD_NOVICE_ROLE} from './actorContract';


/** 이전 v1 원문은 보존하고, 새 번역 계약은 두 언어를 모두 검증한다. */
function localizedActorName<T extends Appearance & {name?: string}>(monster: T, locale: 'ko' | 'en'): T {
  const names = monster.nameTranslations;
  if (names === undefined) return monster;
  if (!names || typeof names !== 'object' || Object.keys(names).sort().join() !== 'en,ko'
      || Object.values(names).some(name => typeof name !== 'string' || !name.trim()))
    throw new Error('개체 이름에는 유효한 한국어·영어 번역이 필요합니다.');
  return {...monster, name: names[locale]};
}

export const localizedMonster = localizedActorName;

const UNKNOWN_MONSTER_NAME = 'field.monster';
const LEGACY_FIELD_NAME = {
  slime: 'field.legacyslime', beast: 'field.legacybeast', giant: 'field.legacygiant', human: UNKNOWN_MONSTER_NAME,
} as const;

// 구형 필드에서 종류와 외형을 모두 생략하면 렌더러가 기본 슬라임을 그린다.
function baseFieldName(monster: Appearance & {name?: string}, translate: (key: string) => string) {
  if (monster.name?.trim()) return monster.name;
  if (monster.monsterTypeId && monster.monsterTypeId !== ACTOR_APPEARANCE_ID.slime) return translate(UNKNOWN_MONSTER_NAME);
  return translate(LEGACY_FIELD_NAME[monster.appearance ?? ACTOR_APPEARANCE_ID.slime]);
}

const MUTATION_KEYS = {
  harden: ['field.hardenClue', 'battle.harden'],
  elastic: ['field.elasticClue', 'battle.elastic'],
  absorb: ['field.absorbClue', 'battle.absorb'],
} as const;

const FIELD_RISK_KEYS = {
  CAUTION: 'field.riskCaution',
  CHALLENGE: 'field.riskChallenge',
} as const;

export function fieldMonsterName(
  monster: Appearance & {name?: string; riskLabel?: keyof typeof FIELD_RISK_KEYS},
  translate: (key: string) => string,
) {
  const name = baseFieldName(monster, translate);
  const {worldMutation, riskLabel} = monster;
  const clues = [];
  if (worldMutation && Object.hasOwn(MUTATION_KEYS, worldMutation)) {
    clues.push(translate(MUTATION_KEYS[worldMutation][0]));
  }
  if (riskLabel && Object.hasOwn(FIELD_RISK_KEYS, riskLabel)) {
    clues.push(translate(FIELD_RISK_KEYS[riskLabel]));
  }
  if (!clues.length) return name;
  const suffix = ' · ' + clues.join(' · ');
  return name.endsWith(suffix) ? name : name + suffix;
}

export function battleMutation(unit: Appearance & {hardeningSpent?:boolean}, translate: (key:string)=>string) {
  const trait = unit.worldMutation;
  if (!trait || !Object.hasOwn(MUTATION_KEYS, trait)) return '';
  return translate(unit.hardeningSpent ? 'battle.hardenSpent' : MUTATION_KEYS[trait][1]);
}

export type BattleNameSource = Pick<Battle['units'][number],
  'id' | 'name' | 'owner' | 'nameTranslations' | 'npcRole' | 'storyOpponent' |
  'storyCompanion' | 'monsterTypeId' | 'appearance'>;

export function localizedBattleUnit<T extends BattleNameSource>(battleUnitRecord: T, displayLanguageCode: 'ko' | 'en'): T {
  const {npcRole, owner, storyOpponent, storyCompanion, monsterTypeId, appearance} = battleUnitRecord;
  const hasRegisteredName = npcRole === GUILD_NOVICE_ROLE ||
    (!owner && (storyOpponent || storyCompanion || monsterTypeId || appearance || owner === null));
  return hasRegisteredName ? localizedActorName(battleUnitRecord, displayLanguageCode) : battleUnitRecord;
}

export function localizedBattle(battle: Battle, locale: 'ko' | 'en'): Battle {
  return {...battle, units: battle.units.map(battleUnitRecord => localizedBattleUnit(battleUnitRecord, locale))};
}

export function localizedSpectatorBattle(view:State['spectating'], locale:'ko'|'en'):State['spectating'] {
  if(!view)return view;
  const units=view.units.map(unit=>localizedActorName(unit,locale));
  const currentActorIndex=spectatorTurnIndex(view);
  const currentActor=currentActorIndex===null ? view.currentActor : units[currentActorIndex]?.name ?? view.currentActor;
  const actions=view.actions.map(entry=>{
    const index=entry.actorIndex ?? entry.presentation?.actorIndex;
    return index===undefined ? entry : {...entry,actor:units[index]?.name ?? entry.actor};
  });
  return {...view,units,currentActorIndex,currentActor,actions};
}

export function localizedMonsters(state: State, locale: 'ko' | 'en', translate?: (key: string) => string): State {
  const monsters = state.monsters.map(monster => {
    const localized = localizedMonster(monster, locale);
    const indicator = monster.combatIndicator;
    return {
      ...localized,
      ...(translate ? {name: fieldMonsterName(localized, translate)} : {}),
      ...(indicator ? {combatIndicator: {...indicator, label: indicator.labelTranslations[locale]}} : {}),
    };
  });
  return {...state, monsters, battle: state.battle ? localizedBattle(state.battle, locale) : state.battle};
}

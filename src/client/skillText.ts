export type EscortEffect = 'protect' | 'rally_guard' | 'swap_positions';
export const escortActionLabels = {
  protect: 'battle.protect', rally_guard: 'battle.rallyGuard', swap_positions: 'battle.swapPositions',
} as const satisfies Record<EscortEffect, string>;
export const escortMessages = {
  protect: 'battle.protectEffect', rally_guard: 'battle.rallyGuardEffect', swap_positions: 'battle.swapEffect',
} as const;
export type SkillText = { name: string; description: string };
export const SKILL_EFFECT_TYPE = {
  crouch: 'crouch',
  retreat: 'retreat',
  skillGuard: 'skill_guard',
  swordReaction: 'sword_reaction',
  physicalDamage: 'physical_damage',
  physicalDrain: 'physical_drain',
  magicDamage: 'magic_damage',
  healing: 'healing',
  barrier: 'magicBarrier',
  weakness: 'magicWeakness',
} as const;
export const CHARGE_ACTION = 'short_charge';
export function selfActionMessage(effect?: string) {
  if (effect === SKILL_EFFECT_TYPE.crouch) return 'battle.crouchEffect';
  if (effect === SKILL_EFFECT_TYPE.retreat) return 'battle.retreatEffect';
  return undefined;
}
type SkillEffect = typeof SKILL_EFFECT_TYPE[keyof typeof SKILL_EFFECT_TYPE] | EscortEffect;
const supportedEffects = new Set<string>([...Object.values(SKILL_EFFECT_TYPE), ...Object.keys(escortMessages)]);

export type SkillActionProgression = {
  actionId: string; name: string; requiredLevel: number; apCost: number;
  powerBasisPoints: number; minimumAttackBonus?: number; defenseBasisPoints?: number; requiredEquipment: 'longsword' | 'two_handed_sword' | null;
  requiredToolId?: string; requiredToolNames?: Record<"ko" | "en", string>;
  growthBasisPoints?: number; powerCapBasisPoints?: number;
  effect?: SkillEffect;
  minimumRange?: number; maximumRange?: number; drainBasisPoints?: number; requiresFeedingAnatomy?: boolean;
};

// 흘리기처럼 레벨당 만분율이 소수인 경우 서버와 같이 누적 후 한 번만 내린다.
export function trainedActionPower(currentActionDefinition: SkillActionProgression, currentSkillLevel: number) {
  const trainedLevelCount = Math.max(0, currentSkillLevel - currentActionDefinition.requiredLevel);
  return Math.floor(Math.min(currentActionDefinition.powerCapBasisPoints ?? Infinity,
    currentActionDefinition.powerBasisPoints + trainedLevelCount * (currentActionDefinition.growthBasisPoints ?? 0)));
}

const LEGACY_GAP_THRUST = 'longsword_gap_thrust';
const LEGACY_THRUST_DEFENSE_RATE = 5000;
const FULL_DEFENSE_BASIS_POINTS = 10000;
const BASIS_POINTS_PER_PERCENT = 100;
const DEFENSE_MODIFIER_MESSAGES = {
  penetration: 'player.actionDefensePenetration',
  applied: 'player.actionDefenseRate',
} as const;

type SkillDefenseInput = Pick<SkillActionProgression, 'actionId' | 'defenseBasisPoints'>;

/** 이전 응답에만 동작별 기본값을 적용한다. 반영률 0은 완전 관통, 100%는 일반 방어다. */
export function skillDefenseModifier(currentSkillAction: SkillDefenseInput) {
  const {actionId, defenseBasisPoints} = currentSkillAction;
  const appliedDefenseRate = defenseBasisPoints === undefined
    ? (actionId === LEGACY_GAP_THRUST ? LEGACY_THRUST_DEFENSE_RATE : FULL_DEFENSE_BASIS_POINTS)
    : defenseBasisPoints;
  if (!Number.isSafeInteger(appliedDefenseRate) || appliedDefenseRate < 0)
    throw new Error(`스킬 방어력 반영률이 올바르지 않습니다. ${actionId}`);
  if (appliedDefenseRate === FULL_DEFENSE_BASIS_POINTS) return null;
  if (appliedDefenseRate > FULL_DEFENSE_BASIS_POINTS)
    return {message: DEFENSE_MODIFIER_MESSAGES.applied, percent: appliedDefenseRate / BASIS_POINTS_PER_PERCENT};
  return {
    message: DEFENSE_MODIFIER_MESSAGES.penetration,
    percent: (FULL_DEFENSE_BASIS_POINTS - appliedDefenseRate) / BASIS_POINTS_PER_PERCENT,
  };
}

export type SkillDefinition = SkillText & {
  id: string; icon: string; initial?: boolean;
  actions?: SkillActionProgression[];
  translations?: Record<"ko" | "en", SkillText>;
};

function hasValidSkillRange({effect, minimumRange, maximumRange}: SkillActionProgression) {
  if (effect === SKILL_EFFECT_TYPE.skillGuard || selfActionMessage(effect)) return minimumRange === 0 && maximumRange === 0;
  return minimumRange !== undefined && maximumRange !== undefined
    && Number.isSafeInteger(minimumRange) && Number.isSafeInteger(maximumRange)
    && minimumRange >= 0 && maximumRange >= 1 && minimumRange <= maximumRange;
}

/** 번역 없는 이전 v1 정의는 원문을 보존하고 불완전한 새 계약은 거절한다. */
export function localizedSkill(definition: SkillDefinition, locale: "ko" | "en"): SkillDefinition {
  if (definition.actions !== undefined) {
    if (!Array.isArray(definition.actions)) throw new Error(`스킬 액션 목록이 올바르지 않습니다: ${definition.id}`);
    const currentActionIdentifiers = new Set<string>();
    for (const currentActionDefinition of definition.actions) {
      if (!currentActionDefinition || typeof currentActionDefinition.actionId !== 'string' || !currentActionDefinition.actionId.trim()
          || typeof currentActionDefinition.name !== 'string' || !currentActionDefinition.name.trim()
          || !['longsword','two_handed_sword',null].includes(currentActionDefinition.requiredEquipment)
          || ![currentActionDefinition.requiredLevel,currentActionDefinition.apCost,currentActionDefinition.powerBasisPoints]
            .every(currentPositiveInteger => Number.isSafeInteger(currentPositiveInteger) && currentPositiveInteger > 0)
          || (currentActionDefinition.minimumAttackBonus !== undefined &&
            (!Number.isSafeInteger(currentActionDefinition.minimumAttackBonus) || currentActionDefinition.minimumAttackBonus < 1))
          || currentActionIdentifiers.has(currentActionDefinition.actionId))
        throw new Error(`스킬 액션 정의가 올바르지 않습니다: ${definition.id}`);
      const {requiredToolId, requiredToolNames} = currentActionDefinition;
      if (requiredToolId !== undefined || requiredToolNames !== undefined) {
        if (typeof requiredToolId !== 'string' || !requiredToolId.trim()
            || ![requiredToolNames?.ko, requiredToolNames?.en].every(name => typeof name === 'string' && name.trim()))
          throw new Error(`스킬 도구 정보가 올바르지 않습니다: ${definition.id}`);
      }
      skillDefenseModifier(currentActionDefinition);
      if (currentActionDefinition.effect !== undefined) {
        if (!supportedEffects.has(currentActionDefinition.effect)
            || !hasValidSkillRange(currentActionDefinition)
            || !Number.isSafeInteger(currentActionDefinition.drainBasisPoints) || currentActionDefinition.drainBasisPoints! < 0 || currentActionDefinition.drainBasisPoints! > 10000
            || typeof currentActionDefinition.requiresFeedingAnatomy !== 'boolean')
          throw new Error(`스킬 효과 정의가 올바르지 않습니다: ${definition.id}`);
      }
      currentActionIdentifiers.add(currentActionDefinition.actionId);
    }
  }
  if (definition.translations === undefined) return definition;
  const pair = definition.translations;
  if (!pair || typeof pair !== "object" || Object.keys(pair).sort().join() !== "en,ko")
    throw new Error(`스킬 번역 언어가 올바르지 않습니다: ${definition.id}`);
  for (const text of Object.values(pair)) {
    if (!text || typeof text !== "object" || Object.keys(text).sort().join() !== "description,name"
        || typeof text.name !== "string" || !text.name.trim()
        || typeof text.description !== "string" || !text.description.trim())
      throw new Error(`스킬 번역이 누락되었습니다: ${definition.id}`);
  }
  return { ...definition, ...pair[locale] };
}

const SKILL_DEFINITIONS = [
  { id: "physical_activity", name: "신체활동", icon: "◇", description: "걷기·달리기·뛰기·주먹질·발차기 · 레벨 1부터 일반 공격 스킬 포함" },
  { id: "literacy", name: "문해", icon: "▱", description: "읽고 쓰는 능숙함" },
  { id: "speaking", name: "말하기", icon: "✧", description: "말로 표현하고 전달하는 능숙함" },
] as const;

/** 이전 v1 서버가 생성 시 지급한 스킬의 정의를 생략할 때만 기본 정의를 사용한다. */
export function ownedSkillDefinition(id: string, definitions?: Record<string, SkillDefinition>): SkillDefinition | undefined {
  return definitions?.[id] ?? SKILL_DEFINITIONS.find(skill => skill.id === id);
}

export function formatSkillRangeText(minimumRange:number, maximumRange:number,
  translateSkillRange:(key:string,values?:Record<string,number>)=>string) {
  if (minimumRange !== maximumRange) {
    return translateSkillRange('player.actionRange', {minimum:minimumRange, maximum:maximumRange});
  }
  return minimumRange === 1 ? translateSkillRange('player.actionRangeOne')
    : translateSkillRange('player.actionRangeFixed', {minimum:minimumRange});
}

// 표시만 소수 둘째 자리로 반올림한다. 아주 작은 양수는 0으로 표시하지 않는다.
export function displayPowerMultiplier(basisPoints:number) {
  const exact = basisPoints / 10000;
  const rounded = Math.round(basisPoints / 100) / 100;
  return rounded === exact || rounded === 0 ? String(exact) : '≈' + rounded;
}

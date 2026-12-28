export type EscortEffect = 'protect' | 'rally_guard' | 'swap_positions';
export const escortActionLabels = {
  protect: 'battle.protect', rally_guard: 'battle.rallyGuard', swap_positions: 'battle.swapPositions',
} as const satisfies Record<EscortEffect, string>;
export const escortMessages = {
  protect: 'battle.protectEffect', rally_guard: 'battle.rallyGuardEffect', swap_positions: 'battle.swapEffect',
} as const;
export type SkillText = { name: string; description: string };
export type SkillActionProgression = {
  actionId: string; name: string; requiredLevel: number; apCost: number;
  powerBasisPoints: number; defenseBasisPoints?: number; requiredEquipment: 'longsword' | 'two_handed_sword' | null;
  growthBasisPoints?: number; powerCapBasisPoints?: number;
  effect?: 'skill_guard' | 'sword_reaction' | 'physical_damage' | 'physical_drain' | 'magic_damage' | 'healing' | EscortEffect;
  minimumRange?: number; maximumRange?: number; drainBasisPoints?: number; requiresFeedingAnatomy?: boolean;
};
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
          || currentActionIdentifiers.has(currentActionDefinition.actionId))
        throw new Error(`스킬 액션 정의가 올바르지 않습니다: ${definition.id}`);
      skillDefenseModifier(currentActionDefinition);
      if (currentActionDefinition.effect !== undefined) {
        if (!['physical_damage','physical_drain','magic_damage','healing',...Object.keys(escortMessages)].includes(currentActionDefinition.effect)
            || !Number.isSafeInteger(currentActionDefinition.minimumRange) || currentActionDefinition.minimumRange! < 0
            || !Number.isSafeInteger(currentActionDefinition.maximumRange) || currentActionDefinition.maximumRange! < 1
            || currentActionDefinition.minimumRange! > currentActionDefinition.maximumRange!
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

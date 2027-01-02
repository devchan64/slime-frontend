import type { State } from "../client/types";

type PlayerGrowthState = Pick<State["me"], "attributes" | "skills" | "growthQuotes" | "skillGrowthBaselines" | "attributeGrowthBaselines">;
const GROWTH_COST_DIVISOR = 4n;
export const ATTRIBUTE_GROWTH_CATEGORY = "attributes";
export const SKILL_GROWTH_CATEGORY = "skills";
const POSITIVE_COST_PATTERN = /^[1-9][0-9]*$/;

/** 비용표가 없는 이전 응답에만 기존 공식을 적용한다. 일부만 누락된 비용표는 혼용하지 않는다. */
export function readPlayerGrowthCost(currentPlayerState: PlayerGrowthState, selectedSkillId?: string) {
  const { growthQuotes, attributes, skills, skillGrowthBaselines, attributeGrowthBaselines } = currentPlayerState;
  if (growthQuotes === undefined) {
    return selectedSkillId === undefined
      ? growthCost(ATTRIBUTE_GROWTH_CATEGORY, attributes, skills, skillGrowthBaselines, undefined, attributeGrowthBaselines)
      : growthCost(SKILL_GROWTH_CATEGORY, attributes, skills, skillGrowthBaselines, selectedSkillId);
  }
  const currentGrowthQuote = selectedSkillId === undefined
    ? growthQuotes?.attributes
    : growthQuotes?.skills?.[selectedSkillId];
  if (!currentGrowthQuote || !Number.isSafeInteger(currentGrowthQuote.count) || currentGrowthQuote.count < 0 ||
      typeof currentGrowthQuote.cost !== "string" || !POSITIVE_COST_PATTERN.test(currentGrowthQuote.cost)) {
    throw new Error("서버의 성장 비용이 올바르지 않습니다.");
  }
  return { count: currentGrowthQuote.count, cost: Number(currentGrowthQuote.cost), label: currentGrowthQuote.cost };
}

/** 지급 당시 기준 레벨을 제외한 실제 성장 횟수를 합산한다. */
export function growthCost(category: "attributes" | "skills", attributes: Record<string, number>, skills: Record<string, number>, baselines: Record<string, number> = {}, skillId?: string, attributeGrowthBaselines?: Record<string, number>) {
  if (category === SKILL_GROWTH_CATEGORY && (skillId === undefined || !Object.hasOwn(skills, skillId))) throw new Error('비용을 확인할 보유 지식이 필요합니다.');
  const levels = Object.values(attributes);
  if (levels.some(level => !Number.isSafeInteger(level) || level < 1)) throw new Error('성장 레벨이 올바르지 않습니다.');
  let count = category === ATTRIBUTE_GROWTH_CATEGORY ? Object.entries(attributes).reduce((totalGrowthCount, [currentAttributeName, currentAttributeLevel]) => {
    const initialAttributeLevel = attributeGrowthBaselines === undefined ? 1 : attributeGrowthBaselines[currentAttributeName];
    if (!Number.isSafeInteger(initialAttributeLevel) || initialAttributeLevel < 1 || initialAttributeLevel > currentAttributeLevel) {
      throw new Error('시작 능력치가 올바르지 않습니다.');
    }
    return totalGrowthCount + currentAttributeLevel - initialAttributeLevel;
  }, 0) : 0;
  for (const [key, level] of Object.entries(skills)) {
    const baseline = baselines[key] ?? 1; // 이전 API의 지급 기준
    if (!Number.isSafeInteger(baseline) || baseline < 0 || !Number.isSafeInteger(level) || level < baseline) throw new Error('지식 성장 레벨이 올바르지 않습니다.');
    if (category === SKILL_GROWTH_CATEGORY && key === skillId) count = level - baseline;
  }
  if (!Number.isSafeInteger(count)) throw new Error('성장 횟수가 표시 범위를 벗어났습니다.');
  const step = BigInt(count) + 1n;
  const quadratic = step * step / GROWTH_COST_DIVISOR;
  const exactCost = quadratic > step ? quadratic : step;
  return { count, cost: Number(exactCost), label: String(exactCost) };
}

/** 서버의 정수 비용 문자열을 그대로 계산한다. 잔액이 불확실하면 성장 요청을 보류한다. */
export function growthShortfall(cost: string, balance: number | undefined): bigint | undefined {
  if (balance === undefined || !Number.isSafeInteger(balance)) return undefined;
  const missing = BigInt(cost) - BigInt(balance);
  return missing > 0n ? missing : 0n;
}

/** 잔액이 불확실하거나 부족하면 투자 후 잔액을 표시하지 않는다. */
export function balanceAfterGrowth(cost: string, balance: number | undefined): string | undefined {
  if (balance === undefined || growthShortfall(cost, balance) !== 0n) return undefined;
  return (BigInt(balance) - BigInt(cost)).toString();
}

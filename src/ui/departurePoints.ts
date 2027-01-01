import type { State } from "../client/types";
import { readPlayerGrowthCost } from "./growthCost";
const SKILL_POINT_LABEL = 'SP';

type GrowthPoints = Pick<State["me"], "attributes" | "skills" | "skillGrowthShortfalls" | "growthQuotes" | "attributeGrowthBaselines" | "skillGrowthBaselines"> & {
  cp: number;
  sp?: number;
};

/** 자원별 성장 비용으로 배분 가능한 잔고만 입장 확인에 표시한다. */
export function unallocatedPoints(currentPlayerState: GrowthPoints): string {
  const { cp, sp, attributes, skills } = currentPlayerState;
  const cpCost = readPlayerGrowthCost(currentPlayerState).cost;
  const spCost = Math.min(...Object.keys(skills).filter(id => !currentPlayerState.skillGrowthShortfalls?.[id]?.length).map(selectedSkillId => readPlayerGrowthCost(currentPlayerState, selectedSkillId).cost));
  const balances = [
    ["CP", cp, Object.keys(attributes).length > 0, cpCost],
    [SKILL_POINT_LABEL, sp, Object.keys(skills).length > 0, spCost],
  ] as const;
  return balances.flatMap(([name, value, hasTarget, cost]) => {
    // SP가 없는 이전 API 응답에는 가상의 잔액을 표시하지 않는다.
    if (value === undefined && name === SKILL_POINT_LABEL) return [];
    if (!Number.isSafeInteger(value) || value! < 0) throw new Error(`${name} 잔액이 올바르지 않습니다.`);
    return hasTarget && value! >= cost ? [`${value} ${name}`] : [];
  }).join(" · ");
}

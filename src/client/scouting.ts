import type { State } from "./types";

type FieldScoutingPolicy = NonNullable<State["me"]["scouting"]>;

/** 서버가 거리를 계산하지 않은 이전 응답은 개방된 구간 중 가장 먼 거리를 쓴다. */
export function readScoutingRange(currentScoutingPolicy: FieldScoutingPolicy, currentScoutingLevel: number): number {
  const currentAllowedDistance = currentScoutingPolicy.range;
  if (currentAllowedDistance !== undefined) {
    if (!Number.isSafeInteger(currentAllowedDistance) || currentAllowedDistance < 0) {
      throw new Error("정찰 가능 거리가 올바르지 않습니다.");
    }
    return currentAllowedDistance;
  }

  let longestUnlockedRange = 0;
  for (const currentRangeEntry of currentScoutingPolicy.ranges) {
    if (currentScoutingLevel >= currentRangeEntry.minimumLevel) {
      longestUnlockedRange = Math.max(longestUnlockedRange, currentRangeEntry.tiles);
    }
  }
  return longestUnlockedRange;
}

export const SCOUTING_RISK_LABELS = {LOW:'field.scoutRiskLow',EVEN:'field.scoutRiskEven',HIGH:'field.scoutRiskHigh',VERY_HIGH:'field.scoutRiskVeryHigh',UNKNOWN:'field.scoutRiskUnknown'} as const;
export type ScoutingObservation = {monsterId:string;mapId:string;succeeded:boolean;observedAt:number;expiresAt:number;fpCost:number;riskGrade?:keyof typeof SCOUTING_RISK_LABELS;riskVersion?:1|2;countBand?:{minimumCount:number;maximumCount:number|null}};
export function parseScoutingObservation(currentResponseValue: unknown): ScoutingObservation {
  if (!currentResponseValue || typeof currentResponseValue !== 'object' || Array.isArray(currentResponseValue)) throw new Error('정찰 응답이 올바르지 않습니다.');
  const currentResponseRecord=currentResponseValue as Record<string,unknown>;
  const currentExpectedFields=['monsterId','mapId','succeeded','observedAt','expiresAt','fpCost',...(currentResponseRecord.succeeded===true?['countBand',...(currentResponseRecord.riskGrade!==undefined || currentResponseRecord.riskVersion!==undefined?['riskGrade','riskVersion']:[])]:[])].sort();
  if (Object.keys(currentResponseRecord).sort().join()!==currentExpectedFields.join()
    || typeof currentResponseRecord.monsterId!=='string' || !currentResponseRecord.monsterId
    || typeof currentResponseRecord.mapId!=='string' || !currentResponseRecord.mapId
    || typeof currentResponseRecord.succeeded!=='boolean'
    || typeof currentResponseRecord.observedAt!=='number' || !Number.isFinite(currentResponseRecord.observedAt) || currentResponseRecord.observedAt<0
    || typeof currentResponseRecord.expiresAt!=='number' || !Number.isFinite(currentResponseRecord.expiresAt) || currentResponseRecord.expiresAt<=currentResponseRecord.observedAt
    || !Number.isSafeInteger(currentResponseRecord.fpCost) || Number(currentResponseRecord.fpCost)<1) throw new Error('정찰 응답 필드가 올바르지 않습니다.');
  if(currentResponseRecord.riskGrade!==undefined && ((currentResponseRecord.riskVersion!==1 && currentResponseRecord.riskVersion!==2)
    || typeof currentResponseRecord.riskGrade!=='string' || !Object.hasOwn(SCOUTING_RISK_LABELS,currentResponseRecord.riskGrade)))throw new Error('정찰 위험도 형식이 올바르지 않습니다.');
  if (currentResponseRecord.succeeded) {
    const currentCountBand=currentResponseRecord.countBand as ScoutingObservation['countBand'];
    if (!currentCountBand || Object.keys(currentCountBand).sort().join()!=='maximumCount,minimumCount'
      || !Number.isSafeInteger(currentCountBand.minimumCount) || currentCountBand.minimumCount<1
      || (currentCountBand.maximumCount!==null && (!Number.isSafeInteger(currentCountBand.maximumCount) || currentCountBand.maximumCount<currentCountBand.minimumCount))) throw new Error('정찰 인원 구간이 올바르지 않습니다.');
  }
  return structuredClone(currentResponseRecord) as ScoutingObservation;
}

export function needsScoutingCardHint(policy: FieldScoutingPolicy | undefined, currentScoutingLevel: number | undefined) {
  return currentScoutingLevel === undefined && (policy?.minimumUseLevel ?? 0) > 0;
}

// 이동만으로 해결되지 않는 습득 조건을 거리보다 먼저 알린다.
export function scoutingBlockReason(policy: FieldScoutingPolicy, player: {
  skill: number | undefined; literacy: number; safe: boolean; distance: number; fp: number;
}): {key: string; values: Record<string, number>} | null {
  // 이미 보유한 Lv. 0 스킬은 카드를 다시 사용할 수 없다.
  if (needsScoutingCardHint(policy, player.skill)) {
    return {key:'field.scoutLearnCard', values:{level:policy.minimumUseLevel}};
  }
  const currentScoutingLevel = player.skill ?? 0;
  if (currentScoutingLevel < policy.minimumUseLevel) {
    return {key:'field.scoutSkillNeeded', values:{level:policy.minimumUseLevel, current:currentScoutingLevel}};
  }
  if (player.literacy < policy.literacyRequired) {
    return {key:'field.scoutLiteracyNeeded', values:{level:policy.literacyRequired, current:player.literacy}};
  }
  if (player.safe) return {key:'field.scoutOutsideSafeZone', values:{}};
  const range = readScoutingRange(policy, currentScoutingLevel);
  if (player.distance > range) return {key:'field.scoutCloser', values:{range, distance:player.distance}};
  if (player.fp < policy.fpCost) return {key:'field.scoutFpShort', values:{missing:policy.fpCost - player.fp}};
  return null;
}

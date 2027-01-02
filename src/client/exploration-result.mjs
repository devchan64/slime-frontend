export const MINERAL_RESOURCE_KIND = 'mineral';
const MONEY_REWARD_KIND = 'money';
const MATERIAL_REWARD_KIND = 'material';

/** 거리 0은 현재 칸이다. 사용 여부가 누락된 이전 응답만 거리로 지식 습득을 판정한다. */
export function hasExplorationSkill(currentOptionRecord) {
  if (currentOptionRecord.skillAvailable === undefined) return currentOptionRecord.range > 0;
  if (typeof currentOptionRecord.skillAvailable !== 'boolean') {
    throw new Error('탐색 액션 사용 조건이 올바르지 않습니다.');
  }
  return currentOptionRecord.skillAvailable;
}

export function validateExplorationResult(currentResultRecord, currentMapIdentifier, currentResourceKind, currentTargetPosition) {
 if(!currentResultRecord||currentResultRecord.mapId!==currentMapIdentifier||currentResultRecord.resourceKind!==currentResourceKind||
    currentResultRecord.position?.column!==currentTargetPosition.column||currentResultRecord.position?.row!==currentTargetPosition.row||
    typeof currentResultRecord.succeeded!=='boolean'||!Number.isSafeInteger(currentResultRecord.fpCost)||currentResultRecord.fpCost<1||
    !Number.isFinite(currentResultRecord.nextAttemptAt)||currentResultRecord.nextAttemptAt<0)throw new Error('탐색 결과가 요청과 일치하지 않습니다.');
 const currentRewardRecord=currentResultRecord.reward;
 if(!currentResultRecord.succeeded){if(currentRewardRecord!==null)throw new Error('실패한 탐색에 보상이 있습니다.');}
 else if(currentResourceKind===MINERAL_RESOURCE_KIND){
  if(currentRewardRecord?.kind!==MATERIAL_REWARD_KIND||typeof currentRewardRecord.itemId!=='string'||!currentRewardRecord.itemId||!Number.isSafeInteger(currentRewardRecord.quantity)||currentRewardRecord.quantity<1)throw new Error('광물 보상이 올바르지 않습니다.');
 }else if(currentRewardRecord?.kind!==MONEY_REWARD_KIND||!Number.isSafeInteger(currentRewardRecord.amountP)||currentRewardRecord.amountP<1)throw new Error('보물 보상이 올바르지 않습니다.');
 return currentResultRecord;
}

export function describeExplorationReward(currentResultRecord,currentBagItems,currentLocaleCode='ko') {
 if(!['ko','en'].includes(currentLocaleCode))throw new Error('지원하지 않는 탐색 표시 언어입니다.');
 const currentRewardRecord=currentResultRecord.reward;
 if(!currentResultRecord.succeeded)return '';
 if(currentRewardRecord.kind===MONEY_REWARD_KIND)return `${currentRewardRecord.amountP}P`;
 const currentMaterialRecord=currentBagItems?.find(currentBagItem=>currentBagItem.kind===MATERIAL_REWARD_KIND&&currentBagItem.id===currentRewardRecord.itemId);
 const currentMaterialName=currentMaterialRecord?.nameTranslations?.[currentLocaleCode];
 if(typeof currentMaterialName!=='string'||!currentMaterialName.trim())throw new Error('탐색 보상 재료의 표시 이름이 없습니다.');
 return `${currentMaterialName} × ${currentRewardRecord.quantity}`;
}

/** 보유한 0레벨 지식이나 식별 정보가 없는 이전 응답에는 구매 경로를 안내하지 않는다. */
export function needsExplorationCardHint(currentExplorationOptions, currentPlayerSkills) {
  return Object.values(currentExplorationOptions).some(currentSkillOption =>
    currentSkillOption.skillAvailable === false && !!currentSkillOption.skillId &&
    !Object.hasOwn(currentPlayerSkills, currentSkillOption.skillId));
}

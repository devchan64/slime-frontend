import {escortMessages, type EscortEffect} from './skillText';

const HUNDREDTHS_PER_HEALTH_POINT = 100;
const EXPECTED_HEALING_MESSAGE = 'battle.expectedHealing';

/** 서버가 계산한 실효과만 표시하며 클라이언트에서 피해를 재계산하지 않는다. */
export function formatSkillEffectPreview(currentTargetPreview: {magicBarrier?:number;magicWeakness?:number;escortEffect?:EscortEffect;damage?:number;minimumDamage?:number;healing?:number;effectiveHealingHundredths?:number;drainHealing?:number},
  translateEffectMessage: (currentMessageKey:string,currentMessageValues:Record<string,number|string>)=>string):string {
  const {magicBarrier, magicWeakness, damage, healing, effectiveHealingHundredths, drainHealing, escortEffect} = currentTargetPreview;
  for (const currentEffectValue of [magicBarrier, magicWeakness, damage, healing, effectiveHealingHundredths, drainHealing]) {
    if (currentEffectValue !== undefined && (!Number.isSafeInteger(currentEffectValue) || currentEffectValue < 0))
      throw new Error('지식 예상 효과는 0 이상의 정수여야 합니다.');
  }
  if (magicBarrier !== undefined) return translateEffectMessage('battle.barrierEffect', {amount:magicBarrier});
  if (magicWeakness !== undefined) return translateEffectMessage('battle.weaknessEffect', {amount:magicWeakness});
  if (escortEffect) return translateEffectMessage(escortMessages[escortEffect], {});
  if (effectiveHealingHundredths !== undefined)
    return translateEffectMessage(EXPECTED_HEALING_MESSAGE, {healing: effectiveHealingHundredths / HUNDREDTHS_PER_HEALTH_POINT});
  if (healing !== undefined) {
    // 피해 필드가 없는 이전 서버는 0.01 HP 단위의 위력만 보낸다. 기존 피해 0 형식은 정수 HP다.
    const previousHealingAmount = damage === undefined ? healing / HUNDREDTHS_PER_HEALTH_POINT : healing;
    return translateEffectMessage(EXPECTED_HEALING_MESSAGE, {healing: previousHealingAmount});
  }
  if (damage === undefined) throw new Error('공격 지식의 예상 피해가 없습니다.');
  const currentDamageText=translateEffectMessage('battle.expectedDamage',{damage:formatDamageRange({damage, minimumDamage:currentTargetPreview.minimumDamage})});
  return currentTargetPreview.drainHealing===undefined?currentDamageText:
    `${currentDamageText} · ${translateEffectMessage('battle.expectedDrain',{healing:currentTargetPreview.minimumDamage && currentTargetPreview.drainHealing ? `0–${currentTargetPreview.drainHealing}` : currentTargetPreview.drainHealing})}`;
}

export function formatDamageRange(currentAttackPreview: {damage:number;minimumDamage?:number}):string|number {
  const {minimumDamage,damage}=currentAttackPreview;
  return minimumDamage!==undefined && minimumDamage<damage ? `${minimumDamage}–${damage}` : damage;
}

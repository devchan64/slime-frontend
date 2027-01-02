import {ProgressIcon} from './ProgressIcon';
import {localizedActionName} from '../client/actionName';
import {actionProgress} from '../client/battleLoadout';
import type {State} from '../client/types';
import {displayPowerMultiplier, selfActionMessage, CHARGE_ACTION, formatSkillRangeText, SKILL_EFFECT_TYPE, escortMessages, skillDefenseModifier, trainedActionPower, type EscortEffect, type SkillActionProgression as SkillActionDefinition} from '../client/skillText';
import {useTranslation} from '../i18n';
import {ATTACK_SKILL_ID} from '../client/gameContract';
export function SkillDefenseNotice({currentSkillAction}: {
  currentSkillAction?: Pick<SkillActionDefinition, 'actionId' | 'defenseBasisPoints'>;
}) {
  const {t: translateDefenseMessage} = useTranslation();
  const currentDefenseModifier = currentSkillAction && skillDefenseModifier(currentSkillAction);
  return currentDefenseModifier
    ? <p>{translateDefenseMessage(currentDefenseModifier.message, {percent: currentDefenseModifier.percent})}</p>
    : null;
}

export function SkillActionProgression({currentSkillActions,currentSkillLevel,me,selected,attributes}:{
  me: State['me'];
  selected: readonly string[];
  attributes: readonly {id: string}[];
  currentSkillActions?:SkillActionDefinition[];currentSkillLevel:number;
}){
  const {t:translateActionProgression, locale}=useTranslation();
  if(!currentSkillActions?.length)return null;
  function actionStatus(action: SkillActionDefinition) {
    return actionProgress(me, selected, action.actionId, currentSkillLevel >= action.requiredLevel);
  }
  function shortfalls(id: string) {
    return Object.entries(me.actionLearningShortfalls?.[id] ?? {}).map(([field, requirement]) => {
      // 포식 구조는 아래 동작 설명에 별도로 표시한다.
      if (requirement.required === true) return null;
      const name = attributes.some(entry => entry.id === field)
        ? translateActionProgression(`player.${field}Name`) : me.knowledgeNames?.[field]?.[locale] ?? field;
      return <p key={field} class="growth-warning">{translateActionProgression('player.growthRequirement',
        {name, current: requirement.current ?? '—', required: requirement.required})}</p>;
    });
  }
  return <div class="skill-action-progression">{currentSkillActions.map(currentActionDefinition=>
    <div key={currentActionDefinition.actionId}>
      <p><strong><ProgressIcon actionId={currentActionDefinition.actionId} />{localizedActionName(currentActionDefinition, locale)}</strong>
        {' · '}{translateActionProgression(actionStatus(currentActionDefinition), {level:currentActionDefinition.requiredLevel})}</p>
      {shortfalls(currentActionDefinition.actionId)}
      {currentActionDefinition.minimumAttackBonus !== undefined && <p>
        {translateActionProgression('battle.minimumAttackBonus', {amount:currentActionDefinition.minimumAttackBonus})}
      </p>}
      {currentActionDefinition.actionId === CHARGE_ACTION && <p>{translateActionProgression('battle.chargeEffect')}</p>}
      <p>{selfActionMessage(currentActionDefinition.effect)
        ? currentActionDefinition.apCost + ' AP · ' + translateActionProgression(selfActionMessage(currentActionDefinition.effect)!)
        : currentActionDefinition.effect === SKILL_EFFECT_TYPE.barrier || currentActionDefinition.effect === SKILL_EFFECT_TYPE.weakness
        ? currentActionDefinition.apCost + ' AP · ' + translateActionProgression(
          currentActionDefinition.effect === SKILL_EFFECT_TYPE.barrier ? 'battle.barrierEffect' : 'battle.weaknessEffect',
          {amount:currentActionDefinition.powerBasisPoints / 10000})
        : currentActionDefinition.effect === SKILL_EFFECT_TYPE.skillGuard
        ? translateActionProgression('battle.guardSkillPower', {cost: currentActionDefinition.apCost, percent: trainedActionPower(currentActionDefinition, currentSkillLevel) / 100})
        : currentActionDefinition.effect && currentActionDefinition.effect in escortMessages
        ? currentActionDefinition.apCost + ' AP · ' + translateActionProgression(escortMessages[currentActionDefinition.effect as EscortEffect])
        : translateActionProgression(currentActionDefinition.effect===SKILL_EFFECT_TYPE.healing?'player.actionHealingPower':currentActionDefinition.effect===SKILL_EFFECT_TYPE.magicDamage?'player.actionMagicPower':'player.actionCostPower',{ap:currentActionDefinition.apCost,
        power:displayPowerMultiplier(trainedActionPower(currentActionDefinition,currentSkillLevel))})}</p>
      <p>{translateActionProgression(currentActionDefinition.actionId === ATTACK_SKILL_ID.physicalGuard
        ? 'battle.bodyGuardRequirement'
        : currentActionDefinition.requiredEquipment !== null ? 'player.actionLongswordRequirement' : 'player.actionGeneralRequirement')}</p>
      {currentActionDefinition.requiredToolNames && <p>{translateActionProgression('player.actionToolRequirement', {
        name: currentActionDefinition.requiredToolNames[locale],
      })}</p>}
      {currentActionDefinition.minimumRange !== undefined && currentActionDefinition.maximumRange !== undefined &&
        currentActionDefinition.effect !== SKILL_EFFECT_TYPE.skillGuard && !selfActionMessage(currentActionDefinition.effect) &&
        <p>{formatSkillRangeText(currentActionDefinition.minimumRange, currentActionDefinition.maximumRange, translateActionProgression)}</p>}
      {currentActionDefinition.actionId===ATTACK_SKILL_ID.longswordPushKick&&<p>{translateActionProgression('player.actionPushKick')}</p>}
      {currentActionDefinition.actionId===ATTACK_SKILL_ID.longswordHarassingCut&&<p>{translateActionProgression('player.actionHarassingCut')}</p>}
      {currentActionDefinition.actionId===ATTACK_SKILL_ID.longswordWindPath && <p>{translateActionProgression('battle.windPathHint')}</p>}
      {currentActionDefinition.actionId===ATTACK_SKILL_ID.longswordReturnWind && <p>{translateActionProgression('battle.returnWindHint')}</p>}
      {currentActionDefinition.actionId===ATTACK_SKILL_ID.longswordParry && <p>{translateActionProgression('battle.parryHint')} {translateActionProgression('battle.parryRest')}</p>}
      {currentActionDefinition.actionId===ATTACK_SKILL_ID.longswordDouble && <p>{translateActionProgression('battle.doubleHint')}</p>}
      {currentActionDefinition.actionId===ATTACK_SKILL_ID.longswordPoint && <p>{translateActionProgression('battle.pointHint')}</p>}
      {currentActionDefinition.actionId===ATTACK_SKILL_ID.longswordDisengage && <p>{translateActionProgression('battle.disengageHint')}</p>}
      {currentActionDefinition.actionId===ATTACK_SKILL_ID.longswordThrust && <p>{translateActionProgression('battle.thrustHint')}</p>}
      <SkillDefenseNotice currentSkillAction={currentActionDefinition} />
      {currentActionDefinition.requiresFeedingAnatomy&&<p>{translateActionProgression('player.actionFeedingRequirement')}</p>}
      {!!currentActionDefinition.drainBasisPoints&&<p>{translateActionProgression('player.actionDrainRate',{percent:currentActionDefinition.drainBasisPoints/100})}</p>}
    </div>)}</div>;
}

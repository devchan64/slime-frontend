import {selfActionMessage, CHARGE_ACTION, formatSkillRangeText, SKILL_EFFECT_TYPE, escortMessages, skillDefenseModifier, trainedActionPower, type EscortEffect, type SkillActionProgression as SkillActionDefinition} from '../client/skillText';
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

export function SkillActionProgression({currentSkillActions,currentSkillLevel,learnedActionIds}:{
  learnedActionIds?:string[];
  currentSkillActions?:SkillActionDefinition[];currentSkillLevel:number;
}){
  const {t:translateActionProgression, locale}=useTranslation();
  if(!currentSkillActions?.length)return null;
  function actionStatus(action: SkillActionDefinition) {
    if (!learnedActionIds || action.actionId === ATTACK_SKILL_ID.physicalGuard) {
      return currentSkillLevel >= action.requiredLevel ? 'player.actionUnlocked' : 'player.actionUnlockLevel';
    }
    if (learnedActionIds.includes(action.actionId)) return 'player.learnedAction';
    return currentSkillLevel >= action.requiredLevel ? 'player.needsLesson' : 'player.needsKnowledge';
  }
  return <div class="skill-action-progression">{currentSkillActions.map(currentActionDefinition=>
    <div key={currentActionDefinition.actionId}>
      <p><strong>{currentActionDefinition.name}</strong>
        {' · '}{translateActionProgression(actionStatus(currentActionDefinition), {level:currentActionDefinition.requiredLevel})}</p>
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
        power:trainedActionPower(currentActionDefinition,currentSkillLevel)/10000})}</p>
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

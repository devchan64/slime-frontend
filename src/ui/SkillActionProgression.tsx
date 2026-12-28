import {SKILL_EFFECT_TYPE, escortMessages, skillDefenseModifier, type EscortEffect, type SkillActionProgression as SkillActionDefinition} from '../client/skillText';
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

function trainedActionPower(currentActionDefinition: SkillActionDefinition, currentSkillLevel: number) {
  const trainedLevelCount = Math.max(0, currentSkillLevel - currentActionDefinition.requiredLevel);
  return Math.min(currentActionDefinition.powerCapBasisPoints ?? Infinity,
    currentActionDefinition.powerBasisPoints + trainedLevelCount * (currentActionDefinition.growthBasisPoints ?? 0));
}

export function SkillActionProgression({currentSkillActions,currentSkillLevel}:{
  currentSkillActions?:SkillActionDefinition[];currentSkillLevel:number;
}){
  const {t:translateActionProgression, locale}=useTranslation();
  if(!currentSkillActions?.length)return null;
  return <div class="skill-action-progression">{currentSkillActions.map(currentActionDefinition=>
    <div key={currentActionDefinition.actionId}>
      <p><strong>{currentActionDefinition.name}</strong>
        {' · '}{translateActionProgression(currentSkillLevel>=currentActionDefinition.requiredLevel
          ?'player.actionUnlocked':'player.actionUnlockLevel',{level:currentActionDefinition.requiredLevel})}</p>
      <p>{currentActionDefinition.effect === SKILL_EFFECT_TYPE.skillGuard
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
      {currentActionDefinition.minimumRange!==undefined&&currentActionDefinition.effect!==SKILL_EFFECT_TYPE.skillGuard&&<p>{translateActionProgression('player.actionRange',{minimum:currentActionDefinition.minimumRange,maximum:currentActionDefinition.maximumRange!})}</p>}
      {currentActionDefinition.actionId===ATTACK_SKILL_ID.longswordPushKick&&<p>{translateActionProgression('player.actionPushKick')}</p>}
      {currentActionDefinition.actionId===ATTACK_SKILL_ID.longswordHarassingCut&&<p>{translateActionProgression('player.actionHarassingCut')}</p>}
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

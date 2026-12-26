import {escortMessages, skillDefenseModifier, type EscortEffect, type SkillActionProgression as SkillActionDefinition} from '../client/skillText';
import {useTranslation} from '../i18n';

export function SkillDefenseNotice({currentSkillAction}: {
  currentSkillAction?: Pick<SkillActionDefinition, 'actionId' | 'defenseBasisPoints'>;
}) {
  const {t: translateDefenseMessage} = useTranslation();
  const currentDefenseModifier = currentSkillAction && skillDefenseModifier(currentSkillAction);
  return currentDefenseModifier
    ? <p>{translateDefenseMessage(currentDefenseModifier.message, {percent: currentDefenseModifier.percent})}</p>
    : null;
}

export function SkillActionProgression({currentSkillActions,currentSkillLevel}:{
  currentSkillActions?:SkillActionDefinition[];currentSkillLevel:number;
}){
  const {t:translateActionProgression}=useTranslation();
  if(!currentSkillActions?.length)return null;
  return <div class="skill-action-progression">{currentSkillActions.map(currentActionDefinition=>
    <div key={currentActionDefinition.actionId}>
      <p><strong>{currentActionDefinition.name}</strong>
        {' · '}{translateActionProgression(currentSkillLevel>=currentActionDefinition.requiredLevel
          ?'player.actionUnlocked':'player.actionUnlockLevel',{level:currentActionDefinition.requiredLevel})}</p>
      <p>{currentActionDefinition.effect && currentActionDefinition.effect in escortMessages
        ? currentActionDefinition.apCost + ' AP · ' + translateActionProgression(escortMessages[currentActionDefinition.effect as EscortEffect])
        : translateActionProgression(currentActionDefinition.effect==='healing'?'player.actionHealingPower':currentActionDefinition.effect==='magic_damage'?'player.actionMagicPower':'player.actionCostPower',{ap:currentActionDefinition.apCost,
        power:currentActionDefinition.powerBasisPoints/10000})}</p>
      <p>{translateActionProgression(currentActionDefinition.requiredEquipment!==null?'player.actionLongswordRequirement':'player.actionGeneralRequirement')}</p>
      {currentActionDefinition.minimumRange!==undefined&&<p>{translateActionProgression('player.actionRange',{minimum:currentActionDefinition.minimumRange,maximum:currentActionDefinition.maximumRange!})}</p>}
      {currentActionDefinition.actionId==='longsword_push_kick'&&<p>{translateActionProgression('player.actionPushKick')}</p>}
      {currentActionDefinition.actionId==='longsword_harassing_cut'&&<p>{translateActionProgression('player.actionHarassingCut')}</p>}
      <SkillDefenseNotice currentSkillAction={currentActionDefinition} />
      {currentActionDefinition.requiresFeedingAnatomy&&<p>{translateActionProgression('player.actionFeedingRequirement')}</p>}
      {!!currentActionDefinition.drainBasisPoints&&<p>{translateActionProgression('player.actionDrainRate',{percent:currentActionDefinition.drainBasisPoints/100})}</p>}
    </div>)}</div>;
}

import type {SkillActionProgression as SkillActionDefinition} from '../client/skillText';
import {useTranslation} from '../i18n';

export function SkillActionProgression({currentSkillActions,currentSkillLevel,currentSkillLocked}:{
  currentSkillActions?:SkillActionDefinition[];currentSkillLevel:number;currentSkillLocked:boolean;
}){
  const {t:translateActionProgression}=useTranslation();
  if(!currentSkillActions?.length)return null;
  return <div class="skill-action-progression">{currentSkillActions.map(currentActionDefinition=>
    <div key={currentActionDefinition.actionId}>
      <p><strong>{currentActionDefinition.actionId==='one_hand_finishing_strike'
        ?translateActionProgression('battle.finishingStrike'):currentActionDefinition.name}</strong>
        {' · '}{translateActionProgression(currentSkillLevel>=currentActionDefinition.requiredLevel
          ?'player.actionUnlocked':'player.actionUnlockLevel',{level:currentActionDefinition.requiredLevel})}</p>
      <p>{translateActionProgression(currentActionDefinition.effect==='healing'?'player.actionHealingPower':currentActionDefinition.effect==='magic_damage'?'player.actionMagicPower':'player.actionCostPower',{ap:currentActionDefinition.apCost,
        power:currentActionDefinition.powerBasisPoints/10000})}</p>
      <p>{translateActionProgression(currentActionDefinition.requiredEquipment==='one_handed_sword'?'player.actionSwordRequirement':currentActionDefinition.requiredEquipment==='two_handed_sword'?'player.actionGreatswordRequirement':'player.actionGeneralRequirement')}</p>
      {currentActionDefinition.minimumRange!==undefined&&<p>{translateActionProgression('player.actionRange',{minimum:currentActionDefinition.minimumRange,maximum:currentActionDefinition.maximumRange!})}</p>}
      {currentActionDefinition.requiresFeedingAnatomy&&<p>{translateActionProgression('player.actionFeedingRequirement')}</p>}
      {!!currentActionDefinition.drainBasisPoints&&<p>{translateActionProgression('player.actionDrainRate',{percent:currentActionDefinition.drainBasisPoints/100})}</p>}
      {currentSkillLocked&&<p>{translateActionProgression('player.skillUseLocked')}</p>}
    </div>)}</div>;
}

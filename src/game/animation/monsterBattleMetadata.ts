import SlimeReady from '../../../../slime-assets/assets/sprites/monsters/registered/slime/ready-v1/sheet.animation.json';
import SlimeHurt from '../../../../slime-assets/assets/sprites/monsters/registered/slime/hurt-v1/sheet.animation.json';
import SlimeAttack from '../../../../slime-assets/assets/sprites/monsters/registered/slime/attack-v2/sheet.animation.json';
import FieldRabbitReady from '../../../../slime-assets/assets/sprites/monsters/registered/field-rabbit/ready-v1/sheet.animation.json';
import FieldRabbitHurt from '../../../../slime-assets/assets/sprites/monsters/registered/field-rabbit/hurt-v1/sheet.animation.json';
import FieldRabbitAttack from '../../../../slime-assets/assets/sprites/monsters/registered/field-rabbit/attack-v2/sheet.animation.json';
import BeastReady from '../../../../slime-assets/assets/sprites/monsters/registered/beast/ready-v1/sheet.animation.json';
import BeastHurt from '../../../../slime-assets/assets/sprites/monsters/registered/beast/hurt-v1/sheet.animation.json';
import BeastAttack from '../../../../slime-assets/assets/sprites/monsters/registered/beast/attack-v2/sheet.animation.json';
import GiantReady from '../../../../slime-assets/assets/sprites/monsters/registered/giant/ready-v1/sheet.animation.json';
import GiantHurt from '../../../../slime-assets/assets/sprites/monsters/registered/giant/hurt-v1/sheet.animation.json';
import GiantAttack from '../../../../slime-assets/assets/sprites/monsters/registered/giant/attack-v3/sheet.animation.json';
import StoneCrabReady from '../../../../slime-assets/assets/sprites/monsters/registered/stone-crab/ready-v1/sheet.animation.json';
import StoneCrabHurt from '../../../../slime-assets/assets/sprites/monsters/registered/stone-crab/hurt-v1/sheet.animation.json';
import StoneCrabAttack from '../../../../slime-assets/assets/sprites/monsters/registered/stone-crab/attack-v2/sheet.animation.json';
import RidgeBoarReady from '../../../../slime-assets/assets/sprites/monsters/registered/ridge-boar/ready-v1/sheet.animation.json';
import RidgeBoarHurt from '../../../../slime-assets/assets/sprites/monsters/registered/ridge-boar/hurt-v1/sheet.animation.json';
import RidgeBoarAttack from '../../../../slime-assets/assets/sprites/monsters/registered/ridge-boar/attack-v2/sheet.animation.json';
import LanternMothReady from '../../../../slime-assets/assets/sprites/monsters/registered/lantern-moth/ready-v1/sheet.animation.json';
import LanternMothHurt from '../../../../slime-assets/assets/sprites/monsters/registered/lantern-moth/hurt-v1/sheet.animation.json';
import LanternMothAttack from '../../../../slime-assets/assets/sprites/monsters/registered/lantern-moth/attack-v1/sheet.animation.json';
import ReedCrawlerReady from '../../../../slime-assets/assets/sprites/monsters/registered/reed-crawler/ready-v1/sheet.animation.json';
import ReedCrawlerHurt from '../../../../slime-assets/assets/sprites/monsters/registered/reed-crawler/hurt-v1/sheet.animation.json';
import ReedCrawlerAttack from '../../../../slime-assets/assets/sprites/monsters/registered/reed-crawler/attack-v3/sheet.animation.json';
import AshFoxReady from '../../../../slime-assets/assets/sprites/monsters/registered/ash-fox/ready-v1/sheet.animation.json';
import AshFoxHurt from '../../../../slime-assets/assets/sprites/monsters/registered/ash-fox/hurt-v1/sheet.animation.json';
import AshFoxAttack from '../../../../slime-assets/assets/sprites/monsters/registered/ash-fox/attack-v3/sheet.animation.json';
import CrystalLizardReady from '../../../../slime-assets/assets/sprites/monsters/registered/crystal-lizard/ready-v1/sheet.animation.json';
import CrystalLizardHurt from '../../../../slime-assets/assets/sprites/monsters/registered/crystal-lizard/hurt-v1/sheet.animation.json';
import CrystalLizardAttack from '../../../../slime-assets/assets/sprites/monsters/registered/crystal-lizard/attack-v3/sheet.animation.json';
import MossTurtleReady from '../../../../slime-assets/assets/sprites/monsters/registered/moss-turtle/ready-v1/sheet.animation.json';
import MossTurtleHurt from '../../../../slime-assets/assets/sprites/monsters/registered/moss-turtle/hurt-v1/sheet.animation.json';
import MossTurtleAttack from '../../../../slime-assets/assets/sprites/monsters/registered/moss-turtle/attack-v3/sheet.animation.json';
import MistFrogReady from '../../../../slime-assets/assets/sprites/monsters/registered/mist-frog/ready-v1/sheet.animation.json';
import MistFrogHurt from '../../../../slime-assets/assets/sprites/monsters/registered/mist-frog/hurt-v1/sheet.animation.json';
import MistFrogAttack from '../../../../slime-assets/assets/sprites/monsters/registered/mist-frog/attack-v3/sheet.animation.json';
import SandScorpionReady from '../../../../slime-assets/assets/sprites/monsters/registered/sand-scorpion/ready-v1/sheet.animation.json';
import SandScorpionHurt from '../../../../slime-assets/assets/sprites/monsters/registered/sand-scorpion/hurt-v1/sheet.animation.json';
import SandScorpionAttack from '../../../../slime-assets/assets/sprites/monsters/registered/sand-scorpion/attack-v2/sheet.animation.json';
import EmberHedgehogReady from '../../../../slime-assets/assets/sprites/monsters/registered/ember-hedgehog/ready-v1/sheet.animation.json';
import EmberHedgehogHurt from '../../../../slime-assets/assets/sprites/monsters/registered/ember-hedgehog/hurt-v1/sheet.animation.json';
import EmberHedgehogAttack from '../../../../slime-assets/assets/sprites/monsters/registered/ember-hedgehog/attack-v2/sheet.animation.json';
import CrystalBatReady from '../../../../slime-assets/assets/sprites/monsters/registered/crystal-bat/ready-v1/sheet.animation.json';
import CrystalBatHurt from '../../../../slime-assets/assets/sprites/monsters/registered/crystal-bat/hurt-v1/sheet.animation.json';
import CrystalBatAttack from '../../../../slime-assets/assets/sprites/monsters/registered/crystal-bat/attack-v2/sheet.animation.json';
import animationLabels from '../../../../slime-assets/assets/ui/animation-labels.yaml?raw';
import {parse} from 'yaml';
export const MONSTER_READY_METADATA = {
  'slime': SlimeReady,
  'field-rabbit': FieldRabbitReady,
  'beast': BeastReady,
  'giant': GiantReady,
  'stone-crab': StoneCrabReady,
  'ridge-boar': RidgeBoarReady,
  'lantern-moth': LanternMothReady,
  'reed-crawler': ReedCrawlerReady,
  'ash-fox': AshFoxReady,
  'crystal-lizard': CrystalLizardReady,
  'moss-turtle': MossTurtleReady,
  'mist-frog': MistFrogReady,
  'sand-scorpion': SandScorpionReady,
  'ember-hedgehog': EmberHedgehogReady,
  'crystal-bat': CrystalBatReady,
} as const;
export const MONSTER_ATTACK_METADATA = {
  'slime': SlimeAttack,
  'field-rabbit': FieldRabbitAttack,
  'beast': BeastAttack,
  'giant': GiantAttack,
  'stone-crab': StoneCrabAttack,
  'ridge-boar': RidgeBoarAttack,
  'lantern-moth': LanternMothAttack,
  'reed-crawler': ReedCrawlerAttack,
  'ash-fox': AshFoxAttack,
  'crystal-lizard': CrystalLizardAttack,
  'moss-turtle': MossTurtleAttack,
  'mist-frog': MistFrogAttack,
  'sand-scorpion': SandScorpionAttack,
  'ember-hedgehog': EmberHedgehogAttack,
  'crystal-bat': CrystalBatAttack,
} as const;
export const MONSTER_HURT_METADATA = {
  'slime': SlimeHurt,
  'field-rabbit': FieldRabbitHurt,
  'beast': BeastHurt,
  'giant': GiantHurt,
  'stone-crab': StoneCrabHurt,
  'ridge-boar': RidgeBoarHurt,
  'lantern-moth': LanternMothHurt,
  'reed-crawler': ReedCrawlerHurt,
  'ash-fox': AshFoxHurt,
  'crystal-lizard': CrystalLizardHurt,
  'moss-turtle': MossTurtleHurt,
  'mist-frog': MistFrogHurt,
  'sand-scorpion': SandScorpionHurt,
  'ember-hedgehog': EmberHedgehogHurt,
  'crystal-bat': CrystalBatHurt,
} as const;
const labelRecords=parse(animationLabels)?.animations;
if(!Array.isArray(labelRecords))throw Error('몬스터 애니메이션 명칭 목록이 올바르지 않습니다.');
export const MONSTER_BATTLE_OPTIONS=Object.keys(MONSTER_READY_METADATA).map(id=>{
  const matches=labelRecords.filter(record=>record?.animationId===`monster.${id}.idle`);
  const label=matches[0]?.displayNameKo;
  if(matches.length!==1||typeof label!=='string'||!label.endsWith(' · 대기'))throw Error('몬스터 명칭을 정확히 하나 찾을 수 없습니다: '+id);
  return [id,label.slice(0,-' · 대기'.length)] as const;
});
export function registeredMonsterBattleSheetPath(kind:string,action:'ready'|'attack'|'hurt'){
  const monster=kind==='ash-fox-combat'?'ash-fox':kind;
  const mapping:Record<string,{version:string}>=action==='ready'?MONSTER_READY_METADATA:action==='attack'?MONSTER_ATTACK_METADATA:MONSTER_HURT_METADATA;
  const metadata=mapping[monster]; if(!metadata)return undefined;
  const version=metadata.version.split('.edit-')[0]; if(!/^v\d+$/.test(version))throw Error('등록된 전투 시트 버전이 올바르지 않습니다: '+version);
  return `assets/sprites/monsters/registered/${monster}/${action}-${version}/sheet.png`;
}

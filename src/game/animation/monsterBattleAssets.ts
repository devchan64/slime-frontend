import {CellAnimation} from './cellAnimation';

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

export type MonsterBattleAsset = {key:string; animation:CellAnimation; url:()=>string};
export const MONSTER_READY_ASSETS: Record<string, MonsterBattleAsset> = {
  'slime': {key:'ready-slime', animation:new CellAnimation(SlimeReady), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/slime/ready-v1/sheet.png',import.meta.url).href},
  'field-rabbit': {key:'ready-field-rabbit', animation:new CellAnimation(FieldRabbitReady), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/field-rabbit/ready-v1/sheet.png',import.meta.url).href},
  'beast': {key:'ready-beast', animation:new CellAnimation(BeastReady), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/beast/ready-v1/sheet.png',import.meta.url).href},
  'giant': {key:'ready-giant', animation:new CellAnimation(GiantReady), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/giant/ready-v1/sheet.png',import.meta.url).href},
  'stone-crab': {key:'ready-stone-crab', animation:new CellAnimation(StoneCrabReady), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/stone-crab/ready-v1/sheet.png',import.meta.url).href},
  'ridge-boar': {key:'ready-ridge-boar', animation:new CellAnimation(RidgeBoarReady), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ridge-boar/ready-v1/sheet.png',import.meta.url).href},
  'lantern-moth': {key:'ready-lantern-moth', animation:new CellAnimation(LanternMothReady), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/lantern-moth/ready-v1/sheet.png',import.meta.url).href},
  'reed-crawler': {key:'ready-reed-crawler', animation:new CellAnimation(ReedCrawlerReady), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/reed-crawler/ready-v1/sheet.png',import.meta.url).href},
  'ash-fox': {key:'ready-ash-fox', animation:new CellAnimation(AshFoxReady), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ash-fox/ready-v1/sheet.png',import.meta.url).href},
  'crystal-lizard': {key:'ready-crystal-lizard', animation:new CellAnimation(CrystalLizardReady), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-lizard/ready-v1/sheet.png',import.meta.url).href},
  'moss-turtle': {key:'ready-moss-turtle', animation:new CellAnimation(MossTurtleReady), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/moss-turtle/ready-v1/sheet.png',import.meta.url).href},
  'mist-frog': {key:'ready-mist-frog', animation:new CellAnimation(MistFrogReady), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/mist-frog/ready-v1/sheet.png',import.meta.url).href},
  'sand-scorpion': {key:'ready-sand-scorpion', animation:new CellAnimation(SandScorpionReady), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/sand-scorpion/ready-v1/sheet.png',import.meta.url).href},
  'ember-hedgehog': {key:'ready-ember-hedgehog', animation:new CellAnimation(EmberHedgehogReady), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ember-hedgehog/ready-v1/sheet.png',import.meta.url).href},
  'crystal-bat': {key:'ready-crystal-bat', animation:new CellAnimation(CrystalBatReady), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-bat/ready-v1/sheet.png',import.meta.url).href},
};
export const MONSTER_ATTACK_ASSETS: Record<string, MonsterBattleAsset> = {
  'slime': {key:'attack-slime', animation:new CellAnimation(SlimeAttack), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/slime/attack-v2/sheet.png',import.meta.url).href},
  'field-rabbit': {key:'attack-field-rabbit', animation:new CellAnimation(FieldRabbitAttack), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/field-rabbit/attack-v2/sheet.png',import.meta.url).href},
  'beast': {key:'attack-beast', animation:new CellAnimation(BeastAttack), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/beast/attack-v2/sheet.png',import.meta.url).href},
  'giant': {key:'attack-giant', animation:new CellAnimation(GiantAttack), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/giant/attack-v3/sheet.png',import.meta.url).href},
  'stone-crab': {key:'attack-stone-crab', animation:new CellAnimation(StoneCrabAttack), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/stone-crab/attack-v2/sheet.png',import.meta.url).href},
  'ridge-boar': {key:'attack-ridge-boar', animation:new CellAnimation(RidgeBoarAttack), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ridge-boar/attack-v2/sheet.png',import.meta.url).href},
  'lantern-moth': {key:'attack-lantern-moth', animation:new CellAnimation(LanternMothAttack), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/lantern-moth/attack-v1/sheet.png',import.meta.url).href},
  'reed-crawler': {key:'attack-reed-crawler', animation:new CellAnimation(ReedCrawlerAttack), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/reed-crawler/attack-v3/sheet.png',import.meta.url).href},
  'ash-fox': {key:'attack-ash-fox', animation:new CellAnimation(AshFoxAttack), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ash-fox/attack-v3/sheet.png',import.meta.url).href},
  'crystal-lizard': {key:'attack-crystal-lizard', animation:new CellAnimation(CrystalLizardAttack), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-lizard/attack-v3/sheet.png',import.meta.url).href},
  'moss-turtle': {key:'attack-moss-turtle', animation:new CellAnimation(MossTurtleAttack), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/moss-turtle/attack-v3/sheet.png',import.meta.url).href},
  'mist-frog': {key:'attack-mist-frog', animation:new CellAnimation(MistFrogAttack), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/mist-frog/attack-v3/sheet.png',import.meta.url).href},
  'sand-scorpion': {key:'attack-sand-scorpion', animation:new CellAnimation(SandScorpionAttack), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/sand-scorpion/attack-v2/sheet.png',import.meta.url).href},
  'ember-hedgehog': {key:'attack-ember-hedgehog', animation:new CellAnimation(EmberHedgehogAttack), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ember-hedgehog/attack-v2/sheet.png',import.meta.url).href},
  'crystal-bat': {key:'attack-crystal-bat', animation:new CellAnimation(CrystalBatAttack), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-bat/attack-v2/sheet.png',import.meta.url).href},
};
export const MONSTER_HURT_ASSETS: Record<string, MonsterBattleAsset> = {
  'slime': {key:'hurt-slime', animation:new CellAnimation(SlimeHurt), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/slime/hurt-v1/sheet.png',import.meta.url).href},
  'field-rabbit': {key:'hurt-field-rabbit', animation:new CellAnimation(FieldRabbitHurt), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/field-rabbit/hurt-v1/sheet.png',import.meta.url).href},
  'beast': {key:'hurt-beast', animation:new CellAnimation(BeastHurt), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/beast/hurt-v1/sheet.png',import.meta.url).href},
  'giant': {key:'hurt-giant', animation:new CellAnimation(GiantHurt), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/giant/hurt-v1/sheet.png',import.meta.url).href},
  'stone-crab': {key:'hurt-stone-crab', animation:new CellAnimation(StoneCrabHurt), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/stone-crab/hurt-v1/sheet.png',import.meta.url).href},
  'ridge-boar': {key:'hurt-ridge-boar', animation:new CellAnimation(RidgeBoarHurt), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ridge-boar/hurt-v1/sheet.png',import.meta.url).href},
  'lantern-moth': {key:'hurt-lantern-moth', animation:new CellAnimation(LanternMothHurt), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/lantern-moth/hurt-v1/sheet.png',import.meta.url).href},
  'reed-crawler': {key:'hurt-reed-crawler', animation:new CellAnimation(ReedCrawlerHurt), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/reed-crawler/hurt-v1/sheet.png',import.meta.url).href},
  'ash-fox': {key:'hurt-ash-fox', animation:new CellAnimation(AshFoxHurt), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ash-fox/hurt-v1/sheet.png',import.meta.url).href},
  'crystal-lizard': {key:'hurt-crystal-lizard', animation:new CellAnimation(CrystalLizardHurt), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-lizard/hurt-v1/sheet.png',import.meta.url).href},
  'moss-turtle': {key:'hurt-moss-turtle', animation:new CellAnimation(MossTurtleHurt), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/moss-turtle/hurt-v1/sheet.png',import.meta.url).href},
  'mist-frog': {key:'hurt-mist-frog', animation:new CellAnimation(MistFrogHurt), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/mist-frog/hurt-v1/sheet.png',import.meta.url).href},
  'sand-scorpion': {key:'hurt-sand-scorpion', animation:new CellAnimation(SandScorpionHurt), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/sand-scorpion/hurt-v1/sheet.png',import.meta.url).href},
  'ember-hedgehog': {key:'hurt-ember-hedgehog', animation:new CellAnimation(EmberHedgehogHurt), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ember-hedgehog/hurt-v1/sheet.png',import.meta.url).href},
  'crystal-bat': {key:'hurt-crystal-bat', animation:new CellAnimation(CrystalBatHurt), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-bat/hurt-v1/sheet.png',import.meta.url).href},
};
export const battleMonsterKind=(kind:string)=>kind==='ash-fox-combat'?'ash-fox':kind;

import {CellAnimation} from './cellAnimation';
import {MONSTER_READY_METADATA,MONSTER_ATTACK_METADATA,MONSTER_HURT_METADATA} from './monsterBattleMetadata';


export type MonsterBattleAsset = {key:string; animation:CellAnimation; url:()=>string};
export const MONSTER_READY_ASSETS: Record<string, MonsterBattleAsset> = {
  'slime': {key:'ready-slime', animation:new CellAnimation(MONSTER_READY_METADATA['slime']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/slime/ready-v1/sheet.png',import.meta.url).href},
  'field-rabbit': {key:'ready-field-rabbit', animation:new CellAnimation(MONSTER_READY_METADATA['field-rabbit']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/field-rabbit/ready-v1/sheet.png',import.meta.url).href},
  'beast': {key:'ready-beast', animation:new CellAnimation(MONSTER_READY_METADATA['beast']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/beast/ready-v1/sheet.png',import.meta.url).href},
  'giant': {key:'ready-giant', animation:new CellAnimation(MONSTER_READY_METADATA['giant']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/giant/ready-v1/sheet.png',import.meta.url).href},
  'stone-crab': {key:'ready-stone-crab', animation:new CellAnimation(MONSTER_READY_METADATA['stone-crab']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/stone-crab/ready-v1/sheet.png',import.meta.url).href},
  'ridge-boar': {key:'ready-ridge-boar', animation:new CellAnimation(MONSTER_READY_METADATA['ridge-boar']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ridge-boar/ready-v1/sheet.png',import.meta.url).href},
  'lantern-moth': {key:'ready-lantern-moth', animation:new CellAnimation(MONSTER_READY_METADATA['lantern-moth']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/lantern-moth/ready-v1/sheet.png',import.meta.url).href},
  'reed-crawler': {key:'ready-reed-crawler', animation:new CellAnimation(MONSTER_READY_METADATA['reed-crawler']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/reed-crawler/ready-v1/sheet.png',import.meta.url).href},
  'ash-fox': {key:'ready-ash-fox', animation:new CellAnimation(MONSTER_READY_METADATA['ash-fox']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ash-fox/ready-v1/sheet.png',import.meta.url).href},
  'crystal-lizard': {key:'ready-crystal-lizard', animation:new CellAnimation(MONSTER_READY_METADATA['crystal-lizard']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-lizard/ready-v1/sheet.png',import.meta.url).href},
  'moss-turtle': {key:'ready-moss-turtle', animation:new CellAnimation(MONSTER_READY_METADATA['moss-turtle']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/moss-turtle/ready-v1/sheet.png',import.meta.url).href},
  'mist-frog': {key:'ready-mist-frog', animation:new CellAnimation(MONSTER_READY_METADATA['mist-frog']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/mist-frog/ready-v1/sheet.png',import.meta.url).href},
  'sand-scorpion': {key:'ready-sand-scorpion', animation:new CellAnimation(MONSTER_READY_METADATA['sand-scorpion']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/sand-scorpion/ready-v1/sheet.png',import.meta.url).href},
  'ember-hedgehog': {key:'ready-ember-hedgehog', animation:new CellAnimation(MONSTER_READY_METADATA['ember-hedgehog']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ember-hedgehog/ready-v1/sheet.png',import.meta.url).href},
  'crystal-bat': {key:'ready-crystal-bat', animation:new CellAnimation(MONSTER_READY_METADATA['crystal-bat']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-bat/ready-v1/sheet.png',import.meta.url).href},
};
export const MONSTER_ATTACK_ASSETS: Record<string, MonsterBattleAsset> = {
  'slime': {key:'attack-slime', animation:new CellAnimation(MONSTER_ATTACK_METADATA['slime']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/slime/attack-v2/sheet.png',import.meta.url).href},
  'field-rabbit': {key:'attack-field-rabbit', animation:new CellAnimation(MONSTER_ATTACK_METADATA['field-rabbit']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/field-rabbit/attack-v2/sheet.png',import.meta.url).href},
  'beast': {key:'attack-beast', animation:new CellAnimation(MONSTER_ATTACK_METADATA['beast']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/beast/attack-v2/sheet.png',import.meta.url).href},
  'giant': {key:'attack-giant', animation:new CellAnimation(MONSTER_ATTACK_METADATA['giant']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/giant/attack-v3/sheet.png',import.meta.url).href},
  'stone-crab': {key:'attack-stone-crab', animation:new CellAnimation(MONSTER_ATTACK_METADATA['stone-crab']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/stone-crab/attack-v2/sheet.png',import.meta.url).href},
  'ridge-boar': {key:'attack-ridge-boar', animation:new CellAnimation(MONSTER_ATTACK_METADATA['ridge-boar']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ridge-boar/attack-v2/sheet.png',import.meta.url).href},
  'lantern-moth': {key:'attack-lantern-moth', animation:new CellAnimation(MONSTER_ATTACK_METADATA['lantern-moth']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/lantern-moth/attack-v1/sheet.png',import.meta.url).href},
  'reed-crawler': {key:'attack-reed-crawler', animation:new CellAnimation(MONSTER_ATTACK_METADATA['reed-crawler']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/reed-crawler/attack-v3/sheet.png',import.meta.url).href},
  'ash-fox': {key:'attack-ash-fox', animation:new CellAnimation(MONSTER_ATTACK_METADATA['ash-fox']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ash-fox/attack-v3/sheet.png',import.meta.url).href},
  'crystal-lizard': {key:'attack-crystal-lizard', animation:new CellAnimation(MONSTER_ATTACK_METADATA['crystal-lizard']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-lizard/attack-v3/sheet.png',import.meta.url).href},
  'moss-turtle': {key:'attack-moss-turtle', animation:new CellAnimation(MONSTER_ATTACK_METADATA['moss-turtle']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/moss-turtle/attack-v3/sheet.png',import.meta.url).href},
  'mist-frog': {key:'attack-mist-frog', animation:new CellAnimation(MONSTER_ATTACK_METADATA['mist-frog']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/mist-frog/attack-v3/sheet.png',import.meta.url).href},
  'sand-scorpion': {key:'attack-sand-scorpion', animation:new CellAnimation(MONSTER_ATTACK_METADATA['sand-scorpion']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/sand-scorpion/attack-v2/sheet.png',import.meta.url).href},
  'ember-hedgehog': {key:'attack-ember-hedgehog', animation:new CellAnimation(MONSTER_ATTACK_METADATA['ember-hedgehog']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ember-hedgehog/attack-v2/sheet.png',import.meta.url).href},
  'crystal-bat': {key:'attack-crystal-bat', animation:new CellAnimation(MONSTER_ATTACK_METADATA['crystal-bat']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-bat/attack-v2/sheet.png',import.meta.url).href},
};
export const MONSTER_HURT_ASSETS: Record<string, MonsterBattleAsset> = {
  'slime': {key:'hurt-slime', animation:new CellAnimation(MONSTER_HURT_METADATA['slime']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/slime/hurt-v1/sheet.png',import.meta.url).href},
  'field-rabbit': {key:'hurt-field-rabbit', animation:new CellAnimation(MONSTER_HURT_METADATA['field-rabbit']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/field-rabbit/hurt-v1/sheet.png',import.meta.url).href},
  'beast': {key:'hurt-beast', animation:new CellAnimation(MONSTER_HURT_METADATA['beast']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/beast/hurt-v1/sheet.png',import.meta.url).href},
  'giant': {key:'hurt-giant', animation:new CellAnimation(MONSTER_HURT_METADATA['giant']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/giant/hurt-v1/sheet.png',import.meta.url).href},
  'stone-crab': {key:'hurt-stone-crab', animation:new CellAnimation(MONSTER_HURT_METADATA['stone-crab']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/stone-crab/hurt-v1/sheet.png',import.meta.url).href},
  'ridge-boar': {key:'hurt-ridge-boar', animation:new CellAnimation(MONSTER_HURT_METADATA['ridge-boar']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ridge-boar/hurt-v1/sheet.png',import.meta.url).href},
  'lantern-moth': {key:'hurt-lantern-moth', animation:new CellAnimation(MONSTER_HURT_METADATA['lantern-moth']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/lantern-moth/hurt-v1/sheet.png',import.meta.url).href},
  'reed-crawler': {key:'hurt-reed-crawler', animation:new CellAnimation(MONSTER_HURT_METADATA['reed-crawler']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/reed-crawler/hurt-v1/sheet.png',import.meta.url).href},
  'ash-fox': {key:'hurt-ash-fox', animation:new CellAnimation(MONSTER_HURT_METADATA['ash-fox']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ash-fox/hurt-v1/sheet.png',import.meta.url).href},
  'crystal-lizard': {key:'hurt-crystal-lizard', animation:new CellAnimation(MONSTER_HURT_METADATA['crystal-lizard']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-lizard/hurt-v1/sheet.png',import.meta.url).href},
  'moss-turtle': {key:'hurt-moss-turtle', animation:new CellAnimation(MONSTER_HURT_METADATA['moss-turtle']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/moss-turtle/hurt-v1/sheet.png',import.meta.url).href},
  'mist-frog': {key:'hurt-mist-frog', animation:new CellAnimation(MONSTER_HURT_METADATA['mist-frog']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/mist-frog/hurt-v1/sheet.png',import.meta.url).href},
  'sand-scorpion': {key:'hurt-sand-scorpion', animation:new CellAnimation(MONSTER_HURT_METADATA['sand-scorpion']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/sand-scorpion/hurt-v1/sheet.png',import.meta.url).href},
  'ember-hedgehog': {key:'hurt-ember-hedgehog', animation:new CellAnimation(MONSTER_HURT_METADATA['ember-hedgehog']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ember-hedgehog/hurt-v1/sheet.png',import.meta.url).href},
  'crystal-bat': {key:'hurt-crystal-bat', animation:new CellAnimation(MONSTER_HURT_METADATA['crystal-bat']), url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-bat/hurt-v1/sheet.png',import.meta.url).href},
};
export const battleMonsterKind=(kind:string)=>kind==='ash-fox-combat'?'ash-fox':kind;

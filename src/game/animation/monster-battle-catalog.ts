// prepare:sprite-assets로 생성. sprite-assets.lock.yaml과 actor-ledger.lock.yaml에서 관리한다.
import registeredMonsterSheet0 from '../../../../slime-assets/assets/sprites/monsters/registered/ash-fox/attack-v3/sheet.animation.json';
import registeredMonsterSheet1 from '../../../../slime-assets/assets/sprites/monsters/registered/ash-fox/hurt-v1/sheet.animation.json';
import registeredMonsterSheet2 from '../../../../slime-assets/assets/sprites/monsters/registered/ash-fox/ready-v1/sheet.animation.json';
import registeredMonsterSheet3 from '../../../../slime-assets/assets/sprites/monsters/registered/beast/attack-v2/sheet.animation.json';
import registeredMonsterSheet4 from '../../../../slime-assets/assets/sprites/monsters/registered/beast/hurt-v1/sheet.animation.json';
import registeredMonsterSheet5 from '../../../../slime-assets/assets/sprites/monsters/registered/beast/ready-v1/sheet.animation.json';
import registeredMonsterSheet6 from '../../../../slime-assets/assets/sprites/monsters/registered/crystal-bat/attack-v2/sheet.animation.json';
import registeredMonsterSheet7 from '../../../../slime-assets/assets/sprites/monsters/registered/crystal-bat/hurt-v1/sheet.animation.json';
import registeredMonsterSheet8 from '../../../../slime-assets/assets/sprites/monsters/registered/crystal-bat/ready-v1/sheet.animation.json';
import registeredMonsterSheet9 from '../../../../slime-assets/assets/sprites/monsters/registered/crystal-lizard/attack-v3/sheet.animation.json';
import registeredMonsterSheet10 from '../../../../slime-assets/assets/sprites/monsters/registered/crystal-lizard/hurt-v1/sheet.animation.json';
import registeredMonsterSheet11 from '../../../../slime-assets/assets/sprites/monsters/registered/crystal-lizard/ready-v1/sheet.animation.json';
import registeredMonsterSheet12 from '../../../../slime-assets/assets/sprites/monsters/registered/ember-hedgehog/attack-v2/sheet.animation.json';
import registeredMonsterSheet13 from '../../../../slime-assets/assets/sprites/monsters/registered/ember-hedgehog/hurt-v1/sheet.animation.json';
import registeredMonsterSheet14 from '../../../../slime-assets/assets/sprites/monsters/registered/ember-hedgehog/ready-v1/sheet.animation.json';
import registeredMonsterSheet15 from '../../../../slime-assets/assets/sprites/monsters/registered/field-rabbit/attack-v2/sheet.animation.json';
import registeredMonsterSheet16 from '../../../../slime-assets/assets/sprites/monsters/registered/field-rabbit/hurt-v1/sheet.animation.json';
import registeredMonsterSheet17 from '../../../../slime-assets/assets/sprites/monsters/registered/field-rabbit/ready-v1/sheet.animation.json';
import registeredMonsterSheet18 from '../../../../slime-assets/assets/sprites/monsters/registered/giant/attack-v3/sheet.animation.json';
import registeredMonsterSheet19 from '../../../../slime-assets/assets/sprites/monsters/registered/giant/hurt-v1/sheet.animation.json';
import registeredMonsterSheet20 from '../../../../slime-assets/assets/sprites/monsters/registered/giant/ready-v1/sheet.animation.json';
import registeredMonsterSheet21 from '../../../../slime-assets/assets/sprites/monsters/registered/lantern-moth/attack-v1/sheet.animation.json';
import registeredMonsterSheet22 from '../../../../slime-assets/assets/sprites/monsters/registered/lantern-moth/hurt-v1/sheet.animation.json';
import registeredMonsterSheet23 from '../../../../slime-assets/assets/sprites/monsters/registered/lantern-moth/ready-v1/sheet.animation.json';
import registeredMonsterSheet24 from '../../../../slime-assets/assets/sprites/monsters/registered/mist-frog/attack-v3/sheet.animation.json';
import registeredMonsterSheet25 from '../../../../slime-assets/assets/sprites/monsters/registered/mist-frog/hurt-v1/sheet.animation.json';
import registeredMonsterSheet26 from '../../../../slime-assets/assets/sprites/monsters/registered/mist-frog/ready-v1/sheet.animation.json';
import registeredMonsterSheet27 from '../../../../slime-assets/assets/sprites/monsters/registered/moss-turtle/attack-v3/sheet.animation.json';
import registeredMonsterSheet28 from '../../../../slime-assets/assets/sprites/monsters/registered/moss-turtle/hurt-v1/sheet.animation.json';
import registeredMonsterSheet29 from '../../../../slime-assets/assets/sprites/monsters/registered/moss-turtle/ready-v1/sheet.animation.json';
import registeredMonsterSheet30 from '../../../../slime-assets/assets/sprites/monsters/registered/reed-crawler/attack-v3/sheet.animation.json';
import registeredMonsterSheet31 from '../../../../slime-assets/assets/sprites/monsters/registered/reed-crawler/hurt-v1/sheet.animation.json';
import registeredMonsterSheet32 from '../../../../slime-assets/assets/sprites/monsters/registered/reed-crawler/ready-v1/sheet.animation.json';
import registeredMonsterSheet33 from '../../../../slime-assets/assets/sprites/monsters/registered/ridge-boar/attack-v2/sheet.animation.json';
import registeredMonsterSheet34 from '../../../../slime-assets/assets/sprites/monsters/registered/ridge-boar/hurt-v1/sheet.animation.json';
import registeredMonsterSheet35 from '../../../../slime-assets/assets/sprites/monsters/registered/ridge-boar/ready-v1/sheet.animation.json';
import registeredMonsterSheet36 from '../../../../slime-assets/assets/sprites/monsters/registered/sand-scorpion/attack-v2/sheet.animation.json';
import registeredMonsterSheet37 from '../../../../slime-assets/assets/sprites/monsters/registered/sand-scorpion/hurt-v1/sheet.animation.json';
import registeredMonsterSheet38 from '../../../../slime-assets/assets/sprites/monsters/registered/sand-scorpion/ready-v1/sheet.animation.json';
import registeredMonsterSheet39 from '../../../../slime-assets/assets/sprites/monsters/registered/slime/attack-v2/sheet.animation.json';
import registeredMonsterSheet40 from '../../../../slime-assets/assets/sprites/monsters/registered/slime/hurt-v1/sheet.animation.json';
import registeredMonsterSheet41 from '../../../../slime-assets/assets/sprites/monsters/registered/slime/ready-v1/sheet.animation.json';
import registeredMonsterSheet42 from '../../../../slime-assets/assets/sprites/monsters/registered/stone-crab/attack-v2/sheet.animation.json';
import registeredMonsterSheet43 from '../../../../slime-assets/assets/sprites/monsters/registered/stone-crab/hurt-v1/sheet.animation.json';
import registeredMonsterSheet44 from '../../../../slime-assets/assets/sprites/monsters/registered/stone-crab/ready-v1/sheet.animation.json';
export const registeredMonsterSheets = [
  {id:'ash-fox',action:'attack',meta:registeredMonsterSheet0,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ash-fox/attack-v3/sheet.png',import.meta.url).href},
  {id:'ash-fox',action:'hurt',meta:registeredMonsterSheet1,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ash-fox/hurt-v1/sheet.png',import.meta.url).href},
  {id:'ash-fox',action:'ready',meta:registeredMonsterSheet2,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ash-fox/ready-v1/sheet.png',import.meta.url).href},
  {id:'beast',action:'attack',meta:registeredMonsterSheet3,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/beast/attack-v2/sheet.png',import.meta.url).href},
  {id:'beast',action:'hurt',meta:registeredMonsterSheet4,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/beast/hurt-v1/sheet.png',import.meta.url).href},
  {id:'beast',action:'ready',meta:registeredMonsterSheet5,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/beast/ready-v1/sheet.png',import.meta.url).href},
  {id:'crystal-bat',action:'attack',meta:registeredMonsterSheet6,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-bat/attack-v2/sheet.png',import.meta.url).href},
  {id:'crystal-bat',action:'hurt',meta:registeredMonsterSheet7,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-bat/hurt-v1/sheet.png',import.meta.url).href},
  {id:'crystal-bat',action:'ready',meta:registeredMonsterSheet8,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-bat/ready-v1/sheet.png',import.meta.url).href},
  {id:'crystal-lizard',action:'attack',meta:registeredMonsterSheet9,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-lizard/attack-v3/sheet.png',import.meta.url).href},
  {id:'crystal-lizard',action:'hurt',meta:registeredMonsterSheet10,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-lizard/hurt-v1/sheet.png',import.meta.url).href},
  {id:'crystal-lizard',action:'ready',meta:registeredMonsterSheet11,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-lizard/ready-v1/sheet.png',import.meta.url).href},
  {id:'ember-hedgehog',action:'attack',meta:registeredMonsterSheet12,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ember-hedgehog/attack-v2/sheet.png',import.meta.url).href},
  {id:'ember-hedgehog',action:'hurt',meta:registeredMonsterSheet13,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ember-hedgehog/hurt-v1/sheet.png',import.meta.url).href},
  {id:'ember-hedgehog',action:'ready',meta:registeredMonsterSheet14,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ember-hedgehog/ready-v1/sheet.png',import.meta.url).href},
  {id:'field-rabbit',action:'attack',meta:registeredMonsterSheet15,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/field-rabbit/attack-v2/sheet.png',import.meta.url).href},
  {id:'field-rabbit',action:'hurt',meta:registeredMonsterSheet16,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/field-rabbit/hurt-v1/sheet.png',import.meta.url).href},
  {id:'field-rabbit',action:'ready',meta:registeredMonsterSheet17,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/field-rabbit/ready-v1/sheet.png',import.meta.url).href},
  {id:'giant',action:'attack',meta:registeredMonsterSheet18,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/giant/attack-v3/sheet.png',import.meta.url).href},
  {id:'giant',action:'hurt',meta:registeredMonsterSheet19,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/giant/hurt-v1/sheet.png',import.meta.url).href},
  {id:'giant',action:'ready',meta:registeredMonsterSheet20,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/giant/ready-v1/sheet.png',import.meta.url).href},
  {id:'lantern-moth',action:'attack',meta:registeredMonsterSheet21,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/lantern-moth/attack-v1/sheet.png',import.meta.url).href},
  {id:'lantern-moth',action:'hurt',meta:registeredMonsterSheet22,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/lantern-moth/hurt-v1/sheet.png',import.meta.url).href},
  {id:'lantern-moth',action:'ready',meta:registeredMonsterSheet23,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/lantern-moth/ready-v1/sheet.png',import.meta.url).href},
  {id:'mist-frog',action:'attack',meta:registeredMonsterSheet24,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/mist-frog/attack-v3/sheet.png',import.meta.url).href},
  {id:'mist-frog',action:'hurt',meta:registeredMonsterSheet25,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/mist-frog/hurt-v1/sheet.png',import.meta.url).href},
  {id:'mist-frog',action:'ready',meta:registeredMonsterSheet26,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/mist-frog/ready-v1/sheet.png',import.meta.url).href},
  {id:'moss-turtle',action:'attack',meta:registeredMonsterSheet27,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/moss-turtle/attack-v3/sheet.png',import.meta.url).href},
  {id:'moss-turtle',action:'hurt',meta:registeredMonsterSheet28,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/moss-turtle/hurt-v1/sheet.png',import.meta.url).href},
  {id:'moss-turtle',action:'ready',meta:registeredMonsterSheet29,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/moss-turtle/ready-v1/sheet.png',import.meta.url).href},
  {id:'reed-crawler',action:'attack',meta:registeredMonsterSheet30,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/reed-crawler/attack-v3/sheet.png',import.meta.url).href},
  {id:'reed-crawler',action:'hurt',meta:registeredMonsterSheet31,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/reed-crawler/hurt-v1/sheet.png',import.meta.url).href},
  {id:'reed-crawler',action:'ready',meta:registeredMonsterSheet32,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/reed-crawler/ready-v1/sheet.png',import.meta.url).href},
  {id:'ridge-boar',action:'attack',meta:registeredMonsterSheet33,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ridge-boar/attack-v2/sheet.png',import.meta.url).href},
  {id:'ridge-boar',action:'hurt',meta:registeredMonsterSheet34,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ridge-boar/hurt-v1/sheet.png',import.meta.url).href},
  {id:'ridge-boar',action:'ready',meta:registeredMonsterSheet35,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ridge-boar/ready-v1/sheet.png',import.meta.url).href},
  {id:'sand-scorpion',action:'attack',meta:registeredMonsterSheet36,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/sand-scorpion/attack-v2/sheet.png',import.meta.url).href},
  {id:'sand-scorpion',action:'hurt',meta:registeredMonsterSheet37,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/sand-scorpion/hurt-v1/sheet.png',import.meta.url).href},
  {id:'sand-scorpion',action:'ready',meta:registeredMonsterSheet38,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/sand-scorpion/ready-v1/sheet.png',import.meta.url).href},
  {id:'slime',action:'attack',meta:registeredMonsterSheet39,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/slime/attack-v2/sheet.png',import.meta.url).href},
  {id:'slime',action:'hurt',meta:registeredMonsterSheet40,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/slime/hurt-v1/sheet.png',import.meta.url).href},
  {id:'slime',action:'ready',meta:registeredMonsterSheet41,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/slime/ready-v1/sheet.png',import.meta.url).href},
  {id:'stone-crab',action:'attack',meta:registeredMonsterSheet42,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/stone-crab/attack-v2/sheet.png',import.meta.url).href},
  {id:'stone-crab',action:'hurt',meta:registeredMonsterSheet43,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/stone-crab/hurt-v1/sheet.png',import.meta.url).href},
  {id:'stone-crab',action:'ready',meta:registeredMonsterSheet44,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/stone-crab/ready-v1/sheet.png',import.meta.url).href},
] as const;

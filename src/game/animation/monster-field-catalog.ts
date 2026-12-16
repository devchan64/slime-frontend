// prepare:sprite-assets로 생성. sprite-assets.lock.yaml과 actor-ledger.lock.yaml에서 관리한다.
import registeredMonsterSheet0 from '../../../../slime-assets/assets/sprites/monsters/registered/ash-fox/idle-v1/sheet.animation.json';
import registeredMonsterSheet1 from '../../../../slime-assets/assets/sprites/monsters/registered/ash-fox/idle-v2/sheet.animation.json';
import registeredMonsterSheet2 from '../../../../slime-assets/assets/sprites/monsters/registered/beast/idle-v1/sheet.animation.json';
import registeredMonsterSheet3 from '../../../../slime-assets/assets/sprites/monsters/registered/crystal-bat/idle-v1/sheet.animation.json';
import registeredMonsterSheet4 from '../../../../slime-assets/assets/sprites/monsters/registered/crystal-lizard/idle-v1/sheet.animation.json';
import registeredMonsterSheet5 from '../../../../slime-assets/assets/sprites/monsters/registered/ember-hedgehog/idle-v1/sheet.animation.json';
import registeredMonsterSheet6 from '../../../../slime-assets/assets/sprites/monsters/registered/field-rabbit/idle-v1/sheet.animation.json';
import registeredMonsterSheet7 from '../../../../slime-assets/assets/sprites/monsters/registered/giant/idle-v1/sheet.animation.json';
import registeredMonsterSheet8 from '../../../../slime-assets/assets/sprites/monsters/registered/lantern-moth/idle-v1/sheet.animation.json';
import registeredMonsterSheet9 from '../../../../slime-assets/assets/sprites/monsters/registered/mist-frog/idle-v1/sheet.animation.json';
import registeredMonsterSheet10 from '../../../../slime-assets/assets/sprites/monsters/registered/moss-turtle/idle-v1/sheet.animation.json';
import registeredMonsterSheet11 from '../../../../slime-assets/assets/sprites/monsters/registered/reed-crawler/idle-v1/sheet.animation.json';
import registeredMonsterSheet12 from '../../../../slime-assets/assets/sprites/monsters/registered/ridge-boar/idle-v1/sheet.animation.json';
import registeredMonsterSheet13 from '../../../../slime-assets/assets/sprites/monsters/registered/sand-scorpion/idle-v1/sheet.animation.json';
import registeredMonsterSheet14 from '../../../../slime-assets/assets/sprites/monsters/registered/slime/idle-v1/sheet.animation.json';
import registeredMonsterSheet15 from '../../../../slime-assets/assets/sprites/monsters/registered/stone-crab/idle-v1/sheet.animation.json';
export const registeredMonsterSheets = [
  {id:'ash-fox',action:'idle',meta:registeredMonsterSheet0,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ash-fox/idle-v1/sheet.png',import.meta.url).href},
  {id:'ash-fox-combat',action:'idle',meta:registeredMonsterSheet1,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ash-fox/idle-v2/sheet.png',import.meta.url).href},
  {id:'beast',action:'idle',meta:registeredMonsterSheet2,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/beast/idle-v1/sheet.png',import.meta.url).href},
  {id:'crystal-bat',action:'idle',meta:registeredMonsterSheet3,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-bat/idle-v1/sheet.png',import.meta.url).href},
  {id:'crystal-lizard',action:'idle',meta:registeredMonsterSheet4,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-lizard/idle-v1/sheet.png',import.meta.url).href},
  {id:'ember-hedgehog',action:'idle',meta:registeredMonsterSheet5,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ember-hedgehog/idle-v1/sheet.png',import.meta.url).href},
  {id:'field-rabbit',action:'idle',meta:registeredMonsterSheet6,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/field-rabbit/idle-v1/sheet.png',import.meta.url).href},
  {id:'giant',action:'idle',meta:registeredMonsterSheet7,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/giant/idle-v1/sheet.png',import.meta.url).href},
  {id:'lantern-moth',action:'idle',meta:registeredMonsterSheet8,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/lantern-moth/idle-v1/sheet.png',import.meta.url).href},
  {id:'mist-frog',action:'idle',meta:registeredMonsterSheet9,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/mist-frog/idle-v1/sheet.png',import.meta.url).href},
  {id:'moss-turtle',action:'idle',meta:registeredMonsterSheet10,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/moss-turtle/idle-v1/sheet.png',import.meta.url).href},
  {id:'reed-crawler',action:'idle',meta:registeredMonsterSheet11,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/reed-crawler/idle-v1/sheet.png',import.meta.url).href},
  {id:'ridge-boar',action:'idle',meta:registeredMonsterSheet12,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ridge-boar/idle-v1/sheet.png',import.meta.url).href},
  {id:'sand-scorpion',action:'idle',meta:registeredMonsterSheet13,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/sand-scorpion/idle-v1/sheet.png',import.meta.url).href},
  {id:'slime',action:'idle',meta:registeredMonsterSheet14,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/slime/idle-v1/sheet.png',import.meta.url).href},
  {id:'stone-crab',action:'idle',meta:registeredMonsterSheet15,url:()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/stone-crab/idle-v1/sheet.png',import.meta.url).href},
] as const;

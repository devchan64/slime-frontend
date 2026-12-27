// prepare:sprite-assets로 생성. sprite-assets.lock.yaml과 actor-ledger.lock.yaml에서 관리한다.
import {sheets} from './ledger.generated';
const registeredMonsterSheet0=sheets['assets/sprites/monsters/registered/apple-mimic/idle-main/sheet.animation.json'];
const registeredMonsterSheet1=sheets['assets/sprites/monsters/registered/ash-fox/idle-v1/sheet.animation.json'];
const registeredMonsterSheet2=sheets['assets/sprites/monsters/registered/beast-elder/idle-v1/sheet.animation.json'];
const registeredMonsterSheet3=sheets['assets/sprites/monsters/registered/beast/idle-v1/sheet.animation.json'];
const registeredMonsterSheet4=sheets['assets/sprites/monsters/registered/captain/idle-v1/sheet.animation.json'];
const registeredMonsterSheet5=sheets['assets/sprites/monsters/registered/captain/walk-v1/sheet.animation.json'];
const registeredMonsterSheet6=sheets['assets/sprites/monsters/registered/crystal-bat/idle-v1/sheet.animation.json'];
const registeredMonsterSheet7=sheets['assets/sprites/monsters/registered/crystal-lizard/idle-v1/sheet.animation.json'];
const registeredMonsterSheet8=sheets['assets/sprites/monsters/registered/ember-hedgehog/idle-v1/sheet.animation.json'];
const registeredMonsterSheet9=sheets['assets/sprites/monsters/registered/field-rabbit/idle-v1/sheet.animation.json'];
const registeredMonsterSheet10=sheets['assets/sprites/monsters/registered/giant/idle-v1/sheet.animation.json'];
const registeredMonsterSheet11=sheets['assets/sprites/monsters/registered/guard/idle-v1/sheet.animation.json'];
const registeredMonsterSheet12=sheets['assets/sprites/monsters/registered/guard/walk-v1/sheet.animation.json'];
const registeredMonsterSheet13=sheets['assets/sprites/monsters/registered/lantern-moth/idle-v1/sheet.animation.json'];
const registeredMonsterSheet14=sheets['assets/sprites/monsters/registered/mist-frog/idle-v1/sheet.animation.json'];
const registeredMonsterSheet15=sheets['assets/sprites/monsters/registered/moss-turtle/idle-v1/sheet.animation.json'];
const registeredMonsterSheet16=sheets['assets/sprites/monsters/registered/orchard-moss-turtle/idle-v1/sheet.animation.json'];
const registeredMonsterSheet17=sheets['assets/sprites/monsters/registered/pursuer/idle-v1/sheet.animation.json'];
const registeredMonsterSheet18=sheets['assets/sprites/monsters/registered/pursuer/walk-v1/sheet.animation.json'];
const registeredMonsterSheet19=sheets['assets/sprites/monsters/registered/reed-crawler/idle-v1/sheet.animation.json'];
const registeredMonsterSheet20=sheets['assets/sprites/monsters/registered/ridge-boar/idle-v1/sheet.animation.json'];
const registeredMonsterSheet21=sheets['assets/sprites/monsters/registered/sand-scorpion/idle-v1/sheet.animation.json'];
const registeredMonsterSheet22=sheets['assets/sprites/monsters/registered/serk/idle-v1/sheet.animation.json'];
const registeredMonsterSheet23=sheets['assets/sprites/monsters/registered/serk/walk-v1/sheet.animation.json'];
const registeredMonsterSheet24=sheets['assets/sprites/monsters/registered/slime/idle-v1/sheet.animation.json'];
const registeredMonsterSheet25=sheets['assets/sprites/monsters/registered/spore-snail/idle-main/sheet.animation.json'];
const registeredMonsterSheet26=sheets['assets/sprites/monsters/registered/stone-crab/idle-v1/sheet.animation.json'];
const registeredMonsterSheet27=sheets['assets/sprites/monsters/registered/straw-scarecrow/idle-main/sheet.animation.json'];
export const registeredMonsterSheets = [
  {id:'apple-mimic',action:'idle',folder:'idle-main',meta:registeredMonsterSheet0,urlIndex:0},
  {id:'ash-fox',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet1,urlIndex:1},
  {id:'beast-elder',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet2,urlIndex:2},
  {id:'beast',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet3,urlIndex:3},
  {id:'captain',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet4,urlIndex:4},
  {id:'captain',action:'walk',folder:'walk-v1',meta:registeredMonsterSheet5,urlIndex:5},
  {id:'crystal-bat',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet6,urlIndex:6},
  {id:'crystal-lizard',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet7,urlIndex:7},
  {id:'ember-hedgehog',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet8,urlIndex:8},
  {id:'field-rabbit',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet9,urlIndex:9},
  {id:'giant',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet10,urlIndex:10},
  {id:'guard',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet11,urlIndex:11},
  {id:'guard',action:'walk',folder:'walk-v1',meta:registeredMonsterSheet12,urlIndex:12},
  {id:'lantern-moth',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet13,urlIndex:13},
  {id:'mist-frog',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet14,urlIndex:14},
  {id:'moss-turtle',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet15,urlIndex:15},
  {id:'orchard-moss-turtle',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet16,urlIndex:16},
  {id:'pursuer',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet17,urlIndex:17},
  {id:'pursuer',action:'walk',folder:'walk-v1',meta:registeredMonsterSheet18,urlIndex:18},
  {id:'reed-crawler',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet19,urlIndex:19},
  {id:'ridge-boar',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet20,urlIndex:20},
  {id:'sand-scorpion',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet21,urlIndex:21},
  {id:'serk',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet22,urlIndex:22},
  {id:'serk',action:'walk',folder:'walk-v1',meta:registeredMonsterSheet23,urlIndex:23},
  {id:'slime',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet24,urlIndex:24},
  {id:'spore-snail',action:'idle',folder:'idle-main',meta:registeredMonsterSheet25,urlIndex:25},
  {id:'stone-crab',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet26,urlIndex:26},
  {id:'straw-scarecrow',action:'idle',folder:'idle-main',meta:registeredMonsterSheet27,urlIndex:27},
] as const;
export const registeredFieldUrls = [
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/apple-mimic/idle-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ash-fox/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/beast-elder/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/beast/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/captain/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/captain/walk-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-bat/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-lizard/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ember-hedgehog/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/field-rabbit/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/giant/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/guard/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/guard/walk-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/lantern-moth/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/mist-frog/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/moss-turtle/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/orchard-moss-turtle/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/pursuer/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/pursuer/walk-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/reed-crawler/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ridge-boar/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/sand-scorpion/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/serk/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/serk/walk-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/slime/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/spore-snail/idle-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/stone-crab/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/straw-scarecrow/idle-main/sheet.png',import.meta.url).href,
] as const;

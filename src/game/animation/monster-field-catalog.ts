// prepare:sprite-assets로 생성. sprite-assets.lock.yaml과 actor-ledger.lock.yaml에서 관리한다.
import {sheets} from './ledger.generated';
const registeredMonsterSheet0=sheets['assets/sprites/monsters/registered/ash-fox/idle-v1/sheet.animation.json'];
const registeredMonsterSheet1=sheets['assets/sprites/monsters/registered/ash-fox/idle-v2/sheet.animation.json'];
const registeredMonsterSheet2=sheets['assets/sprites/monsters/registered/beast/idle-v1/sheet.animation.json'];
const registeredMonsterSheet3=sheets['assets/sprites/monsters/registered/captain/idle-v1/sheet.animation.json'];
const registeredMonsterSheet4=sheets['assets/sprites/monsters/registered/captain/walk-v1/sheet.animation.json'];
const registeredMonsterSheet5=sheets['assets/sprites/monsters/registered/crystal-bat/idle-v1/sheet.animation.json'];
const registeredMonsterSheet6=sheets['assets/sprites/monsters/registered/crystal-lizard/idle-v1/sheet.animation.json'];
const registeredMonsterSheet7=sheets['assets/sprites/monsters/registered/ember-hedgehog/idle-v1/sheet.animation.json'];
const registeredMonsterSheet8=sheets['assets/sprites/monsters/registered/field-rabbit/idle-v1/sheet.animation.json'];
const registeredMonsterSheet9=sheets['assets/sprites/monsters/registered/giant/idle-v1/sheet.animation.json'];
const registeredMonsterSheet10=sheets['assets/sprites/monsters/registered/guard/idle-v1/sheet.animation.json'];
const registeredMonsterSheet11=sheets['assets/sprites/monsters/registered/guard/walk-v1/sheet.animation.json'];
const registeredMonsterSheet12=sheets['assets/sprites/monsters/registered/lantern-moth/idle-v1/sheet.animation.json'];
const registeredMonsterSheet13=sheets['assets/sprites/monsters/registered/mist-frog/idle-v1/sheet.animation.json'];
const registeredMonsterSheet14=sheets['assets/sprites/monsters/registered/moss-turtle/idle-v1/sheet.animation.json'];
const registeredMonsterSheet15=sheets['assets/sprites/monsters/registered/pursuer/idle-v1/sheet.animation.json'];
const registeredMonsterSheet16=sheets['assets/sprites/monsters/registered/pursuer/walk-v1/sheet.animation.json'];
const registeredMonsterSheet17=sheets['assets/sprites/monsters/registered/reed-crawler/idle-v1/sheet.animation.json'];
const registeredMonsterSheet18=sheets['assets/sprites/monsters/registered/ridge-boar/idle-v1/sheet.animation.json'];
const registeredMonsterSheet19=sheets['assets/sprites/monsters/registered/sand-scorpion/idle-v1/sheet.animation.json'];
const registeredMonsterSheet20=sheets['assets/sprites/monsters/registered/serk/idle-v1/sheet.animation.json'];
const registeredMonsterSheet21=sheets['assets/sprites/monsters/registered/serk/walk-v1/sheet.animation.json'];
const registeredMonsterSheet22=sheets['assets/sprites/monsters/registered/slime/idle-v1/sheet.animation.json'];
const registeredMonsterSheet23=sheets['assets/sprites/monsters/registered/stone-crab/idle-v1/sheet.animation.json'];
export const registeredMonsterSheets = [
  {id:'ash-fox',action:'idle',meta:registeredMonsterSheet0,urlIndex:0},
  {id:'ash-fox-combat',action:'idle',meta:registeredMonsterSheet1,urlIndex:1},
  {id:'beast',action:'idle',meta:registeredMonsterSheet2,urlIndex:2},
  {id:'captain',action:'idle',meta:registeredMonsterSheet3,urlIndex:3},
  {id:'captain',action:'walk',meta:registeredMonsterSheet4,urlIndex:4},
  {id:'crystal-bat',action:'idle',meta:registeredMonsterSheet5,urlIndex:5},
  {id:'crystal-lizard',action:'idle',meta:registeredMonsterSheet6,urlIndex:6},
  {id:'ember-hedgehog',action:'idle',meta:registeredMonsterSheet7,urlIndex:7},
  {id:'field-rabbit',action:'idle',meta:registeredMonsterSheet8,urlIndex:8},
  {id:'giant',action:'idle',meta:registeredMonsterSheet9,urlIndex:9},
  {id:'guard',action:'idle',meta:registeredMonsterSheet10,urlIndex:10},
  {id:'guard',action:'walk',meta:registeredMonsterSheet11,urlIndex:11},
  {id:'lantern-moth',action:'idle',meta:registeredMonsterSheet12,urlIndex:12},
  {id:'mist-frog',action:'idle',meta:registeredMonsterSheet13,urlIndex:13},
  {id:'moss-turtle',action:'idle',meta:registeredMonsterSheet14,urlIndex:14},
  {id:'pursuer',action:'idle',meta:registeredMonsterSheet15,urlIndex:15},
  {id:'pursuer',action:'walk',meta:registeredMonsterSheet16,urlIndex:16},
  {id:'reed-crawler',action:'idle',meta:registeredMonsterSheet17,urlIndex:17},
  {id:'ridge-boar',action:'idle',meta:registeredMonsterSheet18,urlIndex:18},
  {id:'sand-scorpion',action:'idle',meta:registeredMonsterSheet19,urlIndex:19},
  {id:'serk',action:'idle',meta:registeredMonsterSheet20,urlIndex:20},
  {id:'serk',action:'walk',meta:registeredMonsterSheet21,urlIndex:21},
  {id:'slime',action:'idle',meta:registeredMonsterSheet22,urlIndex:22},
  {id:'stone-crab',action:'idle',meta:registeredMonsterSheet23,urlIndex:23},
] as const;
export const registeredFieldUrls = [
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ash-fox/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ash-fox/idle-v2/sheet.png',import.meta.url).href,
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
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/pursuer/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/pursuer/walk-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/reed-crawler/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ridge-boar/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/sand-scorpion/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/serk/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/serk/walk-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/slime/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/stone-crab/idle-v1/sheet.png',import.meta.url).href,
] as const;

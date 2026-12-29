// prepare:sprite-assets로 생성. sprite-assets.lock.yaml과 actor-ledger.lock.yaml에서 관리한다.
import {sheets} from './ledger.generated';
const registeredMonsterSheet0=sheets['assets/sprites/monsters/registered/amber-mole/idle-main/sheet.animation.json'];
const registeredMonsterSheet1=sheets['assets/sprites/monsters/registered/apple-mimic/idle-main/sheet.animation.json'];
const registeredMonsterSheet2=sheets['assets/sprites/monsters/registered/ash-fox/idle-v1/sheet.animation.json'];
const registeredMonsterSheet3=sheets['assets/sprites/monsters/registered/beast-elder/idle-v1/sheet.animation.json'];
const registeredMonsterSheet4=sheets['assets/sprites/monsters/registered/beast/idle-v1/sheet.animation.json'];
const registeredMonsterSheet5=sheets['assets/sprites/monsters/registered/cactus-golem/idle-main/sheet.animation.json'];
const registeredMonsterSheet6=sheets['assets/sprites/monsters/registered/captain/idle-v1/sheet.animation.json'];
const registeredMonsterSheet7=sheets['assets/sprites/monsters/registered/captain/walk-v1/sheet.animation.json'];
const registeredMonsterSheet8=sheets['assets/sprites/monsters/registered/chestnut-knight/idle-main/sheet.animation.json'];
const registeredMonsterSheet9=sheets['assets/sprites/monsters/registered/cloud-ram/idle-main/sheet.animation.json'];
const registeredMonsterSheet10=sheets['assets/sprites/monsters/registered/coal-panda/idle-main/sheet.animation.json'];
const registeredMonsterSheet11=sheets['assets/sprites/monsters/registered/crescent-owl/idle-main/sheet.animation.json'];
const registeredMonsterSheet12=sheets['assets/sprites/monsters/registered/crystal-bat/idle-v1/sheet.animation.json'];
const registeredMonsterSheet13=sheets['assets/sprites/monsters/registered/crystal-lizard/idle-v1/sheet.animation.json'];
const registeredMonsterSheet14=sheets['assets/sprites/monsters/registered/ember-hedgehog/idle-v1/sheet.animation.json'];
const registeredMonsterSheet15=sheets['assets/sprites/monsters/registered/field-rabbit/idle-v1/sheet.animation.json'];
const registeredMonsterSheet16=sheets['assets/sprites/monsters/registered/giant/idle-v1/sheet.animation.json'];
const registeredMonsterSheet17=sheets['assets/sprites/monsters/registered/guard/idle-v1/sheet.animation.json'];
const registeredMonsterSheet18=sheets['assets/sprites/monsters/registered/guard/walk-v1/sheet.animation.json'];
const registeredMonsterSheet19=sheets['assets/sprites/monsters/registered/heavy-escort/idle-main/sheet.animation.json'];
const registeredMonsterSheet20=sheets['assets/sprites/monsters/registered/heavy-escort/walk-main/sheet.animation.json'];
const registeredMonsterSheet21=sheets['assets/sprites/monsters/registered/jade-beetle/idle-main/sheet.animation.json'];
const registeredMonsterSheet22=sheets['assets/sprites/monsters/registered/lantern-moth/idle-v1/sheet.animation.json'];
const registeredMonsterSheet23=sheets['assets/sprites/monsters/registered/lotus-duck/idle-main/sheet.animation.json'];
const registeredMonsterSheet24=sheets['assets/sprites/monsters/registered/mist-frog/idle-v1/sheet.animation.json'];
const registeredMonsterSheet25=sheets['assets/sprites/monsters/registered/moss-turtle/idle-v1/sheet.animation.json'];
const registeredMonsterSheet26=sheets['assets/sprites/monsters/registered/musketeer/idle-main/sheet.animation.json'];
const registeredMonsterSheet27=sheets['assets/sprites/monsters/registered/musketeer/walk-main/sheet.animation.json'];
const registeredMonsterSheet28=sheets['assets/sprites/monsters/registered/orchard-moss-turtle/idle-v1/sheet.animation.json'];
const registeredMonsterSheet29=sheets['assets/sprites/monsters/registered/pursuer/idle-v1/sheet.animation.json'];
const registeredMonsterSheet30=sheets['assets/sprites/monsters/registered/pursuer/walk-v1/sheet.animation.json'];
const registeredMonsterSheet31=sheets['assets/sprites/monsters/registered/reed-crawler/idle-v1/sheet.animation.json'];
const registeredMonsterSheet32=sheets['assets/sprites/monsters/registered/reed-weasel/idle-main/sheet.animation.json'];
const registeredMonsterSheet33=sheets['assets/sprites/monsters/registered/ridge-boar/idle-v1/sheet.animation.json'];
const registeredMonsterSheet34=sheets['assets/sprites/monsters/registered/salt-penguin/idle-main/sheet.animation.json'];
const registeredMonsterSheet35=sheets['assets/sprites/monsters/registered/sand-scorpion/idle-v1/sheet.animation.json'];
const registeredMonsterSheet36=sheets['assets/sprites/monsters/registered/serk/idle-v1/sheet.animation.json'];
const registeredMonsterSheet37=sheets['assets/sprites/monsters/registered/serk/walk-v1/sheet.animation.json'];
const registeredMonsterSheet38=sheets['assets/sprites/monsters/registered/slime/idle-v1/sheet.animation.json'];
const registeredMonsterSheet39=sheets['assets/sprites/monsters/registered/spore-snail/idle-main/sheet.animation.json'];
const registeredMonsterSheet40=sheets['assets/sprites/monsters/registered/stone-crab/idle-v1/sheet.animation.json'];
const registeredMonsterSheet41=sheets['assets/sprites/monsters/registered/stone-ear-vole/idle-main/sheet.animation.json'];
const registeredMonsterSheet42=sheets['assets/sprites/monsters/registered/straw-scarecrow/idle-main/sheet.animation.json'];
const registeredMonsterSheet43=sheets['assets/sprites/monsters/registered/turnip-sprout/idle-main/sheet.animation.json'];
export const registeredMonsterSheets = [
  {id:'amber-mole',action:'idle',folder:'idle-main',meta:registeredMonsterSheet0,urlIndex:0},
  {id:'apple-mimic',action:'idle',folder:'idle-main',meta:registeredMonsterSheet1,urlIndex:1},
  {id:'ash-fox',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet2,urlIndex:2},
  {id:'beast-elder',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet3,urlIndex:3},
  {id:'beast',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet4,urlIndex:4},
  {id:'cactus-golem',action:'idle',folder:'idle-main',meta:registeredMonsterSheet5,urlIndex:5},
  {id:'captain',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet6,urlIndex:6},
  {id:'captain',action:'walk',folder:'walk-v1',meta:registeredMonsterSheet7,urlIndex:7},
  {id:'chestnut-knight',action:'idle',folder:'idle-main',meta:registeredMonsterSheet8,urlIndex:8},
  {id:'cloud-ram',action:'idle',folder:'idle-main',meta:registeredMonsterSheet9,urlIndex:9},
  {id:'coal-panda',action:'idle',folder:'idle-main',meta:registeredMonsterSheet10,urlIndex:10},
  {id:'crescent-owl',action:'idle',folder:'idle-main',meta:registeredMonsterSheet11,urlIndex:11},
  {id:'crystal-bat',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet12,urlIndex:12},
  {id:'crystal-lizard',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet13,urlIndex:13},
  {id:'ember-hedgehog',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet14,urlIndex:14},
  {id:'field-rabbit',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet15,urlIndex:15},
  {id:'giant',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet16,urlIndex:16},
  {id:'guard',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet17,urlIndex:17},
  {id:'guard',action:'walk',folder:'walk-v1',meta:registeredMonsterSheet18,urlIndex:18},
  {id:'heavy-escort',action:'idle',folder:'idle-main',meta:registeredMonsterSheet19,urlIndex:19},
  {id:'heavy-escort',action:'walk',folder:'walk-main',meta:registeredMonsterSheet20,urlIndex:20},
  {id:'jade-beetle',action:'idle',folder:'idle-main',meta:registeredMonsterSheet21,urlIndex:21},
  {id:'lantern-moth',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet22,urlIndex:22},
  {id:'lotus-duck',action:'idle',folder:'idle-main',meta:registeredMonsterSheet23,urlIndex:23},
  {id:'mist-frog',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet24,urlIndex:24},
  {id:'moss-turtle',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet25,urlIndex:25},
  {id:'musketeer',action:'idle',folder:'idle-main',meta:registeredMonsterSheet26,urlIndex:26},
  {id:'musketeer',action:'walk',folder:'walk-main',meta:registeredMonsterSheet27,urlIndex:27},
  {id:'orchard-moss-turtle',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet28,urlIndex:28},
  {id:'pursuer',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet29,urlIndex:29},
  {id:'pursuer',action:'walk',folder:'walk-v1',meta:registeredMonsterSheet30,urlIndex:30},
  {id:'reed-crawler',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet31,urlIndex:31},
  {id:'reed-weasel',action:'idle',folder:'idle-main',meta:registeredMonsterSheet32,urlIndex:32},
  {id:'ridge-boar',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet33,urlIndex:33},
  {id:'salt-penguin',action:'idle',folder:'idle-main',meta:registeredMonsterSheet34,urlIndex:34},
  {id:'sand-scorpion',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet35,urlIndex:35},
  {id:'serk',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet36,urlIndex:36},
  {id:'serk',action:'walk',folder:'walk-v1',meta:registeredMonsterSheet37,urlIndex:37},
  {id:'slime',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet38,urlIndex:38},
  {id:'spore-snail',action:'idle',folder:'idle-main',meta:registeredMonsterSheet39,urlIndex:39},
  {id:'stone-crab',action:'idle',folder:'idle-v1',meta:registeredMonsterSheet40,urlIndex:40},
  {id:'stone-ear-vole',action:'idle',folder:'idle-main',meta:registeredMonsterSheet41,urlIndex:41},
  {id:'straw-scarecrow',action:'idle',folder:'idle-main',meta:registeredMonsterSheet42,urlIndex:42},
  {id:'turnip-sprout',action:'idle',folder:'idle-main',meta:registeredMonsterSheet43,urlIndex:43},
] as const;
export const registeredFieldUrls = [
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/amber-mole/idle-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/apple-mimic/idle-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ash-fox/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/beast-elder/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/beast/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/cactus-golem/idle-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/captain/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/captain/walk-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/chestnut-knight/idle-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/cloud-ram/idle-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/coal-panda/idle-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crescent-owl/idle-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-bat/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-lizard/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ember-hedgehog/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/field-rabbit/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/giant/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/guard/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/guard/walk-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/heavy-escort/idle-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/heavy-escort/walk-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/jade-beetle/idle-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/lantern-moth/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/lotus-duck/idle-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/mist-frog/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/moss-turtle/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/musketeer/idle-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/musketeer/walk-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/orchard-moss-turtle/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/pursuer/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/pursuer/walk-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/reed-crawler/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/reed-weasel/idle-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ridge-boar/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/salt-penguin/idle-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/sand-scorpion/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/serk/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/serk/walk-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/slime/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/spore-snail/idle-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/stone-crab/idle-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/stone-ear-vole/idle-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/straw-scarecrow/idle-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/turnip-sprout/idle-main/sheet.png',import.meta.url).href,
] as const;

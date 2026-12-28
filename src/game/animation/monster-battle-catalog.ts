// prepare:sprite-assets로 생성. sprite-assets.lock.yaml과 actor-ledger.lock.yaml에서 관리한다.
import {sheets} from './ledger.generated';
const registeredMonsterSheet0=sheets['assets/sprites/monsters/registered/amber-mole/attack-main/sheet.animation.json'];
const registeredMonsterSheet1=sheets['assets/sprites/monsters/registered/amber-mole/hurt-main/sheet.animation.json'];
const registeredMonsterSheet2=sheets['assets/sprites/monsters/registered/amber-mole/ready-main/sheet.animation.json'];
const registeredMonsterSheet3=sheets['assets/sprites/monsters/registered/apple-mimic/attack-main/sheet.animation.json'];
const registeredMonsterSheet4=sheets['assets/sprites/monsters/registered/apple-mimic/hurt-main/sheet.animation.json'];
const registeredMonsterSheet5=sheets['assets/sprites/monsters/registered/apple-mimic/ready-main/sheet.animation.json'];
const registeredMonsterSheet6=sheets['assets/sprites/monsters/registered/ash-fox/attack-v1/sheet.animation.json'];
const registeredMonsterSheet7=sheets['assets/sprites/monsters/registered/ash-fox/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet8=sheets['assets/sprites/monsters/registered/ash-fox/ready-v1/sheet.animation.json'];
const registeredMonsterSheet9=sheets['assets/sprites/monsters/registered/beast-elder/attack-v1/sheet.animation.json'];
const registeredMonsterSheet10=sheets['assets/sprites/monsters/registered/beast-elder/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet11=sheets['assets/sprites/monsters/registered/beast-elder/ready-v1/sheet.animation.json'];
const registeredMonsterSheet12=sheets['assets/sprites/monsters/registered/beast/attack-v1/sheet.animation.json'];
const registeredMonsterSheet13=sheets['assets/sprites/monsters/registered/beast/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet14=sheets['assets/sprites/monsters/registered/beast/ready-v1/sheet.animation.json'];
const registeredMonsterSheet15=sheets['assets/sprites/monsters/registered/cactus-golem/attack-main/sheet.animation.json'];
const registeredMonsterSheet16=sheets['assets/sprites/monsters/registered/cactus-golem/hurt-main/sheet.animation.json'];
const registeredMonsterSheet17=sheets['assets/sprites/monsters/registered/cactus-golem/ready-main/sheet.animation.json'];
const registeredMonsterSheet18=sheets['assets/sprites/monsters/registered/captain/attack-v1/sheet.animation.json'];
const registeredMonsterSheet19=sheets['assets/sprites/monsters/registered/captain/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet20=sheets['assets/sprites/monsters/registered/captain/ready-v1/sheet.animation.json'];
const registeredMonsterSheet21=sheets['assets/sprites/monsters/registered/chestnut-knight/attack-main/sheet.animation.json'];
const registeredMonsterSheet22=sheets['assets/sprites/monsters/registered/chestnut-knight/hurt-main/sheet.animation.json'];
const registeredMonsterSheet23=sheets['assets/sprites/monsters/registered/chestnut-knight/ready-main/sheet.animation.json'];
const registeredMonsterSheet24=sheets['assets/sprites/monsters/registered/cloud-ram/attack-main/sheet.animation.json'];
const registeredMonsterSheet25=sheets['assets/sprites/monsters/registered/cloud-ram/hurt-main/sheet.animation.json'];
const registeredMonsterSheet26=sheets['assets/sprites/monsters/registered/cloud-ram/ready-main/sheet.animation.json'];
const registeredMonsterSheet27=sheets['assets/sprites/monsters/registered/coal-panda/attack-main/sheet.animation.json'];
const registeredMonsterSheet28=sheets['assets/sprites/monsters/registered/coal-panda/hurt-main/sheet.animation.json'];
const registeredMonsterSheet29=sheets['assets/sprites/monsters/registered/coal-panda/ready-main/sheet.animation.json'];
const registeredMonsterSheet30=sheets['assets/sprites/monsters/registered/crescent-owl/attack-main/sheet.animation.json'];
const registeredMonsterSheet31=sheets['assets/sprites/monsters/registered/crescent-owl/hurt-main/sheet.animation.json'];
const registeredMonsterSheet32=sheets['assets/sprites/monsters/registered/crescent-owl/ready-main/sheet.animation.json'];
const registeredMonsterSheet33=sheets['assets/sprites/monsters/registered/crystal-bat/attack-v1/sheet.animation.json'];
const registeredMonsterSheet34=sheets['assets/sprites/monsters/registered/crystal-bat/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet35=sheets['assets/sprites/monsters/registered/crystal-bat/ready-v1/sheet.animation.json'];
const registeredMonsterSheet36=sheets['assets/sprites/monsters/registered/crystal-lizard/attack-v1/sheet.animation.json'];
const registeredMonsterSheet37=sheets['assets/sprites/monsters/registered/crystal-lizard/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet38=sheets['assets/sprites/monsters/registered/crystal-lizard/ready-v1/sheet.animation.json'];
const registeredMonsterSheet39=sheets['assets/sprites/monsters/registered/ember-hedgehog/attack-v1/sheet.animation.json'];
const registeredMonsterSheet40=sheets['assets/sprites/monsters/registered/ember-hedgehog/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet41=sheets['assets/sprites/monsters/registered/ember-hedgehog/ready-v1/sheet.animation.json'];
const registeredMonsterSheet42=sheets['assets/sprites/monsters/registered/field-rabbit/attack-v1/sheet.animation.json'];
const registeredMonsterSheet43=sheets['assets/sprites/monsters/registered/field-rabbit/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet44=sheets['assets/sprites/monsters/registered/field-rabbit/ready-v1/sheet.animation.json'];
const registeredMonsterSheet45=sheets['assets/sprites/monsters/registered/giant/attack-v1/sheet.animation.json'];
const registeredMonsterSheet46=sheets['assets/sprites/monsters/registered/giant/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet47=sheets['assets/sprites/monsters/registered/giant/ready-v1/sheet.animation.json'];
const registeredMonsterSheet48=sheets['assets/sprites/monsters/registered/guard/attack-v1/sheet.animation.json'];
const registeredMonsterSheet49=sheets['assets/sprites/monsters/registered/guard/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet50=sheets['assets/sprites/monsters/registered/guard/ready-v1/sheet.animation.json'];
const registeredMonsterSheet51=sheets['assets/sprites/monsters/registered/jade-beetle/attack-main/sheet.animation.json'];
const registeredMonsterSheet52=sheets['assets/sprites/monsters/registered/jade-beetle/hurt-main/sheet.animation.json'];
const registeredMonsterSheet53=sheets['assets/sprites/monsters/registered/jade-beetle/ready-main/sheet.animation.json'];
const registeredMonsterSheet54=sheets['assets/sprites/monsters/registered/lantern-moth/attack-v1/sheet.animation.json'];
const registeredMonsterSheet55=sheets['assets/sprites/monsters/registered/lantern-moth/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet56=sheets['assets/sprites/monsters/registered/lantern-moth/ready-v1/sheet.animation.json'];
const registeredMonsterSheet57=sheets['assets/sprites/monsters/registered/lotus-duck/attack-main/sheet.animation.json'];
const registeredMonsterSheet58=sheets['assets/sprites/monsters/registered/lotus-duck/hurt-main/sheet.animation.json'];
const registeredMonsterSheet59=sheets['assets/sprites/monsters/registered/lotus-duck/ready-main/sheet.animation.json'];
const registeredMonsterSheet60=sheets['assets/sprites/monsters/registered/mist-frog/attack-v1/sheet.animation.json'];
const registeredMonsterSheet61=sheets['assets/sprites/monsters/registered/mist-frog/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet62=sheets['assets/sprites/monsters/registered/mist-frog/ready-v1/sheet.animation.json'];
const registeredMonsterSheet63=sheets['assets/sprites/monsters/registered/moss-turtle/attack-v1/sheet.animation.json'];
const registeredMonsterSheet64=sheets['assets/sprites/monsters/registered/moss-turtle/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet65=sheets['assets/sprites/monsters/registered/moss-turtle/ready-v1/sheet.animation.json'];
const registeredMonsterSheet66=sheets['assets/sprites/monsters/registered/orchard-moss-turtle/attack-v1/sheet.animation.json'];
const registeredMonsterSheet67=sheets['assets/sprites/monsters/registered/orchard-moss-turtle/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet68=sheets['assets/sprites/monsters/registered/orchard-moss-turtle/ready-v1/sheet.animation.json'];
const registeredMonsterSheet69=sheets['assets/sprites/monsters/registered/pursuer/attack-v1/sheet.animation.json'];
const registeredMonsterSheet70=sheets['assets/sprites/monsters/registered/pursuer/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet71=sheets['assets/sprites/monsters/registered/pursuer/ready-v1/sheet.animation.json'];
const registeredMonsterSheet72=sheets['assets/sprites/monsters/registered/reed-crawler/attack-v1/sheet.animation.json'];
const registeredMonsterSheet73=sheets['assets/sprites/monsters/registered/reed-crawler/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet74=sheets['assets/sprites/monsters/registered/reed-crawler/ready-v1/sheet.animation.json'];
const registeredMonsterSheet75=sheets['assets/sprites/monsters/registered/reed-weasel/ready-main/sheet.animation.json'];
const registeredMonsterSheet76=sheets['assets/sprites/monsters/registered/ridge-boar/attack-v1/sheet.animation.json'];
const registeredMonsterSheet77=sheets['assets/sprites/monsters/registered/ridge-boar/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet78=sheets['assets/sprites/monsters/registered/ridge-boar/ready-v1/sheet.animation.json'];
const registeredMonsterSheet79=sheets['assets/sprites/monsters/registered/sabel-enemy/attack-main/sheet.animation.json'];
const registeredMonsterSheet80=sheets['assets/sprites/monsters/registered/sabel-enemy/hurt-main/sheet.animation.json'];
const registeredMonsterSheet81=sheets['assets/sprites/monsters/registered/sabel-enemy/ready-main/sheet.animation.json'];
const registeredMonsterSheet82=sheets['assets/sprites/monsters/registered/salt-penguin/attack-main/sheet.animation.json'];
const registeredMonsterSheet83=sheets['assets/sprites/monsters/registered/salt-penguin/hurt-main/sheet.animation.json'];
const registeredMonsterSheet84=sheets['assets/sprites/monsters/registered/salt-penguin/ready-main/sheet.animation.json'];
const registeredMonsterSheet85=sheets['assets/sprites/monsters/registered/sand-scorpion/attack-v1/sheet.animation.json'];
const registeredMonsterSheet86=sheets['assets/sprites/monsters/registered/sand-scorpion/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet87=sheets['assets/sprites/monsters/registered/sand-scorpion/ready-v1/sheet.animation.json'];
const registeredMonsterSheet88=sheets['assets/sprites/monsters/registered/serk/attack-main/sheet.animation.json'];
const registeredMonsterSheet89=sheets['assets/sprites/monsters/registered/serk/hurt-main/sheet.animation.json'];
const registeredMonsterSheet90=sheets['assets/sprites/monsters/registered/serk/ready-main/sheet.animation.json'];
const registeredMonsterSheet91=sheets['assets/sprites/monsters/registered/slime/attack-v1/sheet.animation.json'];
const registeredMonsterSheet92=sheets['assets/sprites/monsters/registered/slime/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet93=sheets['assets/sprites/monsters/registered/slime/ready-v1/sheet.animation.json'];
const registeredMonsterSheet94=sheets['assets/sprites/monsters/registered/spore-snail/attack-main/sheet.animation.json'];
const registeredMonsterSheet95=sheets['assets/sprites/monsters/registered/spore-snail/hide-main/sheet.animation.json'];
const registeredMonsterSheet96=sheets['assets/sprites/monsters/registered/spore-snail/hurt-main/sheet.animation.json'];
const registeredMonsterSheet97=sheets['assets/sprites/monsters/registered/spore-snail/release-main/sheet.animation.json'];
const registeredMonsterSheet98=sheets['assets/sprites/monsters/registered/stone-crab/attack-v1/sheet.animation.json'];
const registeredMonsterSheet99=sheets['assets/sprites/monsters/registered/stone-crab/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet100=sheets['assets/sprites/monsters/registered/stone-crab/ready-v1/sheet.animation.json'];
const registeredMonsterSheet101=sheets['assets/sprites/monsters/registered/stone-ear-vole/ready-main/sheet.animation.json'];
const registeredMonsterSheet102=sheets['assets/sprites/monsters/registered/straw-scarecrow/attack-main/sheet.animation.json'];
const registeredMonsterSheet103=sheets['assets/sprites/monsters/registered/straw-scarecrow/hurt-main/sheet.animation.json'];
const registeredMonsterSheet104=sheets['assets/sprites/monsters/registered/straw-scarecrow/ready-main/sheet.animation.json'];
const registeredMonsterSheet105=sheets['assets/sprites/monsters/registered/turnip-sprout/attack-main/sheet.animation.json'];
const registeredMonsterSheet106=sheets['assets/sprites/monsters/registered/turnip-sprout/hurt-main/sheet.animation.json'];
const registeredMonsterSheet107=sheets['assets/sprites/monsters/registered/turnip-sprout/ready-main/sheet.animation.json'];
export const registeredMonsterSheets = [
  {id:'amber-mole',action:'attack',folder:'attack-main',meta:registeredMonsterSheet0,urlIndex:0},
  {id:'amber-mole',action:'hurt',folder:'hurt-main',meta:registeredMonsterSheet1,urlIndex:1},
  {id:'amber-mole',action:'ready',folder:'ready-main',meta:registeredMonsterSheet2,urlIndex:2},
  {id:'apple-mimic',action:'attack',folder:'attack-main',meta:registeredMonsterSheet3,urlIndex:3},
  {id:'apple-mimic',action:'hurt',folder:'hurt-main',meta:registeredMonsterSheet4,urlIndex:4},
  {id:'apple-mimic',action:'ready',folder:'ready-main',meta:registeredMonsterSheet5,urlIndex:5},
  {id:'ash-fox',action:'attack',folder:'attack-v1',meta:registeredMonsterSheet6,urlIndex:6},
  {id:'ash-fox',action:'hurt',folder:'hurt-v1',meta:registeredMonsterSheet7,urlIndex:7},
  {id:'ash-fox',action:'ready',folder:'ready-v1',meta:registeredMonsterSheet8,urlIndex:8},
  {id:'beast-elder',action:'attack',folder:'attack-v1',meta:registeredMonsterSheet9,urlIndex:9},
  {id:'beast-elder',action:'hurt',folder:'hurt-v1',meta:registeredMonsterSheet10,urlIndex:10},
  {id:'beast-elder',action:'ready',folder:'ready-v1',meta:registeredMonsterSheet11,urlIndex:11},
  {id:'beast',action:'attack',folder:'attack-v1',meta:registeredMonsterSheet12,urlIndex:12},
  {id:'beast',action:'hurt',folder:'hurt-v1',meta:registeredMonsterSheet13,urlIndex:13},
  {id:'beast',action:'ready',folder:'ready-v1',meta:registeredMonsterSheet14,urlIndex:14},
  {id:'cactus-golem',action:'attack',folder:'attack-main',meta:registeredMonsterSheet15,urlIndex:15},
  {id:'cactus-golem',action:'hurt',folder:'hurt-main',meta:registeredMonsterSheet16,urlIndex:16},
  {id:'cactus-golem',action:'ready',folder:'ready-main',meta:registeredMonsterSheet17,urlIndex:17},
  {id:'captain',action:'attack',folder:'attack-v1',meta:registeredMonsterSheet18,urlIndex:18},
  {id:'captain',action:'hurt',folder:'hurt-v1',meta:registeredMonsterSheet19,urlIndex:19},
  {id:'captain',action:'ready',folder:'ready-v1',meta:registeredMonsterSheet20,urlIndex:20},
  {id:'chestnut-knight',action:'attack',folder:'attack-main',meta:registeredMonsterSheet21,urlIndex:21},
  {id:'chestnut-knight',action:'hurt',folder:'hurt-main',meta:registeredMonsterSheet22,urlIndex:22},
  {id:'chestnut-knight',action:'ready',folder:'ready-main',meta:registeredMonsterSheet23,urlIndex:23},
  {id:'cloud-ram',action:'attack',folder:'attack-main',meta:registeredMonsterSheet24,urlIndex:24},
  {id:'cloud-ram',action:'hurt',folder:'hurt-main',meta:registeredMonsterSheet25,urlIndex:25},
  {id:'cloud-ram',action:'ready',folder:'ready-main',meta:registeredMonsterSheet26,urlIndex:26},
  {id:'coal-panda',action:'attack',folder:'attack-main',meta:registeredMonsterSheet27,urlIndex:27},
  {id:'coal-panda',action:'hurt',folder:'hurt-main',meta:registeredMonsterSheet28,urlIndex:28},
  {id:'coal-panda',action:'ready',folder:'ready-main',meta:registeredMonsterSheet29,urlIndex:29},
  {id:'crescent-owl',action:'attack',folder:'attack-main',meta:registeredMonsterSheet30,urlIndex:30},
  {id:'crescent-owl',action:'hurt',folder:'hurt-main',meta:registeredMonsterSheet31,urlIndex:31},
  {id:'crescent-owl',action:'ready',folder:'ready-main',meta:registeredMonsterSheet32,urlIndex:32},
  {id:'crystal-bat',action:'attack',folder:'attack-v1',meta:registeredMonsterSheet33,urlIndex:33},
  {id:'crystal-bat',action:'hurt',folder:'hurt-v1',meta:registeredMonsterSheet34,urlIndex:34},
  {id:'crystal-bat',action:'ready',folder:'ready-v1',meta:registeredMonsterSheet35,urlIndex:35},
  {id:'crystal-lizard',action:'attack',folder:'attack-v1',meta:registeredMonsterSheet36,urlIndex:36},
  {id:'crystal-lizard',action:'hurt',folder:'hurt-v1',meta:registeredMonsterSheet37,urlIndex:37},
  {id:'crystal-lizard',action:'ready',folder:'ready-v1',meta:registeredMonsterSheet38,urlIndex:38},
  {id:'ember-hedgehog',action:'attack',folder:'attack-v1',meta:registeredMonsterSheet39,urlIndex:39},
  {id:'ember-hedgehog',action:'hurt',folder:'hurt-v1',meta:registeredMonsterSheet40,urlIndex:40},
  {id:'ember-hedgehog',action:'ready',folder:'ready-v1',meta:registeredMonsterSheet41,urlIndex:41},
  {id:'field-rabbit',action:'attack',folder:'attack-v1',meta:registeredMonsterSheet42,urlIndex:42},
  {id:'field-rabbit',action:'hurt',folder:'hurt-v1',meta:registeredMonsterSheet43,urlIndex:43},
  {id:'field-rabbit',action:'ready',folder:'ready-v1',meta:registeredMonsterSheet44,urlIndex:44},
  {id:'giant',action:'attack',folder:'attack-v1',meta:registeredMonsterSheet45,urlIndex:45},
  {id:'giant',action:'hurt',folder:'hurt-v1',meta:registeredMonsterSheet46,urlIndex:46},
  {id:'giant',action:'ready',folder:'ready-v1',meta:registeredMonsterSheet47,urlIndex:47},
  {id:'guard',action:'attack',folder:'attack-v1',meta:registeredMonsterSheet48,urlIndex:48},
  {id:'guard',action:'hurt',folder:'hurt-v1',meta:registeredMonsterSheet49,urlIndex:49},
  {id:'guard',action:'ready',folder:'ready-v1',meta:registeredMonsterSheet50,urlIndex:50},
  {id:'jade-beetle',action:'attack',folder:'attack-main',meta:registeredMonsterSheet51,urlIndex:51},
  {id:'jade-beetle',action:'hurt',folder:'hurt-main',meta:registeredMonsterSheet52,urlIndex:52},
  {id:'jade-beetle',action:'ready',folder:'ready-main',meta:registeredMonsterSheet53,urlIndex:53},
  {id:'lantern-moth',action:'attack',folder:'attack-v1',meta:registeredMonsterSheet54,urlIndex:54},
  {id:'lantern-moth',action:'hurt',folder:'hurt-v1',meta:registeredMonsterSheet55,urlIndex:55},
  {id:'lantern-moth',action:'ready',folder:'ready-v1',meta:registeredMonsterSheet56,urlIndex:56},
  {id:'lotus-duck',action:'attack',folder:'attack-main',meta:registeredMonsterSheet57,urlIndex:57},
  {id:'lotus-duck',action:'hurt',folder:'hurt-main',meta:registeredMonsterSheet58,urlIndex:58},
  {id:'lotus-duck',action:'ready',folder:'ready-main',meta:registeredMonsterSheet59,urlIndex:59},
  {id:'mist-frog',action:'attack',folder:'attack-v1',meta:registeredMonsterSheet60,urlIndex:60},
  {id:'mist-frog',action:'hurt',folder:'hurt-v1',meta:registeredMonsterSheet61,urlIndex:61},
  {id:'mist-frog',action:'ready',folder:'ready-v1',meta:registeredMonsterSheet62,urlIndex:62},
  {id:'moss-turtle',action:'attack',folder:'attack-v1',meta:registeredMonsterSheet63,urlIndex:63},
  {id:'moss-turtle',action:'hurt',folder:'hurt-v1',meta:registeredMonsterSheet64,urlIndex:64},
  {id:'moss-turtle',action:'ready',folder:'ready-v1',meta:registeredMonsterSheet65,urlIndex:65},
  {id:'orchard-moss-turtle',action:'attack',folder:'attack-v1',meta:registeredMonsterSheet66,urlIndex:66},
  {id:'orchard-moss-turtle',action:'hurt',folder:'hurt-v1',meta:registeredMonsterSheet67,urlIndex:67},
  {id:'orchard-moss-turtle',action:'ready',folder:'ready-v1',meta:registeredMonsterSheet68,urlIndex:68},
  {id:'pursuer',action:'attack',folder:'attack-v1',meta:registeredMonsterSheet69,urlIndex:69},
  {id:'pursuer',action:'hurt',folder:'hurt-v1',meta:registeredMonsterSheet70,urlIndex:70},
  {id:'pursuer',action:'ready',folder:'ready-v1',meta:registeredMonsterSheet71,urlIndex:71},
  {id:'reed-crawler',action:'attack',folder:'attack-v1',meta:registeredMonsterSheet72,urlIndex:72},
  {id:'reed-crawler',action:'hurt',folder:'hurt-v1',meta:registeredMonsterSheet73,urlIndex:73},
  {id:'reed-crawler',action:'ready',folder:'ready-v1',meta:registeredMonsterSheet74,urlIndex:74},
  {id:'reed-weasel',action:'ready',folder:'ready-main',meta:registeredMonsterSheet75,urlIndex:75},
  {id:'ridge-boar',action:'attack',folder:'attack-v1',meta:registeredMonsterSheet76,urlIndex:76},
  {id:'ridge-boar',action:'hurt',folder:'hurt-v1',meta:registeredMonsterSheet77,urlIndex:77},
  {id:'ridge-boar',action:'ready',folder:'ready-v1',meta:registeredMonsterSheet78,urlIndex:78},
  {id:'sabel-enemy',action:'attack',folder:'attack-main',meta:registeredMonsterSheet79,urlIndex:79},
  {id:'sabel-enemy',action:'hurt',folder:'hurt-main',meta:registeredMonsterSheet80,urlIndex:80},
  {id:'sabel-enemy',action:'ready',folder:'ready-main',meta:registeredMonsterSheet81,urlIndex:81},
  {id:'salt-penguin',action:'attack',folder:'attack-main',meta:registeredMonsterSheet82,urlIndex:82},
  {id:'salt-penguin',action:'hurt',folder:'hurt-main',meta:registeredMonsterSheet83,urlIndex:83},
  {id:'salt-penguin',action:'ready',folder:'ready-main',meta:registeredMonsterSheet84,urlIndex:84},
  {id:'sand-scorpion',action:'attack',folder:'attack-v1',meta:registeredMonsterSheet85,urlIndex:85},
  {id:'sand-scorpion',action:'hurt',folder:'hurt-v1',meta:registeredMonsterSheet86,urlIndex:86},
  {id:'sand-scorpion',action:'ready',folder:'ready-v1',meta:registeredMonsterSheet87,urlIndex:87},
  {id:'serk',action:'attack',folder:'attack-main',meta:registeredMonsterSheet88,urlIndex:88},
  {id:'serk',action:'hurt',folder:'hurt-main',meta:registeredMonsterSheet89,urlIndex:89},
  {id:'serk',action:'ready',folder:'ready-main',meta:registeredMonsterSheet90,urlIndex:90},
  {id:'slime',action:'attack',folder:'attack-v1',meta:registeredMonsterSheet91,urlIndex:91},
  {id:'slime',action:'hurt',folder:'hurt-v1',meta:registeredMonsterSheet92,urlIndex:92},
  {id:'slime',action:'ready',folder:'ready-v1',meta:registeredMonsterSheet93,urlIndex:93},
  {id:'spore-snail',action:'attack',folder:'attack-main',meta:registeredMonsterSheet94,urlIndex:94},
  {id:'spore-snail',action:'hide',folder:'hide-main',meta:registeredMonsterSheet95,urlIndex:95},
  {id:'spore-snail',action:'hurt',folder:'hurt-main',meta:registeredMonsterSheet96,urlIndex:96},
  {id:'spore-snail',action:'release',folder:'release-main',meta:registeredMonsterSheet97,urlIndex:97},
  {id:'stone-crab',action:'attack',folder:'attack-v1',meta:registeredMonsterSheet98,urlIndex:98},
  {id:'stone-crab',action:'hurt',folder:'hurt-v1',meta:registeredMonsterSheet99,urlIndex:99},
  {id:'stone-crab',action:'ready',folder:'ready-v1',meta:registeredMonsterSheet100,urlIndex:100},
  {id:'stone-ear-vole',action:'ready',folder:'ready-main',meta:registeredMonsterSheet101,urlIndex:101},
  {id:'straw-scarecrow',action:'attack',folder:'attack-main',meta:registeredMonsterSheet102,urlIndex:102},
  {id:'straw-scarecrow',action:'hurt',folder:'hurt-main',meta:registeredMonsterSheet103,urlIndex:103},
  {id:'straw-scarecrow',action:'ready',folder:'ready-main',meta:registeredMonsterSheet104,urlIndex:104},
  {id:'turnip-sprout',action:'attack',folder:'attack-main',meta:registeredMonsterSheet105,urlIndex:105},
  {id:'turnip-sprout',action:'hurt',folder:'hurt-main',meta:registeredMonsterSheet106,urlIndex:106},
  {id:'turnip-sprout',action:'ready',folder:'ready-main',meta:registeredMonsterSheet107,urlIndex:107},
] as const;
export const registeredBattleUrls = [
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/amber-mole/attack-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/amber-mole/hurt-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/amber-mole/ready-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/apple-mimic/attack-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/apple-mimic/hurt-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/apple-mimic/ready-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ash-fox/attack-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ash-fox/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ash-fox/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/beast-elder/attack-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/beast-elder/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/beast-elder/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/beast/attack-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/beast/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/beast/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/cactus-golem/attack-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/cactus-golem/hurt-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/cactus-golem/ready-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/captain/attack-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/captain/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/captain/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/chestnut-knight/attack-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/chestnut-knight/hurt-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/chestnut-knight/ready-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/cloud-ram/attack-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/cloud-ram/hurt-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/cloud-ram/ready-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/coal-panda/attack-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/coal-panda/hurt-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/coal-panda/ready-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crescent-owl/attack-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crescent-owl/hurt-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crescent-owl/ready-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-bat/attack-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-bat/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-bat/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-lizard/attack-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-lizard/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-lizard/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ember-hedgehog/attack-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ember-hedgehog/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ember-hedgehog/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/field-rabbit/attack-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/field-rabbit/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/field-rabbit/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/giant/attack-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/giant/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/giant/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/guard/attack-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/guard/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/guard/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/jade-beetle/attack-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/jade-beetle/hurt-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/jade-beetle/ready-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/lantern-moth/attack-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/lantern-moth/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/lantern-moth/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/lotus-duck/attack-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/lotus-duck/hurt-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/lotus-duck/ready-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/mist-frog/attack-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/mist-frog/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/mist-frog/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/moss-turtle/attack-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/moss-turtle/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/moss-turtle/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/orchard-moss-turtle/attack-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/orchard-moss-turtle/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/orchard-moss-turtle/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/pursuer/attack-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/pursuer/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/pursuer/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/reed-crawler/attack-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/reed-crawler/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/reed-crawler/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/reed-weasel/ready-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ridge-boar/attack-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ridge-boar/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ridge-boar/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/sabel-enemy/attack-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/sabel-enemy/hurt-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/sabel-enemy/ready-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/salt-penguin/attack-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/salt-penguin/hurt-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/salt-penguin/ready-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/sand-scorpion/attack-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/sand-scorpion/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/sand-scorpion/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/serk/attack-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/serk/hurt-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/serk/ready-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/slime/attack-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/slime/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/slime/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/spore-snail/attack-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/spore-snail/hide-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/spore-snail/hurt-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/spore-snail/release-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/stone-crab/attack-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/stone-crab/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/stone-crab/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/stone-ear-vole/ready-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/straw-scarecrow/attack-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/straw-scarecrow/hurt-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/straw-scarecrow/ready-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/turnip-sprout/attack-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/turnip-sprout/hurt-main/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/turnip-sprout/ready-main/sheet.png',import.meta.url).href,
] as const;

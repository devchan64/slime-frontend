// prepare:sprite-assets로 생성. sprite-assets.lock.yaml과 actor-ledger.lock.yaml에서 관리한다.
import {sheets} from './ledger.generated';
const registeredMonsterSheet0=sheets['assets/sprites/monsters/registered/ash-fox/attack-v3/sheet.animation.json'];
const registeredMonsterSheet1=sheets['assets/sprites/monsters/registered/ash-fox/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet2=sheets['assets/sprites/monsters/registered/ash-fox/ready-v1/sheet.animation.json'];
const registeredMonsterSheet3=sheets['assets/sprites/monsters/registered/beast/attack-v2/sheet.animation.json'];
const registeredMonsterSheet4=sheets['assets/sprites/monsters/registered/beast/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet5=sheets['assets/sprites/monsters/registered/beast/ready-v1/sheet.animation.json'];
const registeredMonsterSheet6=sheets['assets/sprites/monsters/registered/captain/ready-v1/sheet.animation.json'];
const registeredMonsterSheet7=sheets['assets/sprites/monsters/registered/crystal-bat/attack-v2/sheet.animation.json'];
const registeredMonsterSheet8=sheets['assets/sprites/monsters/registered/crystal-bat/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet9=sheets['assets/sprites/monsters/registered/crystal-bat/ready-v1/sheet.animation.json'];
const registeredMonsterSheet10=sheets['assets/sprites/monsters/registered/crystal-lizard/attack-v3/sheet.animation.json'];
const registeredMonsterSheet11=sheets['assets/sprites/monsters/registered/crystal-lizard/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet12=sheets['assets/sprites/monsters/registered/crystal-lizard/ready-v1/sheet.animation.json'];
const registeredMonsterSheet13=sheets['assets/sprites/monsters/registered/ember-hedgehog/attack-v2/sheet.animation.json'];
const registeredMonsterSheet14=sheets['assets/sprites/monsters/registered/ember-hedgehog/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet15=sheets['assets/sprites/monsters/registered/ember-hedgehog/ready-v1/sheet.animation.json'];
const registeredMonsterSheet16=sheets['assets/sprites/monsters/registered/field-rabbit/attack-v2/sheet.animation.json'];
const registeredMonsterSheet17=sheets['assets/sprites/monsters/registered/field-rabbit/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet18=sheets['assets/sprites/monsters/registered/field-rabbit/ready-v1/sheet.animation.json'];
const registeredMonsterSheet19=sheets['assets/sprites/monsters/registered/giant/attack-v3/sheet.animation.json'];
const registeredMonsterSheet20=sheets['assets/sprites/monsters/registered/giant/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet21=sheets['assets/sprites/monsters/registered/giant/ready-v1/sheet.animation.json'];
const registeredMonsterSheet22=sheets['assets/sprites/monsters/registered/guard/attack-v1/sheet.animation.json'];
const registeredMonsterSheet23=sheets['assets/sprites/monsters/registered/guard/ready-v1/sheet.animation.json'];
const registeredMonsterSheet24=sheets['assets/sprites/monsters/registered/lantern-moth/attack-v1/sheet.animation.json'];
const registeredMonsterSheet25=sheets['assets/sprites/monsters/registered/lantern-moth/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet26=sheets['assets/sprites/monsters/registered/lantern-moth/ready-v1/sheet.animation.json'];
const registeredMonsterSheet27=sheets['assets/sprites/monsters/registered/mist-frog/attack-v3/sheet.animation.json'];
const registeredMonsterSheet28=sheets['assets/sprites/monsters/registered/mist-frog/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet29=sheets['assets/sprites/monsters/registered/mist-frog/ready-v1/sheet.animation.json'];
const registeredMonsterSheet30=sheets['assets/sprites/monsters/registered/moss-turtle/attack-v3/sheet.animation.json'];
const registeredMonsterSheet31=sheets['assets/sprites/monsters/registered/moss-turtle/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet32=sheets['assets/sprites/monsters/registered/moss-turtle/ready-v1/sheet.animation.json'];
const registeredMonsterSheet33=sheets['assets/sprites/monsters/registered/pursuer/ready-v1/sheet.animation.json'];
const registeredMonsterSheet34=sheets['assets/sprites/monsters/registered/reed-crawler/attack-v3/sheet.animation.json'];
const registeredMonsterSheet35=sheets['assets/sprites/monsters/registered/reed-crawler/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet36=sheets['assets/sprites/monsters/registered/reed-crawler/ready-v1/sheet.animation.json'];
const registeredMonsterSheet37=sheets['assets/sprites/monsters/registered/ridge-boar/attack-v2/sheet.animation.json'];
const registeredMonsterSheet38=sheets['assets/sprites/monsters/registered/ridge-boar/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet39=sheets['assets/sprites/monsters/registered/ridge-boar/ready-v1/sheet.animation.json'];
const registeredMonsterSheet40=sheets['assets/sprites/monsters/registered/sand-scorpion/attack-v2/sheet.animation.json'];
const registeredMonsterSheet41=sheets['assets/sprites/monsters/registered/sand-scorpion/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet42=sheets['assets/sprites/monsters/registered/sand-scorpion/ready-v1/sheet.animation.json'];
const registeredMonsterSheet43=sheets['assets/sprites/monsters/registered/slime/attack-v2/sheet.animation.json'];
const registeredMonsterSheet44=sheets['assets/sprites/monsters/registered/slime/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet45=sheets['assets/sprites/monsters/registered/slime/ready-v1/sheet.animation.json'];
const registeredMonsterSheet46=sheets['assets/sprites/monsters/registered/stone-crab/attack-v2/sheet.animation.json'];
const registeredMonsterSheet47=sheets['assets/sprites/monsters/registered/stone-crab/hurt-v1/sheet.animation.json'];
const registeredMonsterSheet48=sheets['assets/sprites/monsters/registered/stone-crab/ready-v1/sheet.animation.json'];
export const registeredMonsterSheets = [
  {id:'ash-fox',action:'attack',meta:registeredMonsterSheet0,urlIndex:0},
  {id:'ash-fox',action:'hurt',meta:registeredMonsterSheet1,urlIndex:1},
  {id:'ash-fox',action:'ready',meta:registeredMonsterSheet2,urlIndex:2},
  {id:'beast',action:'attack',meta:registeredMonsterSheet3,urlIndex:3},
  {id:'beast',action:'hurt',meta:registeredMonsterSheet4,urlIndex:4},
  {id:'beast',action:'ready',meta:registeredMonsterSheet5,urlIndex:5},
  {id:'captain',action:'ready',meta:registeredMonsterSheet6,urlIndex:6},
  {id:'crystal-bat',action:'attack',meta:registeredMonsterSheet7,urlIndex:7},
  {id:'crystal-bat',action:'hurt',meta:registeredMonsterSheet8,urlIndex:8},
  {id:'crystal-bat',action:'ready',meta:registeredMonsterSheet9,urlIndex:9},
  {id:'crystal-lizard',action:'attack',meta:registeredMonsterSheet10,urlIndex:10},
  {id:'crystal-lizard',action:'hurt',meta:registeredMonsterSheet11,urlIndex:11},
  {id:'crystal-lizard',action:'ready',meta:registeredMonsterSheet12,urlIndex:12},
  {id:'ember-hedgehog',action:'attack',meta:registeredMonsterSheet13,urlIndex:13},
  {id:'ember-hedgehog',action:'hurt',meta:registeredMonsterSheet14,urlIndex:14},
  {id:'ember-hedgehog',action:'ready',meta:registeredMonsterSheet15,urlIndex:15},
  {id:'field-rabbit',action:'attack',meta:registeredMonsterSheet16,urlIndex:16},
  {id:'field-rabbit',action:'hurt',meta:registeredMonsterSheet17,urlIndex:17},
  {id:'field-rabbit',action:'ready',meta:registeredMonsterSheet18,urlIndex:18},
  {id:'giant',action:'attack',meta:registeredMonsterSheet19,urlIndex:19},
  {id:'giant',action:'hurt',meta:registeredMonsterSheet20,urlIndex:20},
  {id:'giant',action:'ready',meta:registeredMonsterSheet21,urlIndex:21},
  {id:'guard',action:'attack',meta:registeredMonsterSheet22,urlIndex:22},
  {id:'guard',action:'ready',meta:registeredMonsterSheet23,urlIndex:23},
  {id:'lantern-moth',action:'attack',meta:registeredMonsterSheet24,urlIndex:24},
  {id:'lantern-moth',action:'hurt',meta:registeredMonsterSheet25,urlIndex:25},
  {id:'lantern-moth',action:'ready',meta:registeredMonsterSheet26,urlIndex:26},
  {id:'mist-frog',action:'attack',meta:registeredMonsterSheet27,urlIndex:27},
  {id:'mist-frog',action:'hurt',meta:registeredMonsterSheet28,urlIndex:28},
  {id:'mist-frog',action:'ready',meta:registeredMonsterSheet29,urlIndex:29},
  {id:'moss-turtle',action:'attack',meta:registeredMonsterSheet30,urlIndex:30},
  {id:'moss-turtle',action:'hurt',meta:registeredMonsterSheet31,urlIndex:31},
  {id:'moss-turtle',action:'ready',meta:registeredMonsterSheet32,urlIndex:32},
  {id:'pursuer',action:'ready',meta:registeredMonsterSheet33,urlIndex:33},
  {id:'reed-crawler',action:'attack',meta:registeredMonsterSheet34,urlIndex:34},
  {id:'reed-crawler',action:'hurt',meta:registeredMonsterSheet35,urlIndex:35},
  {id:'reed-crawler',action:'ready',meta:registeredMonsterSheet36,urlIndex:36},
  {id:'ridge-boar',action:'attack',meta:registeredMonsterSheet37,urlIndex:37},
  {id:'ridge-boar',action:'hurt',meta:registeredMonsterSheet38,urlIndex:38},
  {id:'ridge-boar',action:'ready',meta:registeredMonsterSheet39,urlIndex:39},
  {id:'sand-scorpion',action:'attack',meta:registeredMonsterSheet40,urlIndex:40},
  {id:'sand-scorpion',action:'hurt',meta:registeredMonsterSheet41,urlIndex:41},
  {id:'sand-scorpion',action:'ready',meta:registeredMonsterSheet42,urlIndex:42},
  {id:'slime',action:'attack',meta:registeredMonsterSheet43,urlIndex:43},
  {id:'slime',action:'hurt',meta:registeredMonsterSheet44,urlIndex:44},
  {id:'slime',action:'ready',meta:registeredMonsterSheet45,urlIndex:45},
  {id:'stone-crab',action:'attack',meta:registeredMonsterSheet46,urlIndex:46},
  {id:'stone-crab',action:'hurt',meta:registeredMonsterSheet47,urlIndex:47},
  {id:'stone-crab',action:'ready',meta:registeredMonsterSheet48,urlIndex:48},
] as const;
export const registeredBattleUrls = [
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ash-fox/attack-v3/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ash-fox/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ash-fox/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/beast/attack-v2/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/beast/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/beast/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/captain/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-bat/attack-v2/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-bat/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-bat/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-lizard/attack-v3/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-lizard/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/crystal-lizard/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ember-hedgehog/attack-v2/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ember-hedgehog/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ember-hedgehog/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/field-rabbit/attack-v2/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/field-rabbit/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/field-rabbit/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/giant/attack-v3/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/giant/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/giant/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/guard/attack-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/guard/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/lantern-moth/attack-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/lantern-moth/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/lantern-moth/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/mist-frog/attack-v3/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/mist-frog/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/mist-frog/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/moss-turtle/attack-v3/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/moss-turtle/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/moss-turtle/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/pursuer/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/reed-crawler/attack-v3/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/reed-crawler/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/reed-crawler/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ridge-boar/attack-v2/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ridge-boar/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/ridge-boar/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/sand-scorpion/attack-v2/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/sand-scorpion/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/sand-scorpion/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/slime/attack-v2/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/slime/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/slime/ready-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/stone-crab/attack-v2/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/stone-crab/hurt-v1/sheet.png',import.meta.url).href,
  ()=>new URL('../../../../slime-assets/assets/sprites/monsters/registered/stone-crab/ready-v1/sheet.png',import.meta.url).href,
] as const;

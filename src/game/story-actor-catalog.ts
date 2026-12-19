import {sheets} from './animation/ledger.generated';
// prepare:sprite-assets로 생성. 원본은 sprite-assets.lock.yaml에 등록한다.
const idleSheet0=sheets['assets/characters/dami/animations/idle/idle-v1.animation.json'];
const idleSheet1=sheets['assets/characters/daon/animations/idle/idle-v1.animation.json'];
const walkSheet1=sheets['assets/characters/daon/animations/walk/walk-v1.animation.json'];
const idleSheet2=sheets['assets/characters/doyun/animations/idle/idle-v1.animation.json'];
const walkSheet2=sheets['assets/characters/doyun/animations/walk/walk-v1.animation.json'];
const idleSheet3=sheets['assets/characters/eden/animations/idle/idle-v1.animation.json'];
const walkSheet3=sheets['assets/characters/eden/animations/walk/walk-v1.animation.json'];
const idleSheet4=sheets['assets/characters/harin/animations/idle/idle-v1.animation.json'];
const walkSheet4=sheets['assets/characters/harin/animations/walk/walk-v1.animation.json'];
const idleSheet5=sheets['assets/characters/injured-traveler/animations/idle/idle-v1.animation.json'];
const walkSheet5=sheets['assets/characters/injured-traveler/animations/walk/walk-v1.animation.json'];
const idleSheet6=sheets['assets/characters/mire/animations/idle/idle-v1.animation.json'];
const walkSheet6=sheets['assets/characters/mire/animations/walk/walk-v1.animation.json'];
const idleSheet7=sheets['assets/characters/mora/animations/idle/idle-v1.animation.json'];
const walkSheet7=sheets['assets/characters/mora/animations/walk/walk-v1.animation.json'];
const idleSheet8=sheets['assets/characters/mugyeom/animations/idle/idle-v1.animation.json'];
const walkSheet8=sheets['assets/characters/mugyeom/animations/walk/walk-v1.animation.json'];
const idleSheet9=sheets['assets/characters/raon/animations/idle/idle-v1.animation.json'];
const walkSheet9=sheets['assets/characters/raon/animations/walk/walk-v2.animation.json'];
const idleSheet10=sheets['assets/characters/roen/animations/idle/idle-v1.animation.json'];
const walkSheet10=sheets['assets/characters/roen/animations/walk/walk-v1.animation.json'];
const idleSheet11=sheets['assets/characters/seorin/animations/idle/idle-v1.animation.json'];
const walkSheet11=sheets['assets/characters/seorin/animations/walk/walk-v1.animation.json'];
const idleSheet12=sheets['assets/characters/yuna/animations/idle/idle-v1.animation.json'];
const walkSheet12=sheets['assets/characters/yuna/animations/walk/walk-v1.animation.json'];
export const actors = [
  {actorId:'dami',displayName:"다미",sheets:[{meta:idleSheet0,profiles:{"idle":{"fps":6,"bodyHeight":251}},idleFrame:null,transparent:true,url:()=>new URL('../../../slime-assets/assets/characters/dami/animations/idle/idle-v1.png',import.meta.url).href}]},
  {actorId:'daon',displayName:"다온",sheets:[{meta:idleSheet1,profiles:{"idle":{"fps":6,"bodyHeight":252}},idleFrame:null,transparent:true,url:()=>new URL('../../../slime-assets/assets/characters/daon/animations/idle/idle-v1.png',import.meta.url).href},{meta:walkSheet1,profiles:{"walk":{"fps":6,"bodyHeight":252}},idleFrame:null,transparent:true,url:()=>new URL('../../../slime-assets/assets/characters/daon/animations/walk/walk-v1.png',import.meta.url).href}]},
  {actorId:'doyun',displayName:"도윤",sheets:[{meta:idleSheet2,profiles:{"idle":{"fps":6,"bodyHeight":252}},idleFrame:null,transparent:true,url:()=>new URL('../../../slime-assets/assets/characters/doyun/animations/idle/idle-v1.png',import.meta.url).href},{meta:walkSheet2,profiles:{"walk":{"fps":6,"bodyHeight":246}},idleFrame:null,transparent:true,url:()=>new URL('../../../slime-assets/assets/characters/doyun/animations/walk/walk-v1.png',import.meta.url).href}]},
  {actorId:'eden',displayName:"이든",sheets:[{meta:idleSheet3,profiles:{"idle":{"fps":6,"bodyHeight":251}},idleFrame:null,transparent:true,url:()=>new URL('../../../slime-assets/assets/characters/eden/animations/idle/idle-v1.png',import.meta.url).href},{meta:walkSheet3,profiles:{"walk":{"fps":6,"bodyHeight":251}},idleFrame:null,transparent:true,url:()=>new URL('../../../slime-assets/assets/characters/eden/animations/walk/walk-v1.png',import.meta.url).href}]},
  {actorId:'harin',displayName:"하린",sheets:[{meta:idleSheet4,profiles:{"idle":{"fps":6,"bodyHeight":252}},idleFrame:null,transparent:true,url:()=>new URL('../../../slime-assets/assets/characters/harin/animations/idle/idle-v1.png',import.meta.url).href},{meta:walkSheet4,profiles:{"walk":{"fps":6,"bodyHeight":249}},idleFrame:null,transparent:true,url:()=>new URL('../../../slime-assets/assets/characters/harin/animations/walk/walk-v1.png',import.meta.url).href}]},
  {actorId:'injured-traveler',displayName:"부상자",sheets:[{meta:idleSheet5,profiles:{"idle":{"fps":6,"bodyHeight":251}},idleFrame:null,transparent:true,url:()=>new URL('../../../slime-assets/assets/characters/injured-traveler/animations/idle/idle-v1.png',import.meta.url).href},{meta:walkSheet5,profiles:{"walk":{"fps":6,"bodyHeight":251}},idleFrame:null,transparent:true,url:()=>new URL('../../../slime-assets/assets/characters/injured-traveler/animations/walk/walk-v1.png',import.meta.url).href}]},
  {actorId:'mire',displayName:"미레",sheets:[{meta:idleSheet6,profiles:{"idle":{"fps":6,"bodyHeight":243.17080291970802}},idleFrame:null,transparent:true,url:()=>new URL('../../../slime-assets/assets/characters/mire/animations/idle/idle-v1.png',import.meta.url).href},{meta:walkSheet6,profiles:{"walk":{"fps":6,"bodyHeight":226.84745762711864}},idleFrame:null,transparent:true,url:()=>new URL('../../../slime-assets/assets/characters/mire/animations/walk/walk-v1.png',import.meta.url).href}]},
  {actorId:'mora',displayName:"모라",sheets:[{meta:idleSheet7,profiles:{"idle":{"fps":6,"bodyHeight":249}},idleFrame:null,transparent:true,url:()=>new URL('../../../slime-assets/assets/characters/mora/animations/idle/idle-v1.png',import.meta.url).href},{meta:walkSheet7,profiles:{"walk":{"fps":6,"bodyHeight":249}},idleFrame:null,transparent:true,url:()=>new URL('../../../slime-assets/assets/characters/mora/animations/walk/walk-v1.png',import.meta.url).href}]},
  {actorId:'mugyeom',displayName:"무겸",sheets:[{meta:idleSheet8,profiles:{"idle":{"fps":6,"bodyHeight":251}},idleFrame:null,transparent:true,url:()=>new URL('../../../slime-assets/assets/characters/mugyeom/animations/idle/idle-v1.png',import.meta.url).href},{meta:walkSheet8,profiles:{"walk":{"fps":6,"bodyHeight":251}},idleFrame:null,transparent:true,url:()=>new URL('../../../slime-assets/assets/characters/mugyeom/animations/walk/walk-v1.png',import.meta.url).href}]},
  {actorId:'raon',displayName:"라온",sheets:[{meta:idleSheet9,profiles:{"idle":{"fps":6,"bodyHeight":251.00787401574803}},idleFrame:null,transparent:true,url:()=>new URL('../../../slime-assets/assets/characters/raon/animations/idle/idle-v1.png',import.meta.url).href},{meta:walkSheet9,profiles:{"walk":{"fps":6,"bodyHeight":245.05511811023624}},idleFrame:null,transparent:true,url:()=>new URL('../../../slime-assets/assets/characters/raon/animations/walk/walk-v2.png',import.meta.url).href}]},
  {actorId:'roen',displayName:"로엔",sheets:[{meta:idleSheet10,profiles:{"idle":{"fps":6,"bodyHeight":251}},idleFrame:null,transparent:true,url:()=>new URL('../../../slime-assets/assets/characters/roen/animations/idle/idle-v1.png',import.meta.url).href},{meta:walkSheet10,profiles:{"walk":{"fps":6,"bodyHeight":251}},idleFrame:null,transparent:true,url:()=>new URL('../../../slime-assets/assets/characters/roen/animations/walk/walk-v1.png',import.meta.url).href}]},
  {actorId:'seorin',displayName:"서린",sheets:[{meta:idleSheet11,profiles:{"idle":{"fps":6,"bodyHeight":252}},idleFrame:null,transparent:true,url:()=>new URL('../../../slime-assets/assets/characters/seorin/animations/idle/idle-v1.png',import.meta.url).href},{meta:walkSheet11,profiles:{"walk":{"fps":6,"bodyHeight":252}},idleFrame:null,transparent:true,url:()=>new URL('../../../slime-assets/assets/characters/seorin/animations/walk/walk-v1.png',import.meta.url).href}]},
  {actorId:'yuna',displayName:"유나",sheets:[{meta:idleSheet12,profiles:{"idle":{"fps":6,"bodyHeight":251.00787401574803}},idleFrame:null,transparent:true,url:()=>new URL('../../../slime-assets/assets/characters/yuna/animations/idle/idle-v1.png',import.meta.url).href},{meta:walkSheet12,profiles:{"walk":{"fps":6,"bodyHeight":230.88268156424581}},idleFrame:null,transparent:true,url:()=>new URL('../../../slime-assets/assets/characters/yuna/animations/walk/walk-v1.png',import.meta.url).href}]},
];

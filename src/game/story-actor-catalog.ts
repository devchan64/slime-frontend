// prepare:sprite-assets로 생성. 원본은 sprite-assets.lock.yaml에 등록한다.
import fieldSheet0 from '../../../slime-assets/assets/characters/mire/animations/field/field-v1.animation.json';
import walkSheet0 from '../../../slime-assets/assets/characters/mire/animations/walk/walk-v1.animation.json';
import fieldSheet1 from '../../../slime-assets/assets/characters/raon/animations/field/field-v1.animation.json';
import walkSheet2 from '../../../slime-assets/assets/characters/yuna/animations/walk/walk-v1.animation.json';
export const actors = [
  {actorId:'mire',displayName:"미레",sheets:[{meta:fieldSheet0,profiles:{"idle":{"fps":3,"bodyHeight":674},"walk":{"bodyHeight":506,"fps":6}},idleFrame:null,transparent:false,url:()=>new URL('../../../slime-assets/assets/characters/mire/animations/field/field-v1.png',import.meta.url).href},{meta:walkSheet0,profiles:{"walk":{"fps":6,"bodyHeight":226.84745762711864}},idleFrame:null,transparent:true,url:()=>new URL('../../../slime-assets/assets/characters/mire/animations/walk/walk-v1.png',import.meta.url).href}]},
  {actorId:'raon',displayName:"라온",sheets:[{meta:fieldSheet1,profiles:{"idle":{"fps":3,"bodyHeight":689},"walk":{"fps":6,"bodyHeight":489}},idleFrame:null,transparent:false,url:()=>new URL('../../../slime-assets/assets/characters/raon/animations/field/field-v1.png',import.meta.url).href}]},
  {actorId:'yuna',displayName:"유나",sheets:[{meta:walkSheet2,profiles:{"walk":{"fps":6,"bodyHeight":656}},idleFrame:0,transparent:true,url:()=>new URL('../../../slime-assets/assets/characters/yuna/animations/walk/walk-v1.png',import.meta.url).href}]},
];

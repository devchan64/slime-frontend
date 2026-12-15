// prepare:sprite-assets로 생성. 원본은 sprite-assets.lock.yaml에 등록한다.
import animation0 from '../../../slime-assets/assets/characters/mire/animations/field/field-v1.animation.json';
import profile0 from '../../../slime-assets/assets/characters/mire/animations/field/field-v1.source.json';
import animation1 from '../../../slime-assets/assets/characters/raon/animations/field/field-v1.animation.json';
import profile1 from '../../../slime-assets/assets/characters/raon/animations/field/field-v1.source.json';
import yunaWalk from '../../../slime-assets/assets/characters/yuna/animations/walk/walk-v1.animation.json';
export const actors = [
  {meta:{...animation0,...profile0},transparent:false,url:()=>new URL('../../../slime-assets/assets/characters/mire/animations/field/field-v1.png',import.meta.url).href},
  {meta:{...animation1,...profile1},transparent:false,url:()=>new URL('../../../slime-assets/assets/characters/raon/animations/field/field-v1.png',import.meta.url).href},
  {meta:{...yunaWalk,actorId:'yuna',displayName:'유나',frames:[{...yunaWalk.frames[0],frameId:'idle.0'},...yunaWalk.frames.map((frame,index)=>({...frame,frameId:'walk.'+index}))],clips:{idle:{fps:1,bodyHeight:656},walk:{fps:6,bodyHeight:656}}},transparent:true,url:()=>new URL('../../../slime-assets/assets/characters/yuna/animations/walk/walk-v1.png',import.meta.url).href},
];

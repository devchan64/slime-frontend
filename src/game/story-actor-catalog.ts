// prepare:sprite-assets로 생성. 원본은 sprite-assets.lock.yaml에 등록한다.
import animation0 from '../../../slime-assets/assets/characters/mire/animations/field/field-v1.animation.json';
import profile0 from '../../../slime-assets/assets/characters/mire/animations/field/field-v1.source.json';
import animation1 from '../../../slime-assets/assets/characters/raon/animations/field/field-v1.animation.json';
import profile1 from '../../../slime-assets/assets/characters/raon/animations/field/field-v1.source.json';
export const actors = [
  {meta:{...animation0,...profile0},url:()=>new URL('../../../slime-assets/assets/characters/mire/animations/field/field-v1.png',import.meta.url).href},
  {meta:{...animation1,...profile1},url:()=>new URL('../../../slime-assets/assets/characters/raon/animations/field/field-v1.png',import.meta.url).href},
];

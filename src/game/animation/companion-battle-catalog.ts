// prepare:sprite-assets로 생성한 동료 전투 시트
import {sheets} from './ledger.generated';
export const companionBattleCatalog = [
  {actorId:"mire",direction:"down_right" as const,
    idle:{meta:sheets["assets/characters/mire/animations/idle/idle-v1.animation.json"],clipId:"idle.down_right",source:{"bodyReference":{"frameId":"frame.0","headY":3.8394160583941606},"referenceBodyHeight":243.17080291970802},url:new URL("../../../../slime-assets/assets/characters/mire/animations/idle/idle-v1.png",import.meta.url).href},
    attack:{meta:sheets["assets/characters/mire/animations/attack/attack-v1.animation.json"],clipId:"attack.down_right",source:{"bodyReference":{"frameId":"frame.3","headY":89.60839160839161},"referenceBodyHeight":158.09790209790208},url:new URL("../../../../slime-assets/assets/characters/mire/animations/attack/attack-v1.png",import.meta.url).href},
  },
];

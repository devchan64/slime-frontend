// prepare:sprite-assets로 생성한 동료 전투 시트
import {sheets} from './ledger.generated';
export const companionBattleCatalog = [
  {actorId:"doyun",direction:"down_right" as const,
    attack:{meta:sheets["assets/characters/doyun/animations/attack/attack-v1.animation.json"],clipId:"attack.down_right",source:{"bodyReference":{"frameId":"frame.0","headY":120},"referenceBodyHeight":240},url:new URL("../../../../slime-assets/assets/characters/doyun/animations/attack/attack-v1.png",import.meta.url).href},
    ready:{meta:sheets["assets/characters/doyun/animations/ready/ready-v1.animation.json"],clipId:"ready.down_right",source:{"referenceBodyHeight":250},url:new URL("../../../../slime-assets/assets/characters/doyun/animations/ready/ready-v1.png",import.meta.url).href},
  },
  {actorId:"mire",direction:"down_right" as const,
    attack:{meta:sheets["assets/characters/mire/animations/attack/attack-v1.animation.json"],clipId:"attack.down_right",source:{"bodyReference":{"frameId":"frame.0","headY":132},"referenceBodyHeight":235.5},url:new URL("../../../../slime-assets/assets/characters/mire/animations/attack/attack-v1.png",import.meta.url).href},
    ready:{meta:sheets["assets/characters/mire/animations/ready/ready-v1.animation.json"],clipId:"ready.down_right",source:{"referenceBodyHeight":220},url:new URL("../../../../slime-assets/assets/characters/mire/animations/ready/ready-v1.png",import.meta.url).href},
  },
  {actorId:"raon",direction:"down_right" as const,
    attack:{meta:sheets["assets/characters/raon/animations/attack/attack-v1.animation.json"],clipId:"attack.down_right",source:{"bodyReference":{"frameId":"frame.0","headY":120},"referenceBodyHeight":241.5},url:new URL("../../../../slime-assets/assets/characters/raon/animations/attack/attack-v1.png",import.meta.url).href},
    ready:{meta:sheets["assets/characters/raon/animations/ready/ready-v1.animation.json"],clipId:"ready.down_right",source:{"referenceBodyHeight":250},url:new URL("../../../../slime-assets/assets/characters/raon/animations/ready/ready-v1.png",import.meta.url).href},
  },
];

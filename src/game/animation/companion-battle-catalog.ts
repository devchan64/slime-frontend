// prepare:sprite-assets로 생성한 동료 전투 시트
import {sheets} from './ledger.generated';
export const companionBattleCatalog = [
  {actorId:"doyun",direction:"down_right" as const,
    attack:{meta:sheets["assets/characters/doyun/animations/attack/attack-v1.animation.json"],clipId:"attack.down_right",source:{"bodyReference":{"frameId":"frame.0","headY":107},"referenceBodyHeight":265},url:new URL("../../../../slime-assets/assets/characters/doyun/animations/attack/attack-v1.png",import.meta.url).href},
    hurt:{meta:sheets["assets/characters/doyun/animations/hurt/hurt-main.animation.json"],clipId:"hurt.down_right",source:{"bodyReference":{"frameId":"hurt.0","headY":15},"referenceBodyHeight":237},url:new URL("../../../../slime-assets/assets/characters/doyun/animations/hurt/hurt-main.png",import.meta.url).href},
    ready:{meta:sheets["assets/characters/doyun/animations/ready/ready-v1.animation.json"],clipId:"ready.down_right",source:{"referenceBodyHeight":250},url:new URL("../../../../slime-assets/assets/characters/doyun/animations/ready/ready-v1.png",import.meta.url).href},
  },
  {actorId:"guild-novice",direction:"down_right" as const,
    attack:{meta:sheets["assets/characters/guild-novice/animations/attack/attack-main.animation.json"],clipId:"attack.down_right",source:{"bodyReference":{"frameId":"attack.0","headY":77},"referenceBodyHeight":229},url:new URL("../../../../slime-assets/assets/characters/guild-novice/animations/attack/attack-main.png",import.meta.url).href},
    hurt:{meta:sheets["assets/characters/guild-novice/animations/hurt/hurt-main.animation.json"],clipId:"hurt.down_right",source:{"bodyReference":{"frameId":"hurt.0","headY":33},"referenceBodyHeight":190},url:new URL("../../../../slime-assets/assets/characters/guild-novice/animations/hurt/hurt-main.png",import.meta.url).href},
    ready:{meta:sheets["assets/characters/guild-novice/animations/ready/ready-main.animation.json"],clipId:"ready.down_right",source:{"bodyReference":{"frameId":"ready.0","headY":29},"referenceBodyHeight":200},url:new URL("../../../../slime-assets/assets/characters/guild-novice/animations/ready/ready-main.png",import.meta.url).href},
  },
  {actorId:"mire",direction:"down_right" as const,
    attack:{meta:sheets["assets/characters/mire/animations/attack/attack-v1.animation.json"],clipId:"attack.down_right",source:{"bodyReference":{"frameId":"frame.0","headY":133},"referenceBodyHeight":245},url:new URL("../../../../slime-assets/assets/characters/mire/animations/attack/attack-v1.png",import.meta.url).href},
    hurt:{meta:sheets["assets/characters/mire/animations/hurt/hurt-main.animation.json"],clipId:"hurt.down_right",source:{"bodyReference":{"frameId":"hurt.0","headY":31},"referenceBodyHeight":217},url:new URL("../../../../slime-assets/assets/characters/mire/animations/hurt/hurt-main.png",import.meta.url).href},
    ready:{meta:sheets["assets/characters/mire/animations/ready/ready-v1.animation.json"],clipId:"ready.down_right",source:{"referenceBodyHeight":220},url:new URL("../../../../slime-assets/assets/characters/mire/animations/ready/ready-v1.png",import.meta.url).href},
  },
  {actorId:"raon",direction:"down_right" as const,
    attack:{meta:sheets["assets/characters/raon/animations/attack/attack-v1.animation.json"],clipId:"attack.down_right",source:{"bodyReference":{"frameId":"frame.0","headY":83},"referenceBodyHeight":268},url:new URL("../../../../slime-assets/assets/characters/raon/animations/attack/attack-v1.png",import.meta.url).href},
    hurt:{meta:sheets["assets/characters/raon/animations/hurt/hurt-main.animation.json"],clipId:"hurt.down_right",source:{"bodyReference":{"frameId":"hurt.0","headY":8},"referenceBodyHeight":244},url:new URL("../../../../slime-assets/assets/characters/raon/animations/hurt/hurt-main.png",import.meta.url).href},
    ready:{meta:sheets["assets/characters/raon/animations/ready/ready-v1.animation.json"],clipId:"ready.down_right",source:{"referenceBodyHeight":250},url:new URL("../../../../slime-assets/assets/characters/raon/animations/ready/ready-v1.png",import.meta.url).href},
  },
];

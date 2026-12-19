// prepare:sprite-assets로 생성. sprite-assets.lock.yaml과 actor-ledger.lock.yaml에서 관리한다.
export const actorArtworkDirections:Record<string,"down_left"|"down_right"> = {"human":"down_right","human-rest":"down_right","ash-fox":"down_left","ash-fox-combat":"down_left","beast":"down_left","crystal-bat":"down_left","crystal-lizard":"down_left","ember-hedgehog":"down_left","field-rabbit":"down_left","giant":"down_left","lantern-moth":"down_left","mist-frog":"down_left","moss-turtle":"down_left","reed-crawler":"down_left","ridge-boar":"down_left","sand-scorpion":"down_left","slime":"down_left","stone-crab":"down_left","guard":"down_left"};
export const combatIdleActors = new Set<string>(["ash-fox"]);
export const battleSheetScales:Record<string,number> = {"giant/hurt-v1":0.8409638554216867};

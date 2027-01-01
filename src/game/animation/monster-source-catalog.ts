// prepare:sprite-assets로 생성. sprite-assets.lock.yaml과 actor-ledger.lock.yaml에서 관리한다.
export const fieldReferenceHeights:Record<string,number> = {"ash-fox":209.2139037433155,"beast-elder":309,"beast":209.32258064516128,"crystal-bat":105.03883495145631,"crystal-lizard":212.9240506329114,"ember-hedgehog":103.30470914127423,"field-rabbit":102.46564885496183,"giant":313.42892768079804,"heavy-escort":252,"lantern-moth":117.93297587131367,"mist-frog":103.66764705882352,"moss-turtle":103.30470914127423,"musketeer":252,"orchard-moss-turtle":209.94182825484765,"reed-crawler":103.08130081300813,"ridge-boar":209.32258064516128,"sand-scorpion":102.97319034852546,"slime":104.58878504672897,"stone-crab":105.31788079470198};
export const combatGuideHeights:Record<string,number> = {"amber-mole/attack-main":235,"amber-mole/hurt-main":235,"amber-mole/ready-main":235,"apple-mimic/attack-main":99,"apple-mimic/hurt-main":99,"apple-mimic/ready-main":99,"ash-fox/attack-v1":148.53254437627217,"ash-fox/hurt-v1":141.81920904440676,"ash-fox/ready-v1":154.00000000042945,"barden-enemy/attack-main":249,"barden-enemy/hurt-main":252,"barden-enemy/ready-main":252,"beast-elder/attack-v1":304,"beast-elder/hurt-v1":304,"beast-elder/ready-v1":304,"beast/attack-v1":246.32797427652733,"beast/hurt-v1":207.60894308536587,"beast/ready-v1":226.64999999715977,"cactus-golem/attack-main":216,"cactus-golem/hurt-main":216,"cactus-golem/ready-main":216,"captain/attack-v1":304,"captain/hurt-v1":252,"captain/ready-v1":252,"chestnut-knight/attack-main":92,"chestnut-knight/hurt-main":92,"chestnut-knight/ready-main":92,"cloud-ram/attack-main":188,"cloud-ram/hurt-main":188,"cloud-ram/ready-main":188,"coal-panda/attack-main":250,"coal-panda/hurt-main":250,"coal-panda/ready-main":250,"crescent-owl/attack-main":106,"crescent-owl/hurt-main":106,"crescent-owl/ready-main":106,"crystal-bat/attack-v1":111.0496083550914,"crystal-bat/hurt-v1":85.63106796427184,"crystal-bat/ready-v1":98,"crystal-lizard/attack-v1":105.09850746462686,"crystal-lizard/hurt-v1":98.34636871195531,"crystal-lizard/ready-v1":107.99999999539878,"dren-enemy/attack-main":243,"dren-enemy/hurt-main":243,"dren-enemy/ready-main":240,"ember-hedgehog/attack-v1":101.48936170510639,"ember-hedgehog/hurt-v1":93.0731707278049,"ember-hedgehog/ready-v1":106.0000000011111,"field-rabbit/attack-v1":106.00892857142857,"field-rabbit/hurt-v1":110.90140845070422,"field-rabbit/ready-v1":117.00000000307692,"giant/attack-v1":309.81176470470587,"giant/hurt-v1":343.35601719,"giant/ready-v1":342.0000000048052,"guard/attack-v1":295,"guard/hurt-v1":251,"guard/ready-v1":251,"heavy-escort/attack-main":252,"heavy-escort/hurt-main":252,"heavy-escort/ready-main":246,"jade-beetle/attack-main":71,"jade-beetle/hurt-main":71,"jade-beetle/ready-main":71,"lantern-moth/attack-v1":73.66666666222223,"lantern-moth/hurt-v1":67.4809160351654,"lantern-moth/ready-v1":64.99999999529412,"lotus-duck/attack-main":91,"lotus-duck/hurt-main":91,"lotus-duck/ready-main":91,"mist-frog/attack-v1":103.70114943022989,"mist-frog/hurt-v1":89.99501246396508,"mist-frog/ready-v1":103.99999999927954,"moss-turtle/attack-v1":62.65091863070867,"moss-turtle/hurt-v1":61.205128203076924,"moss-turtle/ready-v1":69.99999999727274,"musketeer/attack-main":205,"musketeer/hurt-main":205,"musketeer/ready-main":252,"orchard-moss-turtle/attack-v1":127.09186352047244,"orchard-moss-turtle/hurt-v1":124.15897436076925,"orchard-moss-turtle/ready-v1":141.99999999703812,"orsen-enemy/attack-main":250,"orsen-enemy/hurt-main":250,"orsen-enemy/ready-main":252,"pursuer/attack-v1":299,"pursuer/hurt-v1":251,"pursuer/ready-v1":251,"reed-crawler/attack-v1":58.70676691817043,"reed-crawler/hurt-v1":57.69458127655173,"reed-crawler/ready-v1":61.00000000333333,"reed-weasel/ready-main":86,"ridge-boar/attack-v1":195.88235294297212,"ridge-boar/hurt-v1":172.39782016138963,"ridge-boar/ready-v1":185.0000000026316,"sabel-enemy/attack-main":250,"sabel-enemy/hurt-main":331,"sabel-enemy/ready-main":232,"salt-penguin/attack-main":105,"salt-penguin/hurt-main":105,"salt-penguin/ready-main":105,"sand-scorpion/attack-v1":54.24999999518519,"sand-scorpion/hurt-v1":55.01408450366196,"sand-scorpion/ready-v1":63.00000000333333,"serk/attack-main":240,"serk/hurt-main":230,"serk/ready-main":244,"slime/attack-v1":99.60655737704919,"slime/hurt-v1":96.22712933753942,"slime/ready-v1":105.00000000477509,"spore-snail/attack-main":110,"spore-snail/hide-main":110,"spore-snail/hurt-main":110,"spore-snail/release-main":110,"stone-crab/attack-v1":67.5424354287085,"stone-crab/hurt-v1":53.67741935363637,"stone-crab/ready-v1":63.9999999986014,"stone-ear-vole/ready-main":85,"straw-scarecrow/attack-main":92,"straw-scarecrow/hurt-main":92,"straw-scarecrow/ready-main":92,"turnip-sprout/attack-main":92,"turnip-sprout/hurt-main":92,"turnip-sprout/ready-main":92};
export const combatReferenceHeights:Record<string,number> = {"amber-mole/attack":192,"amber-mole/hurt":192,"amber-mole/ready":192,"apple-mimic/attack":96,"apple-mimic/hurt":96,"apple-mimic/ready":96,"ash-fox/attack":184.52662721893492,"ash-fox/hurt":189,"ash-fox/ready":206.3926380368098,"barden-enemy/attack":192,"barden-enemy/hurt":192,"barden-enemy/ready":192,"beast-elder/attack":259.5,"beast-elder/hurt":267,"beast-elder/ready":266.25,"beast/attack":210.2700964630225,"beast/hurt":182.34146341463415,"beast/ready":198.50591715976333,"cactus-golem/attack":192,"cactus-golem/hurt":192,"cactus-golem/ready":192,"captain/attack":287.25,"captain/hurt":192,"captain/ready":192,"chestnut-knight/attack":96,"chestnut-knight/hurt":96,"chestnut-knight/ready":96,"cloud-ram/attack":192,"cloud-ram/hurt":192,"cloud-ram/ready":192,"coal-panda/attack":192,"coal-panda/hurt":192,"coal-panda/ready":192,"crescent-owl/attack":96,"crescent-owl/hurt":96,"crescent-owl/ready":96,"crystal-bat/attack":94.21409921671018,"crystal-bat/hurt":93.2257281553398,"crystal-bat/ready":101.78333333333333,"crystal-lizard/attack":188.4358208955224,"crystal-lizard/hurt":187.41620111731845,"crystal-lizard/ready":206.3926380368098,"dren-enemy/attack":192,"dren-enemy/hurt":192,"dren-enemy/ready":192,"ember-hedgehog/attack":93.49468085106382,"ember-hedgehog/hurt":102.52682926829269,"ember-hedgehog/ready":102.3,"field-rabbit/attack":87.81026785714286,"field-rabbit/hurt":93,"field-rabbit/ready":101.3076923076923,"giant/attack":261.5294117647059,"giant/hurt":285.625,"giant/ready":307.2077922077922,"guard/attack":288,"guard/hurt":192,"guard/ready":192,"heavy-escort/attack":192,"heavy-escort/hurt":192,"heavy-escort/ready":192,"jade-beetle/attack":96,"jade-beetle/hurt":96,"jade-beetle/ready":96,"lantern-moth/attack":118.83333333333333,"lantern-moth/hurt":93,"lantern-moth/ready":95.96323529411764,"lotus-duck/attack":96,"lotus-duck/hurt":96,"lotus-duck/ready":96,"mist-frog/attack":92.73275862068965,"mist-frog/hurt":81.6359102244389,"mist-frog/ready":100.50432276657061,"moss-turtle/attack":89.33858267716535,"moss-turtle/hurt":93.23846153846154,"moss-turtle/ready":103.9090909090909,"musketeer/attack":192,"musketeer/hurt":192,"musketeer/ready":192,"orchard-moss-turtle/attack":181.55905511811025,"orchard-moss-turtle/hurt":189.48461538461538,"orchard-moss-turtle/ready":211.1700879765396,"orsen-enemy/attack":192,"orsen-enemy/hurt":192,"orsen-enemy/ready":192,"pursuer/attack":288,"pursuer/hurt":192,"pursuer/ready":192,"reed-crawler/attack":92.76691729323308,"reed-crawler/hurt":93.45812807881774,"reed-crawler/ready":101.234375,"reed-weasel/ready":192,"ridge-boar/attack":212.40557275541795,"ridge-boar/hurt":190.02997275204362,"ridge-boar/ready":205.57894736842104,"sabel-enemy/attack":192,"sabel-enemy/hurt":288,"sabel-enemy/ready":192,"salt-penguin/attack":96,"salt-penguin/hurt":96,"salt-penguin/ready":96,"sand-scorpion/attack":82.02083333333333,"sand-scorpion/hurt":84.9225352112676,"sand-scorpion/ready":98.5,"serk/attack":288,"serk/hurt":192,"serk/ready":192,"slime/attack":88.12131147540984,"slime/hurt":85.95899053627761,"slime/ready":97.18339100346022,"spore-snail/attack":192,"spore-snail/hide":192,"spore-snail/hurt":192,"spore-snail/release":192,"stone-crab/attack":106.38376383763838,"stone-crab/hurt":85.9090909090909,"stone-crab/ready":102.43006993006992,"stone-ear-vole/ready":96,"straw-scarecrow/attack":96,"straw-scarecrow/hurt":96,"straw-scarecrow/ready":96,"turnip-sprout/attack":96,"turnip-sprout/hurt":96,"turnip-sprout/ready":96};
export const registeredMonsterSources = {
  "assets/sprites/monsters/registered/ash-fox/idle-v1/sheet.png": {
    "referenceBodyHeight": 209.2139037433155,
    "gameBodyHeight": 80,
    "fieldShadow": {
      "height": 0.425,
      "kind": "ground",
      "width": 0.85
    }
  },
  "assets/sprites/monsters/registered/beast-elder/idle-v1/sheet.png": {
    "referenceBodyHeight": 309,
    "gameBodyHeight": 80,
    "fieldShadow": {
      "height": 0.5,
      "kind": "ground",
      "width": 1
    }
  },
  "assets/sprites/monsters/standing-v1/down-left-v1/beast-idle-v1.png": {
    "referenceBodyHeight": 330.75,
    "gameBodyHeight": 80,
    "fieldShadow": {
      "height": 0.5,
      "kind": "ground",
      "width": 1
    }
  },
  "assets/sprites/monsters/registered/beast/idle-v1/sheet.png": {
    "referenceBodyHeight": 209.32258064516128,
    "gameBodyHeight": 80,
    "fieldShadow": {
      "height": 0.5,
      "kind": "ground",
      "width": 1
    }
  },
  "assets/sprites/monsters/registered/captain/attack-v1/sheet.png": {
    "referenceBodyHeight": 304,
    "battleShadow": {
      "height": 0.1,
      "opacity": 0.45,
      "width": 0.48
    }
  },
  "assets/sprites/monsters/registered/captain/idle-v1/sheet.png": {
    "referenceBodyHeight": 252,
    "fieldShadow": {
      "height": 0.24,
      "kind": "ground",
      "width": 0.48
    },
    "battleShadow": {
      "height": 0.1,
      "opacity": 0.45,
      "width": 0.48
    }
  },
  "assets/sprites/monsters/registered/captain/ready-v1/sheet.png": {
    "battleShadow": {
      "height": 0.1,
      "opacity": 0.45,
      "width": 0.48
    }
  },
  "assets/sprites/monsters/registered/captain/walk-v1/sheet.png": {
    "referenceBodyHeight": 249,
    "fieldShadow": {
      "height": 0.24,
      "kind": "ground",
      "width": 0.48
    },
    "battleShadow": {
      "height": 0.1,
      "opacity": 0.45,
      "width": 0.48
    }
  },
  "assets/sprites/monsters/standing-v1/down-left-v1/crystal-bat-idle-v1.png": {
    "referenceBodyHeight": 333,
    "gameBodyHeight": 40,
    "fieldShadow": {
      "height": 0.3,
      "kind": "air",
      "width": 0.6
    }
  },
  "assets/sprites/monsters/registered/crystal-bat/idle-v1/sheet.png": {
    "referenceBodyHeight": 105.03883495145631,
    "gameBodyHeight": 40,
    "fieldShadow": {
      "height": 0.3,
      "kind": "air",
      "width": 0.6
    }
  },
  "assets/sprites/monsters/standing-v1/down-left-v1/crystal-lizard-idle-v1.png": {
    "referenceBodyHeight": 309,
    "gameBodyHeight": 80,
    "fieldShadow": {
      "height": 0.5,
      "kind": "ground",
      "width": 1
    }
  },
  "assets/sprites/monsters/registered/crystal-lizard/idle-v1/sheet.png": {
    "referenceBodyHeight": 212.9240506329114,
    "gameBodyHeight": 80,
    "fieldShadow": {
      "height": 0.5,
      "kind": "ground",
      "width": 1
    }
  },
  "assets/sprites/monsters/standing-v1/down-left-v1/ember-hedgehog-idle-v1.png": {
    "referenceBodyHeight": 333,
    "gameBodyHeight": 40,
    "fieldShadow": {
      "height": 0.45,
      "kind": "ground",
      "width": 0.9
    }
  },
  "assets/sprites/monsters/registered/ember-hedgehog/idle-v1/sheet.png": {
    "referenceBodyHeight": 103.30470914127423,
    "gameBodyHeight": 40,
    "fieldShadow": {
      "height": 0.45,
      "kind": "ground",
      "width": 0.9
    }
  },
  "assets/sprites/monsters/registered/field-rabbit/idle-v1/sheet.png": {
    "referenceBodyHeight": 102.46564885496183,
    "gameBodyHeight": 40,
    "fieldShadow": {
      "height": 0.55,
      "kind": "ground",
      "width": 1.1
    }
  },
  "assets/sprites/monsters/registered/giant/attack-v1/sheet.png": {
    "referenceBodyHeight": 295.7294117647059,
    "gameBodyHeight": 120,
    "battleShadow": {
      "height": 0.1,
      "opacity": 0.45,
      "width": 0.48
    }
  },
  "assets/sprites/monsters/registered/giant/hurt-v1/sheet.png": {
    "battleShadow": {
      "height": 0.1,
      "opacity": 0.45,
      "width": 0.48
    }
  },
  "assets/sprites/monsters/standing-v1/down-left-v1/giant-idle-v1.png": {
    "referenceBodyHeight": 333,
    "gameBodyHeight": 120,
    "fieldShadow": {
      "height": 0.475,
      "kind": "ground",
      "width": 0.95
    }
  },
  "assets/sprites/monsters/registered/giant/idle-v1/sheet.png": {
    "referenceBodyHeight": 313.42892768079804,
    "gameBodyHeight": 120,
    "fieldShadow": {
      "height": 0.475,
      "kind": "ground",
      "width": 0.95
    }
  },
  "assets/sprites/monsters/registered/guard/attack-v1/sheet.png": {
    "referenceBodyHeight": 295,
    "battleShadow": {
      "height": 0.1,
      "opacity": 0.45,
      "width": 0.48
    }
  },
  "assets/sprites/monsters/registered/guard/idle-v1/sheet.png": {
    "referenceBodyHeight": 252,
    "fieldShadow": {
      "height": 0.24,
      "kind": "ground",
      "width": 0.48
    },
    "battleShadow": {
      "height": 0.1,
      "opacity": 0.45,
      "width": 0.48
    }
  },
  "assets/sprites/monsters/registered/guard/ready-v1/sheet.png": {
    "battleShadow": {
      "height": 0.1,
      "opacity": 0.45,
      "width": 0.48
    }
  },
  "assets/sprites/monsters/registered/guard/walk-v1/sheet.png": {
    "referenceBodyHeight": 249,
    "fieldShadow": {
      "height": 0.24,
      "kind": "ground",
      "width": 0.48
    },
    "battleShadow": {
      "height": 0.1,
      "opacity": 0.45,
      "width": 0.48
    }
  },
  "assets/sprites/monsters/registered/heavy-escort/idle-main/sheet.png": {
    "referenceBodyHeight": 252,
    "fieldShadow": {
      "height": 0.24,
      "kind": "ground",
      "width": 0.48
    }
  },
  "assets/sprites/monsters/registered/heavy-escort/walk-main/sheet.png": {
    "referenceBodyHeight": 252,
    "fieldShadow": {
      "height": 0.24,
      "kind": "ground",
      "width": 0.48
    }
  },
  "assets/sprites/monsters/registered/lantern-moth/attack-v1/sheet.png": {
    "referenceBodyHeight": 122.19166666666666,
    "gameBodyHeight": 40,
    "battleShadow": {
      "height": 0.1,
      "opacity": 0.45,
      "width": 0.48
    }
  },
  "assets/sprites/monsters/registered/lantern-moth/hurt-v1/sheet.png": {
    "battleShadow": {
      "height": 0.1,
      "opacity": 0.45,
      "width": 0.48
    }
  },
  "assets/sprites/monsters/standing-v1/down-left-v1/lantern-moth-idle-v1.png": {
    "referenceBodyHeight": 333,
    "gameBodyHeight": 40,
    "fieldShadow": {
      "height": 0.3,
      "kind": "air",
      "width": 0.6
    }
  },
  "assets/sprites/monsters/registered/lantern-moth/idle-v1/sheet.png": {
    "referenceBodyHeight": 117.93297587131367,
    "gameBodyHeight": 40,
    "fieldShadow": {
      "height": 0.3,
      "kind": "air",
      "width": 0.6
    }
  },
  "assets/sprites/monsters/registered/mist-frog/idle-v1/sheet.png": {
    "referenceBodyHeight": 103.66764705882352,
    "gameBodyHeight": 40,
    "fieldShadow": {
      "height": 0.65,
      "kind": "ground",
      "width": 1.3
    }
  },
  "assets/sprites/monsters/registered/moss-turtle/idle-v1/sheet.png": {
    "referenceBodyHeight": 103.30470914127423,
    "gameBodyHeight": 40,
    "fieldShadow": {
      "height": 0.625,
      "kind": "ground",
      "width": 1.25
    }
  },
  "assets/sprites/monsters/registered/musketeer/idle-main/sheet.png": {
    "referenceBodyHeight": 252,
    "fieldShadow": {
      "height": 0.24,
      "kind": "ground",
      "width": 0.48
    }
  },
  "assets/sprites/monsters/registered/musketeer/walk-main/sheet.png": {
    "referenceBodyHeight": 252,
    "fieldShadow": {
      "height": 0.24,
      "kind": "ground",
      "width": 0.48
    }
  },
  "assets/sprites/monsters/registered/orchard-moss-turtle/idle-v1/sheet.png": {
    "referenceBodyHeight": 209.94182825484765,
    "gameBodyHeight": 40,
    "fieldShadow": {
      "height": 0.625,
      "kind": "ground",
      "width": 1.25
    }
  },
  "assets/sprites/monsters/registered/pursuer/attack-v1/sheet.png": {
    "referenceBodyHeight": 299,
    "battleShadow": {
      "height": 0.1,
      "opacity": 0.45,
      "width": 0.48
    }
  },
  "assets/sprites/monsters/registered/pursuer/idle-v1/sheet.png": {
    "referenceBodyHeight": 252,
    "fieldShadow": {
      "height": 0.24,
      "kind": "ground",
      "width": 0.48
    },
    "battleShadow": {
      "height": 0.1,
      "opacity": 0.45,
      "width": 0.48
    }
  },
  "assets/sprites/monsters/registered/pursuer/ready-v1/sheet.png": {
    "battleShadow": {
      "height": 0.1,
      "opacity": 0.45,
      "width": 0.48
    }
  },
  "assets/sprites/monsters/registered/pursuer/walk-v1/sheet.png": {
    "referenceBodyHeight": 249,
    "fieldShadow": {
      "height": 0.24,
      "kind": "ground",
      "width": 0.48
    },
    "battleShadow": {
      "height": 0.1,
      "opacity": 0.45,
      "width": 0.48
    }
  },
  "assets/sprites/monsters/standing-v1/down-left-v1/reed-crawler-idle-v1.png": {
    "referenceBodyHeight": 310.5,
    "gameBodyHeight": 40,
    "fieldShadow": {
      "height": 0.55,
      "kind": "ground",
      "width": 1.1
    }
  },
  "assets/sprites/monsters/registered/reed-crawler/idle-v1/sheet.png": {
    "referenceBodyHeight": 103.08130081300813,
    "gameBodyHeight": 40,
    "fieldShadow": {
      "height": 0.55,
      "kind": "ground",
      "width": 1.1
    }
  },
  "assets/sprites/monsters/standing-v1/down-left-v1/ridge-boar-idle-v1.png": {
    "referenceBodyHeight": 318,
    "gameBodyHeight": 80,
    "fieldShadow": {
      "height": 0.5,
      "kind": "ground",
      "width": 1
    }
  },
  "assets/sprites/monsters/registered/ridge-boar/idle-v1/sheet.png": {
    "referenceBodyHeight": 209.32258064516128,
    "gameBodyHeight": 80,
    "fieldShadow": {
      "height": 0.5,
      "kind": "ground",
      "width": 1
    }
  },
  "assets/sprites/monsters/standing-v1/down-left-v1/sand-scorpion-idle-v1.png": {
    "referenceBodyHeight": 333,
    "gameBodyHeight": 40,
    "fieldShadow": {
      "height": 0.55,
      "kind": "ground",
      "width": 1.1
    }
  },
  "assets/sprites/monsters/registered/sand-scorpion/idle-v1/sheet.png": {
    "referenceBodyHeight": 102.97319034852546,
    "gameBodyHeight": 40,
    "fieldShadow": {
      "height": 0.55,
      "kind": "ground",
      "width": 1.1
    }
  },
  "assets/sprites/monsters/registered/serk/attack-main/sheet.png": {
    "referenceBodyHeight": 240,
    "battleShadow": {
      "height": 0.1,
      "opacity": 0.45,
      "width": 0.48
    }
  },
  "assets/sprites/monsters/registered/serk/idle-v1/sheet.png": {
    "referenceBodyHeight": 252,
    "gameBodyHeight": 80,
    "fieldShadow": {
      "height": 0.24,
      "kind": "ground",
      "width": 0.48
    },
    "battleShadow": {
      "height": 0.1,
      "opacity": 0.45,
      "width": 0.48
    }
  },
  "assets/sprites/monsters/registered/serk/walk-v1/sheet.png": {
    "referenceBodyHeight": 252,
    "gameBodyHeight": 80,
    "fieldShadow": {
      "height": 0.24,
      "kind": "ground",
      "width": 0.48
    },
    "battleShadow": {
      "height": 0.1,
      "opacity": 0.45,
      "width": 0.48
    }
  },
  "assets/sprites/monsters/registered/slime/idle-v1/sheet.png": {
    "referenceBodyHeight": 104.58878504672897,
    "gameBodyHeight": 40,
    "fieldShadow": {
      "height": 0.55,
      "kind": "ground",
      "width": 1.1
    }
  },
  "assets/sprites/monsters/standing-v1/down-left-v1/stone-crab-idle-v1.png": {
    "referenceBodyHeight": 333.75,
    "gameBodyHeight": 40,
    "fieldShadow": {
      "height": 0.575,
      "kind": "ground",
      "width": 1.15
    }
  },
  "assets/sprites/monsters/registered/stone-crab/idle-v1/sheet.png": {
    "referenceBodyHeight": 105.31788079470198,
    "gameBodyHeight": 40,
    "fieldShadow": {
      "height": 0.575,
      "kind": "ground",
      "width": 1.15
    }
  }
};

import {registerExitLabel} from './exitLabelPick';
import type Phaser from 'phaser';
import {guideLabelOutline} from '@slime/engine/town';
import {EXIT_LABEL_KIND} from './terrainContract';


const PASSIVE_MONSTER = 'passiveMonster';
const AGGRESSIVE_MONSTER = 'aggressiveMonster';
export const MONSTER_NAME_PLATE = 'monsterNamePlate';
type MapGuideLabelKind = 'exit' | 'building' | typeof PASSIVE_MONSTER | typeof AGGRESSIVE_MONSTER;

export function drawMonsterName(scene: Phaser.Scene, name: string, aggressive: boolean) {
  const kind = aggressive ? AGGRESSIVE_MONSTER : PASSIVE_MONSTER;
  return drawMapGuideLabel(scene, name, kind, 0).setData(MONSTER_NAME_PLATE, true);
}

const MAP_GUIDE_LABEL_STYLE = {
  fontSize: '15px', resolution: 4, horizontalPadding: 7, verticalPadding: 3,
  iconWidth: 10, iconGap: 4, cornerRadius: 5,
  [PASSIVE_MONSTER]: { background: 0x30261c, accent: 0xffd78a },
  [AGGRESSIVE_MONSTER]: { background: 0x401f24, accent: 0xff9683 },
  exit: { background: 0x142d2e, accent: 0x8cdecc },
  building: { background: 0x322a24, accent: 0xe7c88d },
};

/** 필드 이름표는 같은 명패 위에서 실루엣과 색으로 구분한다. */
export function drawMapGuideLabel(
  currentMapScene: Phaser.Scene, currentLabelText: string, currentLabelKind: MapGuideLabelKind,
  currentLabelBottom: number,
) {
  const currentLabelStyle = MAP_GUIDE_LABEL_STYLE;
  const currentLabelPalette = currentLabelStyle[currentLabelKind];
  const mapLabelFamily = '"Pretendard Variable"';
  const mapLabelFont = `bold ${currentLabelStyle.fontSize} ${mapLabelFamily}`;
  const loadedLabelFamily = mapLabelFamily + ', system-ui, sans-serif';
  const labelFontReady = document.fonts.check(mapLabelFont, currentLabelText);
  const currentNameText = currentMapScene.add.text(0, 0, currentLabelText, {
    fontFamily: labelFontReady ? loadedLabelFamily : 'system-ui, sans-serif', fontStyle: 'bold', fontSize: currentLabelStyle.fontSize,
    color: '#fff9e9', resolution: currentLabelStyle.resolution,
  }).setOrigin(0, 0.5);
  const currentLabelPlate = currentMapScene.add.graphics();
  const currentLabelContainer = currentMapScene.add.container(0, currentLabelBottom, [currentLabelPlate, currentNameText]);
  function layoutGuideLabel() {
    const currentLabelWidth = currentNameText.width + currentLabelStyle.iconWidth
      + currentLabelStyle.iconGap + 2 * currentLabelStyle.horizontalPadding;
    const currentLabelHeight = currentNameText.height + 2 * currentLabelStyle.verticalPadding;
    const currentLabelLeft = -currentLabelWidth / 2;
    const currentIconLeft = currentLabelLeft + currentLabelStyle.horizontalPadding;
    const outline = guideLabelOutline(currentLabelWidth, currentLabelHeight, currentLabelStyle.cornerRadius);
    currentLabelPlate.clear();
    currentLabelPlate.fillStyle(currentLabelPalette.background, 0.94)
      .fillPoints(outline, true, true)
      .lineStyle(1, currentLabelPalette.accent, 0.78)
      .strokePoints(outline, true, true)
      .lineStyle(1.5, currentLabelPalette.accent, 1);
    if (currentLabelKind !== PASSIVE_MONSTER && currentLabelKind !== AGGRESSIVE_MONSTER) {
      registerExitLabel(currentLabelPlate, currentLabelContainer, outline);
    }
    if (currentLabelKind === EXIT_LABEL_KIND) {
      currentLabelPlate.lineBetween(currentIconLeft + 3, -5, currentIconLeft + 3, 5)
        .fillStyle(currentLabelPalette.accent)
        .fillRect(currentIconLeft, -4, 7, 4)
        .fillTriangle(currentIconLeft + 7, -5, currentIconLeft + 10, -2, currentIconLeft + 7, 1);
    } else if (currentLabelKind === PASSIVE_MONSTER) {
      currentLabelPlate.fillStyle(currentLabelPalette.accent)
        .fillCircle(currentIconLeft + 5, 2, 3.5)
        .fillCircle(currentIconLeft + 1, -1.5, 1.5)
        .fillCircle(currentIconLeft + 5, -4, 1.6)
        .fillCircle(currentIconLeft + 9, -1.5, 1.5);
    } else if (currentLabelKind === AGGRESSIVE_MONSTER) {
      currentLabelPlate.fillStyle(currentLabelPalette.accent)
        .fillTriangle(currentIconLeft, -5, currentIconLeft + 5, -2, currentIconLeft + 3, 5)
        .fillTriangle(currentIconLeft + 5, -2, currentIconLeft + 10, -5, currentIconLeft + 7, 5);
    } else {
      currentLabelPlate.lineBetween(currentIconLeft, 0, currentIconLeft + 5, -5)
        .lineBetween(currentIconLeft + 5, -5, currentIconLeft + 10, 0)
        .strokeRect(currentIconLeft + 2, 0, 6, 5);
    }
    currentNameText.setX(currentIconLeft + currentLabelStyle.iconWidth + currentLabelStyle.iconGap);
    currentLabelContainer.setSize(currentLabelWidth, currentLabelHeight);
    currentLabelContainer.setY(currentLabelBottom - currentLabelHeight / 2);
  }
  layoutGuideLabel();
  function applyLoadedFont() {
    if (!currentLabelContainer.active) return;
    currentNameText.setFontFamily(loadedLabelFamily);
    layoutGuideLabel();
  }
  if (!labelFontReady) void document.fonts.load(mapLabelFont, currentLabelText).then(applyLoadedFont, () => {
    // 오프라인에서는 이미 그린 시스템 글꼴과 그 너비를 유지한다.
  });
  return currentLabelContainer;
}

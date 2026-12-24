import type Phaser from 'phaser';
import {t} from '../../i18n';
import {formatPresentationHitResult} from './actionTimeline';
import {BattleResultOverlay as EngineOverlay} from '@slime/engine/battle/battleResultOverlay';

/** 게임의 번역 키와 체력 표시 형식을 렌더러에 전달한다. */
export class BattleResultOverlay extends EngineOverlay {
  constructor(scene: Phaser.Scene, depth: number) {
    super(scene, depth, {
      parts: result => formatPresentationHitResult(result).map(part => ({
        kind: part.kind,
        value: part.kind === 'label' ? t(part.value) : part.value,
        exit: part.value === 'battle.incapacitated',
      })),
      health: (hp, maxHp) => t('battle.healthAlly', {hp, maxHp}),
    });
  }
}

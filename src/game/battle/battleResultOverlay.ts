import type Phaser from 'phaser';
import {t} from '../../i18n';
import {formatPresentationHitResult, samplePresentationResultTransition, type PresentationHitResult} from './actionTimeline';

const RESULT_TEXT_STYLE = {
  numberSize:20, labelSize:14, gap:4, stroke:2, rise:8,
  damage:'#fff3d2', healing:'#bcffdc', label:'#ffffff', outline:'#07131b',
} as const;

type VisibleResultRow = {
  object:Phaser.GameObjects.Container; started:number; left:number; bottom:number;
  width:number; height:number; rise:number;
};

/** 글자의 수명은 액션 배속·객체 수명과 독립적이다. 좌표는 최초 표시 시의 화면 픽셀로 보관한다. */
export class BattleResultOverlay {
  private visibleResultRows = new Map<Phaser.GameObjects.GameObject, VisibleResultRow>();

  constructor(private scene:Phaser.Scene, private depth:number) {}

  owns(object:Phaser.GameObjects.GameObject) { return this.visibleResultRows.has(object); }

  show(result:PresentationHitResult, worldX:number, worldY:number, timestamp:number) {
    const parts = formatPresentationHitResult(result);
    if (!parts.length) return;
    const camera = this.scene.cameras.main;
    const origin = camera.getWorldPoint(0, 0);
    const style = RESULT_TEXT_STYLE;
    const object = this.scene.add.container().setDepth(this.depth).setAlpha(0);
    let width = 0, height = 0;
    for (const part of parts) {
      const label = part.kind === 'label';
      const text = this.scene.add.text(width, 0, label ? t(part.value) : part.value, {
        fontFamily:'sans-serif', fontSize:(label ? style.labelSize : style.numberSize) + 'px',
        fontStyle:label ? 'normal' : 'bold', color:style[part.kind],
        stroke:style.outline, strokeThickness:style.stroke,
      }).setOrigin(0, 1).setResolution(Math.max(1, window.devicePixelRatio));
      object.add(text);
      width += text.width + style.gap;
      height = Math.max(height, text.height);
    }
    width -= style.gap;
    const left = Math.max(0, Math.min(camera.width - width, (worldX - origin.x) * camera.zoom - width / 2));
    const rise = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : style.rise;
    const minBottom = height + rise;
    const preferred = Math.max(minBottom, Math.min(camera.height, (worldY - origin.y) * camera.zoom));
    const occupied = [...this.visibleResultRows.values()].filter(row => left < row.left + row.width && left + width > row.left);
    // 머리 위를 먼저 사용하고 위쪽 경계에서는 아래쪽의 빈 줄을 찾는다.
    const candidates = [preferred, ...occupied.map(row => row.bottom - row.height - row.rise - style.gap).sort((a,b)=>b-a),
      ...occupied.map(row => row.bottom + minBottom + style.gap).sort((a,b)=>a-b)];
    const bottom = candidates.find(y => y >= minBottom && y <= camera.height &&
      occupied.every(row => y <= row.bottom - row.height - row.rise - style.gap || y - minBottom >= row.bottom + style.gap)) ?? preferred;
    this.visibleResultRows.set(object, {object, started:timestamp, left, bottom, width, height, rise});
  }

  update(timestamp:number) {
    const camera = this.scene.cameras.main;
    for (const row of this.visibleResultRows.values()) {
      const {alpha, riseProgress} = samplePresentationResultTransition(timestamp - row.started);
      if (riseProgress === 1) {
        row.object.destroy();
        this.visibleResultRows.delete(row.object);
        continue;
      }
      const position = camera.getWorldPoint(row.left, row.bottom - row.rise * riseProgress);
      row.object.setPosition(position.x, position.y).setScale(1 / camera.zoom).setAlpha(alpha);
    }
  }

  clear() {
    for (const row of this.visibleResultRows.values()) row.object.destroy();
    this.visibleResultRows.clear();
  }
}

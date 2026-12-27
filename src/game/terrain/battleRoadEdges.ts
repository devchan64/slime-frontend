import type Phaser from 'phaser';
import type {Battlefield, Position} from '../../client/types';
import {FIELD_TERRAIN_KIND} from './terrainContract';


// 평지 두 재질만 사용하는 시범 필드. 다른 지형이나 단차가 추가되면 원래 면을 유지한다.
const pilotFields = new Set(['mist-lake-field-11', 'dry-creek-field-4']);

export function battleRoadEdges(field: Battlefield, toView: (cell: Position) => Position) {
  if (!pilotFields.has(field.id) || !field.cells || field.cells.length !== field.columns * field.rows ||
      field.groundDecals?.length || field.ramps?.length || field.elevationTiles?.length ||
      field.elevations?.some(row => row.some(height => height !== 0))) return;

  const key = ({column, row}: Position) => column + ',' + row;
  const overrides = new Map(field.groundOverrides?.map(item => [key(item.position), item.textureKey]));
  const roads = new Set<string>();
  let background = '';
  let maxX = 0, maxY = 0;
  for (const cell of field.cells) {
    const view = toView(cell);
    maxX = Math.max(maxX, view.column);
    maxY = Math.max(maxY, view.row);
    const material = overrides.get(key(cell)) ?? cell.terrain;
    if (material === FIELD_TERRAIN_KIND.dirtRoad) roads.add(key(view));
    else if ((material === FIELD_TERRAIN_KIND.grass || material === FIELD_TERRAIN_KIND.drySoilBranches) && (!background || background === material)) background = material;
    else return;
  }
  if (!background || !roads.size) return;

  // 화면 UV 순서로 3×3 이웃을 읽고 맵 밖에는 끝 칸을 연장한다.
  return (column: number, row: number) => {
    let mask = 0;
    for (let y = -1; y <= 1; y++) {
      for (let x = -1; x <= 1; x++) {
        const position = {column: Math.max(0, Math.min(maxX, column+x)), row: Math.max(0, Math.min(maxY, row+y))};
        if (roads.has(key(position))) mask |= 1 << (4 + 3*y + x);
      }
    }
    if (mask && mask !== 511) return {mask, background: 'terrain-source-' + background};
  };
}

// 이차 B-스플라인으로 인접 면의 끝값과 기울기를 맞춘다.
function blendRow(bits: number, x: number) {
  const left = .5 * (1-x)**2, right = .5 * x*x;
  return (bits & 1)*left + ((bits >> 1) & 1)*(1-left-right) + ((bits >> 2) & 1)*right;
}

export function roadCoverage(mask: number, x: number, y: number) {
  const top = .5 * (1-y)**2, bottom = .5 * y*y;
  return top*blendRow(mask,x) + (1-top-bottom)*blendRow(mask >> 3,x) + bottom*blendRow(mask >> 6,x);
}

export function composeBattleRoad(scene: Phaser.Scene, {mask, background}: {mask:number; background:string}) {
  const key = 'battle-road-edge-' + background + '-' + mask;
  if (scene.textures.exists(key)) return key;
  const size = 128;
  const texture = scene.textures.createCanvas(key, size, size);
  if (!texture) throw new Error('흙길 경계 합성 실패');
  const context = texture.context;
  const image = context.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const density = roadCoverage(mask, (x+.5)/size, (y+.5)/size);
      const t = Math.max(0, Math.min(1, (density-.32)/.36));
      image.data[(y*size+x)*4+3] = 255*t*t*(3-2*t);
    }
  }
  context.putImageData(image,0,0);
  context.save();
  context.globalCompositeOperation = 'source-in';
  context.drawImage(scene.textures.get('terrain-source-dirt-road').getSourceImage() as HTMLImageElement,0,0,size,size);
  context.globalCompositeOperation = 'destination-over';
  context.drawImage(scene.textures.get(background).getSourceImage() as HTMLImageElement,0,0,size,size);
  context.restore();
  texture.refresh();
  return key;
}

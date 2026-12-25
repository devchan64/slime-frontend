import type {Battlefield} from '../client/types';
import {useTranslation} from '../i18n';
import {depotBattleName} from './depotLocation';

type Tile = NonNullable<Battlefield['cells']>[number]['terrain'];
const MEADOW = ['grass','dew','flowers','road'] as const;
const terrainSymbols = {
  grass: {icon:'⋎', label:'field.grass'},
  dew: {icon:'≈', label:'field.dew'},
  flowers: {icon:'✿', label:'field.flowers'},
  road: {icon:'─', label:'field.road'},
  'dry-soil-branches': {icon:'⌁', label:'field.terrainDrySoilBranches'},
  'water': {icon:'≈', label:'field.terrainWater'},
  'shallow-water': {icon:'∼', label:'field.terrainShallowWater'},
  'deep-water': {icon:'≋', label:'field.terrainDeepWater'},
  'cactus': {icon:'♧', label:'field.terrainCactus'},
  'ash': {icon:'∙', label:'field.terrainAsh'},
  'boulder': {icon:'◆', label:'field.terrainBoulder'},
  'gravel': {icon:'∴', label:'field.terrainGravel'},
  'leaf-litter': {icon:'⌁', label:'field.terrainLeafLitter'},
  'moss': {icon:'∷', label:'field.terrainMoss'},
  'mud': {icon:'∿', label:'field.terrainMud'},
  'paving': {icon:'▦', label:'field.terrainPaving'},
  'reed-bed': {icon:'〃', label:'field.terrainReedBed'},
  'stone': {icon:'◇', label:'field.terrainStone'},
  'wall': {icon:'▥', label:'field.terrainWall'},
  'wind-swept-grass': {icon:'≋', label:'field.terrainWindSweptGrass'},
  'upland-grass-earth': {icon:'⋎', label:'field.terrainUplandGrassEarth'},
  'upland-rock-grass': {icon:'△', label:'field.terrainUplandRockGrass'},
  'golden-grain-field': {icon:'〃', label:'field.terrainGoldenGrainField'},
  'tilled-furrows': {icon:'≡', label:'field.terrainTilledFurrows'},
  'farm-embankment': {icon:'═', label:'field.terrainFarmEmbankment'},
  'fallen-orchard-fruit': {icon:'●', label:'field.terrainFallenOrchardFruit'},
  'dirt-road': {icon:'─', label:'field.terrainDirtRoad'},
  'stone-road': {icon:'═', label:'field.terrainStoneRoad'},
  'fractured-bedrock': {icon:'⌁', label:'field.terrainFracturedBedrock'},
  'angular-quarry-scree': {icon:'△', label:'field.terrainAngularQuarryScree'},
  'rock': {icon:'▲', label:'field.terrainRock'},
  'thicket': {icon:'♧', label:'field.terrainThicket'},
} satisfies Record<Tile,{icon:string; label:string}>;

function knownTile(kind:string):kind is Tile {
  return Object.hasOwn(terrainSymbols,kind);
}

// 실제 전장에 칠해진 타일을 우선한다. 지형 정보가 없는 전장에는 조작 안내만 남긴다.
export function legendTiles(field?:Battlefield):readonly Tile[] {
  if (!field) return MEADOW;
  const kinds = field.cells?.length
    ? field.cells.map(cell => cell.terrain)
    : field.environment?.terrainPalette ?? [];
  return [...new Set(kinds.filter(knownTile))];
}

export function TerrainLegend({storySceneId,field}:{storySceneId?:string;field?:Battlefield} = {}) {
  const { t } = useTranslation();
  const room = depotBattleName(storySceneId);
  if (room) return <div class="terrain-legend" aria-label={t('field.legend')}>
    <span>{t(room)}</span>
    <small>{t('battle.depotFloorHelp')}</small>
  </div>;
  return <div class="terrain-legend" aria-label={t('field.legend')}>
    {legendTiles(field).map(kind => {
      const {icon,label} = terrainSymbols[kind];
      return <span key={kind}><b class={`legend-${kind}`} aria-hidden="true">{icon}</b>{t(label)}</span>;
    })}
    <small>{t('field.guidance')}</small>
  </div>;
}

import wallAssetPaths from './wall.asset-list.yaml';
import terrainAssetPaths from "./terrain.asset-list.yaml";
const {
  brineBankRoadSheetSource,
  brineBankGravelSparseSheetSource,
  brineBankShallowWaterSource,
  brineBankGravelWideSheetSource,
  brineBankGravelSheetASource,
  brineBankGravelSheetBSource,
  brineBankSalineGravelVariantSource,
  brineBankSalineGravelSource,
  pebbleSubmergedRoundedSource,
  pebbleNaturalRoundedSource,
  pebbleCoarse2Source,
  pebbleCoarse1Source,
  pebbleCoarse0Source,
  pebbleLakeBlueSource,
  saltFlatCalmBrineSource,
  saltFlatMixedSoilSource,
  saltFlatCrustV2Source,
  mistLakeDeepWaterSource,
  mistLakeSilverCalmWaterSource,
  dryCreekErodedSandSource,
  reedCrossingCalmWaterSource,
  silverMarshMuddyGrassSource,
  pebbleLakeCalmSource,
  pebbleLakeClearSource,
  pebbleLakeShallowSource,
  pebbleSandBaseSource,
  pebbleSandSparseSource,
  pebbleSandMediumSource,
  pebbleSandScatteredSource,
  angularQuarryScreeSource,
  fracturedBedrockTileSource,
  uplandRockGrassSource,
  uplandGrassEarthSource,
  windSweptGrassSource,
  fallenOrchardFruitSource,
  farmEmbankmentTileSource,
  tilledFurrowTileSource,
  grainFieldTileSource,
  stonewarmPebbleGroundSource,
  stonewarmExposedGroundSource,
  stonewarmGranitePavingSource,
  marshReedClumpsSource,
  reedhavenDryEmbankmentSource,
  iseulonCourtyardTileSource,
  rampTreadPatternSource,
  battleRockTypeASource,
  battleRockTypeBSource,
  battleRockTypeCSource,
  battleTreeStumpSource,
  meadowFlowerTileSource,
  ochrePebbleRoadSource,
  drySoilBranchesSource,
  deepWaterTileSource,
  shallowWaterTileSource,
  stoneSlabRoadSource,
  packedDirtRoadSource,
  extendedAshSource,
  extendedBoulderSource,
  extendedGravelSource,
  extendedLeafLitterSource,
  extendedMossSource,
  extendedMudSource,
  iseulonLimestoneRoadSource,
  reedhavenDirtRoadSource,
  stonewarmGravelPavingSource,
  stonewarmMarblePavingSource,
  extendedReedBedSource,
  extendedStoneSource,
  cliffWallPatternSource,
  grassTileImageSource,
  dew,
  road,
  flowers
} = terrainAssetPaths;
import Phaser from "phaser";
import { BASE_FIELD_TERRAIN_KINDS, TEXTURE_SIZE } from "./meadow";
import { validateTerrainSourceDimensions } from "@slime/engine/camera/renderMetrics";
import { ROAD_TILE_COUNT, roadFrame } from "./roadTiles";
import {FIELD_TERRAIN_KIND, TERRAIN_MAP_ID} from './terrainContract';


export const TERRAIN_ATLAS = "meadow-terrain";
export const RAMP_TREAD_TEXTURE = "ramp-tread-surface-v1";
export const CLIFF_WALL_TEXTURE = "dew-meadow-cliff-face-v1";
export const STONEWARM_PAVING_FRAME = "stonewarm-paving";
export const STONEWARM_MARBLE_PAVING_FRAME = "stonewarm-marble-paving";
export const ISEULON_GRASS_FRAME = "iseulon-grass-mud-frame";
export const REEDHAVEN_DIRT_ROAD_FRAME = "reedhaven-dirt-road";
// 이슬 지면은 통행 가능한 풀밭이며 수면 텍스처를 사용하지 않는다.
// 서버의 wall 지형도 현재 절벽 재질로 표시하며 이동 불가 코드 자체는 유지한다.
const SOURCES = { "dry-soil-branches": drySoilBranchesSource, "deep-water": deepWaterTileSource, "shallow-water": shallowWaterTileSource, cactus: extendedBoulderSource, grass: grassTileImageSource, dew, road, flowers, water: shallowWaterTileSource, "ash": extendedAshSource, "boulder": extendedBoulderSource, "gravel": extendedGravelSource, "leaf-litter": extendedLeafLitterSource, "moss": extendedMossSource, "mud": extendedMudSource, "paving": iseulonLimestoneRoadSource, "reed-bed": extendedReedBedSource, "stone": extendedStoneSource, "wall": cliffWallPatternSource };
const SOURCE_KINDS = BASE_FIELD_TERRAIN_KINDS;
const SPECIAL_TERRAIN_SOURCES = [
  { frame: "saltford-calcareous-earth-v1", source: terrainAssetPaths.saltfordCalcareousEarthSource },
  { frame: "saltford-cream-paving-v1", source: terrainAssetPaths.saltfordCreamPavingSource },
  { frame: "brine-bank-road-sheet-v1", source: brineBankRoadSheetSource },
  { frame: "brine-bank-gravel-sparse-sheet-v1", source: brineBankGravelSparseSheetSource },
  { frame: "brine-bank-shallow-water-v1", source: brineBankShallowWaterSource },
  { frame: "brine-bank-gravel-wide-sheet-v1", source: brineBankGravelWideSheetSource },
  { frame: "brine-bank-gravel-sheet-a-v1", source: brineBankGravelSheetASource },
  { frame: "brine-bank-gravel-sheet-b-v1", source: brineBankGravelSheetBSource },
  { frame: "brine-bank-saline-gravel-variant-v1", source: brineBankSalineGravelVariantSource },
  { frame: "brine-bank-saline-gravel-v1", source: brineBankSalineGravelSource },
  { frame: "pebble-submerged-rounded-v1", source: pebbleSubmergedRoundedSource },
  { frame: "pebble-natural-rounded-v1", source: pebbleNaturalRoundedSource },
  { frame: "pebble-coarse-2-v1", source: pebbleCoarse2Source },
  { frame: "pebble-coarse-1-v1", source: pebbleCoarse1Source },
  { frame: "pebble-coarse-0-v1", source: pebbleCoarse0Source },
  { frame: "pebble-lake-blue-v1", source: pebbleLakeBlueSource },
  { frame: "salt-flat-calm-brine-v1", source: saltFlatCalmBrineSource },
  { frame: "salt-flat-mixed-soil-v1", source: saltFlatMixedSoilSource },
  { frame: "salt-flat-crust-v2", source: saltFlatCrustV2Source },
  { frame: "mist-lake-deep-water-v1", source: mistLakeDeepWaterSource },
  { frame: "mist-lake-silver-water-v2", source: mistLakeSilverCalmWaterSource },
  { frame: "dry-creek-eroded-sand-v1", source: dryCreekErodedSandSource },
  { frame: "reed-crossing-calm-water-v1", source: reedCrossingCalmWaterSource },
  { frame: "silver-marsh-muddy-grass-v1", source: silverMarshMuddyGrassSource },
  { frame: "pebble-lake-calm-v1", source: pebbleLakeCalmSource },
  { frame: "pebble-lake-clear-v1", source: pebbleLakeClearSource },
  { frame: "pebble-lake-shallow-v1", source: pebbleLakeShallowSource },
  { frame: "pebble-sand-base-v1", source: pebbleSandBaseSource },
  { frame: "pebble-sand-sparse-v1", source: pebbleSandSparseSource },
  { frame: "pebble-sand-medium-v1", source: pebbleSandMediumSource },
  { frame: "pebble-sand-scattered-v1", source: pebbleSandScatteredSource },
  { frame: "angular-quarry-scree-v1", source: angularQuarryScreeSource },
  { frame: "fractured-bedrock-v1", source: fracturedBedrockTileSource },
  { frame: "upland-rock-grass-v1", source: uplandRockGrassSource },
  { frame: "upland-grass-earth-v1", source: uplandGrassEarthSource },
  { frame: "wind-swept-grass-v1", source: windSweptGrassSource },
  { frame: "fallen-orchard-fruit-v1", source: fallenOrchardFruitSource },
  { frame: "farm-embankment-v1", source: farmEmbankmentTileSource },
  { frame: "tilled-furrows-v1", source: tilledFurrowTileSource },
  { frame: "golden-grain-field-v1", source: grainFieldTileSource },
  { frame: "iseulon-courtyard-paving", source: iseulonCourtyardTileSource },
  { frame: "battle-rock-a", source: battleRockTypeASource },
  { frame: "battle-rock-b", source: battleRockTypeBSource },
  { frame: "battle-rock-c", source: battleRockTypeCSource },
  { frame: "battle-thicket", source: battleTreeStumpSource },
  { frame: "meadow-flowers", source: meadowFlowerTileSource },
  { frame: "meadow-road", source: ochrePebbleRoadSource },
  { frame: ISEULON_GRASS_FRAME, source: grassTileImageSource },
  { frame: REEDHAVEN_DIRT_ROAD_FRAME, source: reedhavenDirtRoadSource },
  { frame: "marsh-reed-clumps", source: marshReedClumpsSource },
  { frame: "reedhaven-dry-embankment", source: reedhavenDryEmbankmentSource },
  { frame: STONEWARM_PAVING_FRAME, source: stonewarmGravelPavingSource },
  { frame: "stonewarm-exposed-ground", source: stonewarmExposedGroundSource },
  { frame: "stonewarm-pebble-ground", source: stonewarmPebbleGroundSource },
  { frame: "stonewarm-granite-paving", source: stonewarmGranitePavingSource },
  { frame: STONEWARM_MARBLE_PAVING_FRAME, source: stonewarmMarblePavingSource },
];
const TRANSPARENT_TERRAIN_KINDS = new Set<string>(["boulder"]);
const FRAME_W = TEXTURE_SIZE;
const FRAME_H = TEXTURE_SIZE / 2;
const FRAME_PADDING = 2;
const FRAME_STRIDE = FRAME_W + FRAME_PADDING * 2;
const ATLAS_COLUMNS = 8;
const RAW_GROUND_ONLY_FRAMES = new Set(["brine-bank-gravel-wide-sheet-v1", "salt-flat-calm-brine-v1", "salt-flat-mixed-soil-v1", "salt-flat-crust-v2", "mist-lake-deep-water-v1", "mist-lake-silver-water-v2", "dry-creek-eroded-sand-v1", "reed-crossing-calm-water-v1"]);
const FRAME_COUNT = SOURCE_KINDS.length + SPECIAL_TERRAIN_SOURCES.length + ROAD_TILE_COUNT * 4;
const framePosition = (index: number) => ({ x: (index % ATLAS_COLUMNS) * FRAME_STRIDE + FRAME_PADDING,
  y: Math.floor(index / ATLAS_COLUMNS) * (FRAME_H + FRAME_PADDING * 2) + FRAME_PADDING });
const ROAD_SHAPE = { inset: TEXTURE_SIZE * .08, radius: TEXTURE_SIZE * .2, half: TEXTURE_SIZE / 2 };
const FLOWER_BLEND = { center: TEXTURE_SIZE / 2, radius: TEXTURE_SIZE * .64, innerStop: .8 };

function readValidatedTileSource(currentPhaserScene: Phaser.Scene, currentSourceKey: string) {
  const currentSourceImage = currentPhaserScene.textures.get(currentSourceKey).getSourceImage() as HTMLImageElement;
  validateTerrainSourceDimensions(currentSourceKey, currentSourceImage.width, currentSourceImage.height);
  return currentSourceImage;
}

// 연결된 변은 타일 끝까지 흙으로 채우고, 끊긴 변과 모서리에는 풀밭을 남긴다.
function clipRoad(ctx: CanvasRenderingContext2D, mask: number) {
  const { inset, radius, half } = ROAD_SHAPE;
  const width = TEXTURE_SIZE - inset * 2;
  ctx.beginPath();
  ctx.roundRect(inset, inset, width, width, radius);
  if (mask & 1) ctx.rect(inset, 0, width, half);
  if (mask & 2) ctx.rect(half, inset, half, width);
  if (mask & 4) ctx.rect(inset, half, width, half);
  if (mask & 8) ctx.rect(0, inset, half, width);
  if ((mask & 3) === 3) ctx.rect(half, 0, half, half);
  if ((mask & 6) === 6) ctx.rect(half, half, half, half);
  if ((mask & 12) === 12) ctx.rect(0, half, half, half);
  if ((mask & 9) === 9) ctx.rect(0, 0, half, half);
  ctx.clip();
}

export function preloadTerrain(scene: Phaser.Scene) {
  for(const [currentWallName,currentWallSource] of Object.entries(wallAssetPaths))scene.load.image(currentWallName.replaceAll("_","-"),currentWallSource);
  scene.load.image("terrain-source-dirt-road", packedDirtRoadSource);
  scene.load.image("terrain-source-stone-road", stoneSlabRoadSource);
  for(const [currentDecalKey,currentDecalSource] of Object.entries({ 'pebble-submerged-stones-v1':terrainAssetPaths.pebbleSubmergedStonesSource,'boar-hoof-pair-v1':terrainAssetPaths.boarHoofPairSource,'boar-hoof-trail-v1':terrainAssetPaths.boarHoofTrailSource,'boar-hoof-worn-v1':terrainAssetPaths.boarHoofWornSource }))scene.load.image(currentDecalKey,currentDecalSource);
  for (const kind of SOURCE_KINDS) scene.load.image(`terrain-source-${kind}`, SOURCES[kind]);
  for (const specialSourceRecord of SPECIAL_TERRAIN_SOURCES) scene.load.image(`terrain-source-${specialSourceRecord.frame}`, specialSourceRecord.source);
  scene.load.image(RAMP_TREAD_TEXTURE, rampTreadPatternSource);
  scene.load.image(CLIFF_WALL_TEXTURE, cliffWallPatternSource);
}

export function resolveGrassFrameForMap(currentMapIdentifier: string) {
  return currentMapIdentifier === TERRAIN_MAP_ID.iseulon ? ISEULON_GRASS_FRAME : "grass";
}

/** 도시 돌둑의 표시와 리소스 수집이 같은 벽면을 사용한다. */
export function resolveCityCliffTexture(currentMapIdentifier:string):string {
 return currentMapIdentifier===TERRAIN_MAP_ID.saltford?'saltford-ashlar-wall-v1':CLIFF_WALL_TEXTURE;
}

export function resolvePavingFrameForMap(currentMapIdentifier: string) {
  if (currentMapIdentifier === TERRAIN_MAP_ID.iseulon) return "iseulon-courtyard-paving";
  if (currentMapIdentifier === TERRAIN_MAP_ID.stonewarm) return "iseulon-courtyard-paving";
  if (currentMapIdentifier === TERRAIN_MAP_ID.saltford) return "saltford-cream-paving-v1";
  if (currentMapIdentifier === TERRAIN_MAP_ID.reedhaven) return "stonewarm-granite-paving";
  if (currentMapIdentifier === TERRAIN_MAP_ID.grainstead) return "pebble-sand-base-v1";
  return "paving";
}

// 투명 여백을 둔 단일 아틀라스로 구성해 타일 간 텍스처 번짐을 방지한다.
export function createTerrainAtlas(scene: Phaser.Scene, currentSelectedKeys?:ReadonlySet<string>) {
  const shouldCreateTexture=(currentTextureKey:string)=>!currentSelectedKeys||currentSelectedKeys.has(currentTextureKey);
  if (scene.textures.exists(TERRAIN_ATLAS)) return;
  const atlas = scene.textures.createCanvas(TERRAIN_ATLAS,
    FRAME_STRIDE * ATLAS_COLUMNS, (FRAME_H + FRAME_PADDING * 2) * Math.ceil(FRAME_COUNT / ATLAS_COLUMNS));
  if (!atlas) throw new Error("초원 타일 아틀라스를 만들 수 없습니다.");
  const ctx = atlas.getContext();
  const grassSource = readValidatedTileSource(scene, "terrain-source-grass");
  if(shouldCreateTexture(CLIFF_WALL_TEXTURE))readValidatedTileSource(scene, CLIFF_WALL_TEXTURE);
  const flowerPatch = document.createElement("canvas");
  flowerPatch.width = flowerPatch.height = TEXTURE_SIZE;
  const flowerContext = flowerPatch.getContext("2d");
  if (!flowerContext) throw new Error("꽃밭 경계 합성 캔버스를 만들 수 없습니다.");
  if(shouldCreateTexture("terrain-source-flowers"))flowerContext.drawImage(scene.textures.get("terrain-source-flowers").getSourceImage() as HTMLImageElement,
    0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  flowerContext.globalCompositeOperation = "destination-in";
  const { center, radius, innerStop } = FLOWER_BLEND;
  const fade = flowerContext.createRadialGradient(center, center, 0, center, center, radius);
  fade.addColorStop(innerStop, "#fff");
  fade.addColorStop(1, "#ffffff00");
  flowerContext.fillStyle = fade;
  flowerContext.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  SOURCE_KINDS.forEach((kind, index) => {
    const sourceKey = `terrain-source-${kind}`;
    if(!shouldCreateTexture(sourceKey))return;
    if (!scene.textures.exists(sourceKey)) throw new Error(`초원 타일 누락: ${kind}`);
    const source = readValidatedTileSource(scene, sourceKey);
    const { x, y } = framePosition(index);
    ctx.save();
    ctx.translate(x + FRAME_W / 2, y);
    ctx.transform(FRAME_W / (2 * TEXTURE_SIZE), FRAME_H / (2 * TEXTURE_SIZE),
      -FRAME_W / (2 * TEXTURE_SIZE), FRAME_H / (2 * TEXTURE_SIZE), 0, 0);
    if (kind === FIELD_TERRAIN_KIND.flowers) {
      ctx.drawImage(grassSource, 0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
      ctx.drawImage(flowerPatch, 0, 0);
    } else {
      if (TRANSPARENT_TERRAIN_KINDS.has(kind)) ctx.drawImage(grassSource, 0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
      ctx.drawImage(source, 0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
    }
    ctx.restore();
    atlas.add(kind, 0, x, y, FRAME_W, FRAME_H);
  });
  SPECIAL_TERRAIN_SOURCES.forEach((specialSourceRecord, specialSourceIndex) => {
    // 대형 시트와 지면 오버라이드는 원본 텍스처로 사용하며 단일 타일 아틀라스에 넣지 않는다.
    if(RAW_GROUND_ONLY_FRAMES.has(specialSourceRecord.frame))return;
    if(!shouldCreateTexture(`terrain-source-${specialSourceRecord.frame}`))return;
    const source = readValidatedTileSource(scene, `terrain-source-${specialSourceRecord.frame}`);
    const { x, y } = framePosition(SOURCE_KINDS.length + specialSourceIndex);
    ctx.save();
    ctx.translate(x + FRAME_W / 2, y);
    ctx.transform(FRAME_W / (2 * TEXTURE_SIZE), FRAME_H / (2 * TEXTURE_SIZE),
      -FRAME_W / (2 * TEXTURE_SIZE), FRAME_H / (2 * TEXTURE_SIZE), 0, 0);
    ctx.drawImage(source, 0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
    ctx.restore();
    atlas.add(specialSourceRecord.frame, 0, x, y, FRAME_W, FRAME_H);
  });
  for (const [surfaceIndex, surface] of ["road", "water", "dirt-road", "stone-road"].entries()) {
    if(!shouldCreateTexture(`terrain-source-${surface}`))continue;
    const surfaceSource = (surface === FIELD_TERRAIN_KIND.dirtRoad || surface === FIELD_TERRAIN_KIND.stoneRoad)
      ? scene.textures.get(`terrain-source-${surface}`).getSourceImage() as HTMLImageElement
      : readValidatedTileSource(scene, `terrain-source-${surface}`);
    for (let mask = 0; mask < ROAD_TILE_COUNT; mask++) {
      const { x, y } = framePosition(SOURCE_KINDS.length + SPECIAL_TERRAIN_SOURCES.length + surfaceIndex * ROAD_TILE_COUNT + mask);
      ctx.save();
      ctx.translate(x + FRAME_W / 2, y);
      ctx.transform(FRAME_W / (2 * TEXTURE_SIZE), FRAME_H / (2 * TEXTURE_SIZE),
        -FRAME_W / (2 * TEXTURE_SIZE), FRAME_H / (2 * TEXTURE_SIZE), 0, 0);
      if (surface !== FIELD_TERRAIN_KIND.water) {
        ctx.drawImage(grassSource, 0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
        clipRoad(ctx, mask);
      }
      ctx.drawImage(surfaceSource, 0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
      ctx.restore();
      atlas.add(surface === FIELD_TERRAIN_KIND.road ? roadFrame(mask) : `${surface}-${mask}`, 0, x, y, FRAME_W, FRAME_H);
    }
  }
  atlas.refresh();
}

export function resolveReedFrameForMap(currentMapIdentifier: string) {
  return currentMapIdentifier === TERRAIN_MAP_ID.reedhaven ? "marsh-reed-clumps" : "reed-bed";
}

export function resolveTownGroundFrame(currentMapIdentifier: string,currentTerrainName: string) {
 if(currentMapIdentifier===TERRAIN_MAP_ID.grainstead && ["dry-soil-branches","gravel","stone"].includes(currentTerrainName))return "pebble-sand-base-v1";
 if(currentMapIdentifier===TERRAIN_MAP_ID.saltford)return ({gravel:"saltford-calcareous-earth-v1",stone:"salt-flat-crust-v2",water:"salt-flat-calm-brine-v1","dry-soil-branches":"saltford-calcareous-earth-v1"} as Record<string,string>)[currentTerrainName]??currentTerrainName;
 if(currentMapIdentifier!==TERRAIN_MAP_ID.stonewarm)return currentTerrainName;
 return ({gravel:"stonewarm-exposed-ground",stone:"stonewarm-pebble-ground","dry-soil-branches":"reedhaven-dry-embankment"} as Record<string,string>)[currentTerrainName]??currentTerrainName;
}

export function resolveMapGroundFrame(currentTerrainName: string, currentMapIdentifier: string) {
  switch (currentTerrainName) {
    case FIELD_TERRAIN_KIND.grass: return resolveGrassFrameForMap(currentMapIdentifier);
    case FIELD_TERRAIN_KIND.paving: return resolvePavingFrameForMap(currentMapIdentifier);
    case FIELD_TERRAIN_KIND.reedBed: return resolveReedFrameForMap(currentMapIdentifier);
    default: return resolveTownGroundFrame(currentMapIdentifier, currentTerrainName);
  }
}

import {waterSurface,WATER_BLEND_WIDTH} from './cityDetails';
import {isWaterTerrainKind,FIELD_TERRAIN_KIND,TERRAIN_SOURCE_PREFIX} from './terrainContract';
import {fieldTransition} from './fieldTransitions';
import type {SurfaceRecord} from '../../../packages/field-surface/field-surface.mjs';
import {composeGroundDecalTexture,type GroundDecalRecord} from './groundDecals';
import fieldMaterialFrames from './field-material-frames.yaml';
/** 게임·워크플로의 필드 재질 선택과 연결 텍스처 계약. */
import type Phaser from 'phaser';
import type {Position} from '../../client/types';
import {resolveFieldGroundMaterial} from '../../../packages/field-renderer/field-renderer.mjs';
import {resolveCityCliffTexture,resolveMapGroundFrame,CLIFF_WALL_TEXTURE,RAMP_TREAD_TEXTURE} from './textures';
export {TERRAIN_SOURCE_PREFIX} from './terrainContract';
const BOULDER_TERRAIN = 'boulder';
const GRASS_UNDERLAY = 'terrain-source-grass';
const BRINE_GRAVEL_SHEET_KEYS=new Set(['brine-bank-gravel-wide-sheet-v1','brine-bank-gravel-sparse-sheet-v1','brine-bank-gravel-sheet-a-v1','brine-bank-gravel-sheet-b-v1','brine-bank-road-sheet-v1']);
const BRINE_GRAVEL_WIDE_SHEET_KEY='brine-bank-gravel-wide-sheet-v1';
const BRINE_GRAVEL_WIDE_GRID_SIZE=8;
const BRINE_GRAVEL_WIDE_PIXEL_SIZE=1024;
const BRINE_GRAVEL_SHEET_GRID_SIZE=4;
const BRINE_GRAVEL_SHEET_PIXEL_SIZE=512;
const BRINE_GRAVEL_CELL_PIXEL_SIZE=BRINE_GRAVEL_SHEET_PIXEL_SIZE/BRINE_GRAVEL_SHEET_GRID_SIZE;

const PEBBLE_GROUND_VARIANT_KEYS=new Set(['pebble-natural-rounded-v1','pebble-sand-sparse-v1','pebble-sand-medium-v1','pebble-sand-scattered-v1']);
const GROUND_VARIANT_QUARTER_TURN=Math.PI/2;
const PEBBLE_VARIANT_COLUMN_FACTOR=73856093;
const PEBBLE_VARIANT_ROW_FACTOR=19349663;
const PEBBLE_VARIANT_HASH_SHIFT=8;
const PEBBLE_VARIANT_DIRECTION_COUNT=4;

/** 시트 한 장의 영역을 맵 좌표에 맞춰 읽고 셀 이미지는 한 번만 생성한다. */
export function resolveBrineGravelSheetTexture(currentGameScene:Phaser.Scene,currentSourceTexture:string,currentCellPosition:Position):string{
 if(!BRINE_GRAVEL_SHEET_KEYS.has(currentSourceTexture))return currentSourceTexture;
 const currentWideSheet=currentSourceTexture===BRINE_GRAVEL_WIDE_SHEET_KEY;
 const currentGridSize=currentWideSheet?BRINE_GRAVEL_WIDE_GRID_SIZE:BRINE_GRAVEL_SHEET_GRID_SIZE;
 const currentPixelSize=currentWideSheet?BRINE_GRAVEL_WIDE_PIXEL_SIZE:BRINE_GRAVEL_SHEET_PIXEL_SIZE;
 const currentCellColumn=currentCellPosition.column%currentGridSize,currentCellRow=currentCellPosition.row%currentGridSize;
 if(!Number.isInteger(currentCellColumn)||!Number.isInteger(currentCellRow)||currentCellColumn<0||currentCellRow<0)throw new Error('자갈 시트 타일 좌표 오류');
 const currentFrameKey=`${currentSourceTexture}-cell-${currentCellColumn}-${currentCellRow}`;
 if(currentGameScene.textures.exists(currentFrameKey))return currentFrameKey;
 const currentSheetImage=currentGameScene.textures.get(currentSourceTexture).getSourceImage() as HTMLImageElement;
 if(currentSheetImage.width!==currentPixelSize||currentSheetImage.height!==currentPixelSize)throw new Error('자갈 시트 크기 오류: '+currentSourceTexture);
 const currentCellTexture=currentGameScene.textures.createCanvas(currentFrameKey,BRINE_GRAVEL_CELL_PIXEL_SIZE,BRINE_GRAVEL_CELL_PIXEL_SIZE);
 if(!currentCellTexture)throw new Error('자갈 시트 타일 생성 실패: '+currentSourceTexture);
 currentCellTexture.context.drawImage(currentSheetImage,currentCellColumn*BRINE_GRAVEL_CELL_PIXEL_SIZE,currentCellRow*BRINE_GRAVEL_CELL_PIXEL_SIZE,BRINE_GRAVEL_CELL_PIXEL_SIZE,BRINE_GRAVEL_CELL_PIXEL_SIZE,0,0,BRINE_GRAVEL_CELL_PIXEL_SIZE,BRINE_GRAVEL_CELL_PIXEL_SIZE);
 currentCellTexture.refresh();return currentFrameKey;
}

/** 자갈만 셀별 고정 방향을 사용하며 원본과 통행 데이터는 유지한다. */
function resolvePebbleGroundVariant(currentGameScene:Phaser.Scene,currentSourceTexture:string,currentCellPosition:Position):string{
 if(!PEBBLE_GROUND_VARIANT_KEYS.has(currentSourceTexture))return currentSourceTexture;
 const currentPositionHash=((currentCellPosition.column*PEBBLE_VARIANT_COLUMN_FACTOR)^(currentCellPosition.row*PEBBLE_VARIANT_ROW_FACTOR))>>>0;
 const currentRotationIndex=(currentPositionHash^(currentPositionHash>>>PEBBLE_VARIANT_HASH_SHIFT))%PEBBLE_VARIANT_DIRECTION_COUNT;
 if(currentRotationIndex===0)return currentSourceTexture;
 const currentVariantKey=`${currentSourceTexture}-quarter-${currentRotationIndex}`;
 if(currentGameScene.textures.exists(currentVariantKey))return currentVariantKey;
 const currentSourceImage=currentGameScene.textures.get(currentSourceTexture).getSourceImage() as HTMLImageElement;
 const currentSourceWidth=currentSourceImage.width;
 const currentSourceHeight=currentSourceImage.height;
 if(currentSourceWidth!==currentSourceHeight)throw new Error('자갈 변형은 정사각형 원본이 필요합니다: '+currentSourceTexture);
 const currentVariantTexture=currentGameScene.textures.createCanvas(currentVariantKey,currentSourceWidth,currentSourceHeight);
 if(!currentVariantTexture)throw new Error('자갈 방향 변형 텍스처 생성 실패: '+currentVariantKey);
 const currentDrawingContext=currentVariantTexture.context;
 currentDrawingContext.translate(currentSourceWidth/2,currentSourceHeight/2);
 currentDrawingContext.rotate(currentRotationIndex*GROUND_VARIANT_QUARTER_TURN);
 currentDrawingContext.drawImage(currentSourceImage,-currentSourceWidth/2,-currentSourceHeight/2);
 currentVariantTexture.refresh();
 return currentVariantKey;
}

/** 야외의 지형 코드와 실제 표시 원본 선택을 함께 제공한다. */
export function resolveFieldTerrainFrame(currentTerrainName:string,currentMapIdentifier:string):string {
 const currentMaterialFrame=(fieldMaterialFrames as Record<string,string>)[currentTerrainName];
 if(!currentMaterialFrame)throw new Error('등록되지 않은 필드 재질 코드: '+currentTerrainName);
 return currentMaterialFrame;
}

export function resolveFieldTileTextures(currentGameScene:Phaser.Scene,currentTerrainName:string,currentCellPosition:Position,currentMapIdentifier:string,currentConnectionMask:number,resolveGroundMaterial:(currentCellPosition:Position)=>string,currentGroundOverrides:readonly {position:Position;textureKey:string}[]=[],currentGroundDecals:readonly GroundDecalRecord[]=[],currentCliffTextureKey:string=CLIFF_WALL_TEXTURE,currentCliffOverrides:readonly {position:Position;textureKey:string}[]=[],surface?:SurfaceRecord,rotation=0,frameAt?:(kind:string,column:number,row:number)=>string){
 currentCliffTextureKey=currentCliffOverrides.find(currentWallRecord=>currentWallRecord.position.column===currentCellPosition.column&&currentWallRecord.position.row===currentCellPosition.row)?.textureKey??currentCliffTextureKey;
 if(!currentGameScene.textures.exists(currentCliffTextureKey))throw new Error("등록 벽면 텍스처 누락: "+currentCliffTextureKey);
 // 시트 셀과 회전까지 적용한 뒤 중앙 칸과 이웃 칸에 같은 원본을 사용한다.
 const textureAt=(position:Position,kind:string):string=>{
  const source=resolveFieldGroundMaterial(position,currentGroundOverrides,
   ()=>TERRAIN_SOURCE_PREFIX+resolveFieldTerrainFrame(frameAt?.(kind,position.column,position.row)??kind,currentMapIdentifier));
  if(!currentGameScene.textures.exists(source))throw new Error('등록 지면 텍스처 누락: '+source);
  const frame=resolveBrineGravelSheetTexture(currentGameScene,source,position);
  return resolvePebbleGroundVariant(currentGameScene,frame,position);
 };
 const transition=surface && fieldTransition(currentGameScene,surface,currentCellPosition,rotation,textureAt);
 const ground=transition?.ground??textureAt(currentCellPosition,currentTerrainName);
 return {
  blends:transition?.blends,
  ground:composeGroundDecalTexture(currentGameScene,ground,currentCellPosition,currentGroundDecals),
  // 야외 지면은 혼합 자체가 경계다. 전투 격자에서는 같은 원본의 별칭을 하나로 본다.
  resolveGroundMaterial:surface ? undefined : (p:Position)=>{
   const key=textureAt(p,resolveGroundMaterial(p));
   const image=currentGameScene.textures.get(key).getSourceImage() as HTMLImageElement;
   return image.src || key;
  },
  cliff:currentCliffTextureKey,
  tread:RAMP_TREAD_TEXTURE,
  underlay:currentTerrainName===BOULDER_TERRAIN?GRASS_UNDERLAY:undefined,
 };
}

/** 지도별 물 재질을 한 번 준비하고, 수심 경계가 없는 칸은 기존 타일을 유지한다. */
export function createTownWaterBlend(scene: Phaser.Scene, map: SurfaceRecord, rotation: number) {
  const surface = waterSurface(map);
  const mapId = map.id;
  if (!surface || !mapId) return;

  return (cell: Position, kind: string) => {
    if (!isWaterTerrainKind(kind)) return;
    return fieldTransition(scene, surface, cell, rotation,
      (_, material) => TERRAIN_SOURCE_PREFIX + resolveMapGroundFrame(material, mapId), WATER_BLEND_WIDTH);
  };
}

/** 연결 아틀라스 도로와 텃밭의 전용 그림을 보존하고, 물과 육지를 각각 이웃 재질과 혼합한다. */
export function createTownTerrainBlend(scene:Phaser.Scene,map:SurfaceRecord,rotation:number) {
  const water = createTownWaterBlend(scene,map,rotation);
  const mapId = map.id;
  if(!mapId)return;
  const codes=Object.entries(map.terrainCodes??{}).filter(([,kind])=>
    !isWaterTerrainKind(kind) && kind!==FIELD_TERRAIN_KIND.road && kind!==FIELD_TERRAIN_KIND.furrows);
  const land={...map,terrainCodes:Object.fromEntries(codes)};
  return (cell:Position,kind:string)=>{
    if(isWaterTerrainKind(kind))return water?.(cell,kind);
    if(codes.length<2 || kind===FIELD_TERRAIN_KIND.road || kind===FIELD_TERRAIN_KIND.furrows)return;
    return fieldTransition(scene,land,cell,rotation,
      (_,material)=>TERRAIN_SOURCE_PREFIX+resolveMapGroundFrame(material,mapId));
  };
}

export function resolveCityTileTextures(currentGameScene:Phaser.Scene,currentTerrainName:string,currentMapIdentifier:string,currentConnectionMask:number){
 const currentTerrainFrame = resolveMapGroundFrame(currentTerrainName, currentMapIdentifier);
 const currentGroundKey=TERRAIN_SOURCE_PREFIX+currentTerrainFrame;
 return {ground:currentGroundKey,cliff:resolveCityCliffTexture(currentMapIdentifier),tread:RAMP_TREAD_TEXTURE};
}

import {gameSurfacePolicy} from '../../../packages/field-renderer/surface-policy.mjs';
import {createRenderContentSignature} from './renderContentSignature';
import {validateBridgeSurfaces} from '../../../packages/field-surface/terrain-bridges.mjs';
import type { Position, State } from '../../client/types';
import { elevationRange } from '@slime/engine/camera/viewport';
import { inBounds, type Surface } from './elevation';
import { rotatedSurface, type MapRotation } from '@slime/engine/camera/rotation';

/** 표시 이름·잔고·턴 변경은 고정 지형을 다시 만들지 않는다. */
function terrainInputs(state: State, rotation: number) {
  const field=state.battle?.field, map=field ?? state.map;
  return [rotation, map.ambientTint, map.terrainMovementVersion, map.blockedEdges, map.columns, map.rows, map.bridges, map.elevations, map.ramps, map.elevationTiles,
    field?.cells, map.objects, map.groundOverrides,map.groundDecals,map.cliffTextureKey,map.cliffOverrides, field ? null : [state.map.terrainRows, state.map.terrainCodes], state.battle?.blocked ?? state.map.blocked, field?.environment?.themeId ?? state.map.id,
    field ? null : [state.map.startPoint,state.map.safeRadius,state.map.safeTown,state.map.buildings,state.map.objects,state.map.groundOverrides,map.groundDecals,map.cliffTextureKey,map.cliffOverrides,
      state.map.connections.map(({column,row})=>({column,row}))]];
}

export function terrainRenderSignature(state: State, rotation: number): string {
  return createRenderContentSignature(terrainInputs(state, rotation));
}

/** 동적 표시는 안전구간·선택·서버 전술 범위에 필요한 셀만 생성한다. */
export function overlayCells(state: State, textured: boolean, selected: Position | null,
                             groups: Iterable<string>[]): Position[] {
  const map=state.battle?.field ?? state.map;
  const cells=new Map<string,Position>();
  const add=(p:Position)=>{if(inBounds(p,map))cells.set(`${p.column},${p.row}`,p);};
  if (!textured) {
    for(let row=0;row<map.rows;row++)for(let column=0;column<map.columns;column++)add({column,row});
  } else if (!state.battle && !state.map.safeTown) {
    const {startPoint,safeRadius}=state.map;
    for(let dr=-safeRadius;dr<=safeRadius;dr++)for(let dc=-(safeRadius-Math.abs(dr));dc<=safeRadius-Math.abs(dr);dc++)
      add({column:startPoint.column+dc,row:startPoint.row+dr});
  }
  for(const group of groups)for(const key of group){const [column,row]=key.split(',').map(Number);add({column,row});}
  if(selected)add(selected);
  return [...cells.values()];
}

/** 전투 셀을 필드와 같은 재질 조회 형식으로 변환한다. 좌표별 바위 프레임은 재질 선택 단계에서 결정한다. */
function battleTerrainRows(field: NonNullable<State['battle']>['field']) {
  if (!field?.cells?.length) return {};
  const rows = Array.from({length:field.rows},()=>Array<string>(field.columns).fill(' '));
  const codes = new Map<string,string>();
  for (const {terrain,column,row} of field.cells) {
    const code = codes.get(terrain) ?? String.fromCharCode(65+codes.size);
    codes.set(terrain,code);
    rows[row][column]=code;
  }
  return {terrainRows:rows.map(row=>row.join('')),terrainCodes:Object.fromEntries(
    [...codes].map(([terrain,code])=>[code,terrain]))};
}

export type TerrainPlan = {serializedField?: string; alternateField?: string; signature: string; rotation: MapRotation; source: Surface;
  surface: Surface; heights: {min:number;max:number}};

/** 이전 계획 하나만 보존해 상태 갱신마다 고도 행렬을 재할당하지 않는다. */
export function prepareTerrain(state: State, rotation: MapRotation, previous: TerrainPlan | null): TerrainPlan {
  const inputs = terrainInputs(state, 0);
  // 필드의 직전 계획에만 비교용 문자열을 둔다. 키 순서가 다르면 기존 정규화로 판정한다.
  const serializedField = state.battle ? undefined : JSON.stringify(inputs);
  const knownField = previous && serializedField !== undefined &&
    (previous.serializedField === serializedField || previous.alternateField === serializedField);
  const signature = knownField ? previous.signature : createRenderContentSignature(inputs);
  const unchanged = previous?.signature === signature;
  // 동일한 지형으로 확인한 다른 직렬화 순서 하나만 이 계획에 보관한다.
  if (unchanged && previous.rotation === rotation) {
    // 동결된 계획은 비교 결과를 추가하지 않아도 재사용할 수 있다.
    if (!knownField && serializedField !== undefined && Object.isExtensible(previous)) {
      previous.alternateField = serializedField;
    }
    return previous;
  }
  const map = state.battle?.field ?? state.map;
  if(!unchanged&&map.bridges?.length){
    if(!map.elevations)throw new Error("교량 지면 고도가 없습니다.");
    validateBridgeSurfaces({...map,elevations:map.elevations});
  }
  const source = unchanged ? previous.source : {
    ...gameSurfacePolicy(map),
    ...(state.battle ? battleTerrainRows(state.battle.field) :
      {terrainRows:state.map.terrainRows, terrainCodes:state.map.terrainCodes}),
    renderKind:(state.battle?'battle':state.map.safeTown?'town':'field') as 'field'|'town'|'battle', terrainMovementVersion:map.terrainMovementVersion, columns: map.columns, rows: map.rows, safeTown: !state.battle && Boolean(state.map.safeTown),
    ambientTint:map.ambientTint, bridges:structuredClone(map.bridges), elevations: map.elevations?.map(row => row.slice()),
    ramps: structuredClone(map.ramps), elevationTiles: structuredClone(map.elevationTiles),
  };
  const surface=rotatedSurface(source, rotation);
  return {serializedField, signature, rotation, source, surface,
    heights:unchanged ? previous.heights : elevationRange(source)};
}

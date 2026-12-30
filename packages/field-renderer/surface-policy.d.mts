import type {SurfaceRecord} from '@slime/engine/surface';
export const GAME_BRIDGE_KEYS:NonNullable<SurfaceRecord['bridgeTextureKeys']>;
export const GAME_EFFECT_KEYS:Readonly<Record<'cap'|'area'|'moths'|'fireflies',string>>;
export const GAME_TOWER_TEXTURE:string;
export const GAME_TERRAIN_RELIEF:NonNullable<SurfaceRecord['terrainRelief']>;
export function gameSurfacePolicy(map:{id?:string}):{bridgeTextureKeys:typeof GAME_BRIDGE_KEYS;terrainRelief:typeof GAME_TERRAIN_RELIEF};

export function landscapeId(mapId:string):string;
export const DEPOT_PASSAGE_SCENE: 'CS-GARAM-SC0009';
export function resolveBattleBackgroundId(mapId:string,availableIds:ReadonlySet<string>):string;
export function depotRoom(sceneId?:string, fieldId?:string):'passage'|'corridor'|null;
export const DEPOT_ROOM_KIND: {readonly passage: 'passage'; readonly corridor: 'corridor'};
export const DEFAULT_BATTLE_BACKGROUND: 'forest-clearing';
export function storyActionBackground(sceneId?:string, fieldId?:string):string|null;

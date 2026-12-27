export function resolveBattleBackgroundId(mapId:string,availableIds:ReadonlySet<string>):string;
export function depotRoom(sceneId?:string):'passage'|'corridor'|null;
export const DEPOT_ROOM_KIND: {readonly passage: 'passage'; readonly corridor: 'corridor'};
export const DEFAULT_BATTLE_BACKGROUND: 'forest-clearing';

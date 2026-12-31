import type {CharacterStep} from '../client/characterStoryStep';
import type {State} from '../client/types';
import {SAENYEOK_SEASON} from '../client/worldSeriesContract';
import {storyDestinationRoute} from './fieldNavigation';
import {fieldMovementEstimate} from './terrainMovementCost';

const ridge = 'dry-ridge';
const terrace = 'starwell-terrace';
// 다음 맵 지형은 전환 전에는 내려오지 않는다. 채택 경로에서 잰 참고값만 표시한다.
const returnLegs = new Map([
  ['63.01', {map:ridge, column:18, row:26, steps:29, max:33}],
  ['63.05', {map:terrace, column:25, row:9, steps:12, max:12}],
]);
const lastWalkScenes = new Set([...returnLegs.keys(), '63.04', '63.07', '63.09', '63.10']);

export function lastWalkEstimate(step:CharacterStep, map:State['map'], player:State['me']) {
  const destination = step.region?.position;
  if (step.characterStory !== SAENYEOK_SEASON || !step.traceTravel || !destination ||
      !lastWalkScenes.has(step.sceneId) || !map.movementCosts || player.fp == null) return;
  const crossing = destination.mapId !== map.id;
  const leg = crossing ? returnLegs.get(step.sceneId) : undefined;
  const gates = crossing ? map.connections.filter(exit => exit.target === destination.mapId) : [];
  if (crossing && (!leg || gates.length !== 1 || leg.map !== destination.mapId ||
      leg.column !== destination.column || leg.row !== destination.row)) return;
  const target = crossing ? gates[0] : destination;
  const route = storyDestinationRoute(player.position, target, map);
  if (!route) return;
  const cost = fieldMovementEstimate(map, route);
  return {steps:route.length, after:leg?.steps, low:player.fp < cost.max + (leg?.max ?? 0)};
}

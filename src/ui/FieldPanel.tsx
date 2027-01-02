import {localizedActionName} from '../client/actionName';
import {battleLoadout, needsSwordNotice} from '../client/battleLoadout';
import {facilityLabel} from './facilityLabel';
import {canContinueFieldAction, fieldActionContext} from './fieldActionContext';
import {worldEncounterRestriction} from './encounterNavigation';
import {findBridgeSurface} from '../../packages/field-surface/terrain-bridges.mjs';
import {FIELD_TERRAIN_KIND, TERRAIN_MAP_ID} from '../game/terrain/terrainContract';
import {GateChannels} from './GateChannels';
import {researchNotebook} from './WorldGuild';
import {WorldTracks} from './WorldTracks';
import {useRef} from 'preact/hooks';
import { FieldDockIcon } from './FieldDockIcon';
import {sharedMonsterCoordinates, FIELD_TARGET_PREFIX, MONSTER_COOLDOWN_STATE, MONSTER_AVAILABLE_STATE, PASSIVE_MONSTER_DISPOSITION, AGGRESSIVE_MONSTER_DISPOSITION} from '../client/fieldTarget';
import {FIELD_MODE, isStoryReturnAction} from '../client/travelContract';
import {type FieldCommandHandler, GAME_API_PATH, PLAYER_GAME_MODE} from '../client/gameContract';
import {recoveryGuide} from './recoveryGuide';
import {canUseFacilityServices, facilityApproachHelp, GUILD_FACILITY_KIND} from './cityFacilityServices';
import {BuildingFacilityNavigation} from './BuildingFacilityNavigation';
import {FieldExploration, skillCardStorageButton} from './FieldExploration';
import {isHealthDepleted, isHealthFull} from '../client/health-state.mjs';
import {BorrowedParticipationPreview} from './BorrowedParticipation';
import {needsScoutingCardHint} from '../client/scouting';
import {FieldScouting} from './FieldScouting';
import {MapKindIcon} from './MapKindIcon';
import {GuardCenterDialog} from './GuardCenterDialog';
import {findFieldGuardCenter, PERMIT_PRICE_P} from '../client/travelerIssuance';
import type {Client} from '../client/api';
import { canAffordFieldStep, fieldMovementEstimate } from "./terrainMovementCost";
import { findCityBuilding } from "../game/terrain/cityBuildings";
import { fieldMonsterName, localizedMonster } from '../client/monsterText';
import { heightAt } from "../game/terrain/elevation";
import { t, useTranslation } from '../i18n';
import { localizedFieldMap } from '../client/mapText';
import type { CityBuilding, Position, State } from "../client/types";
import {BATTLE_STEP} from './depotLocation';
import {garamTravelLabel, garamObjective, outsideStoryRegion, garamStep} from '../client/garamStep';
import {activeMarkers,isIncense,LIGHT_MARKER_KIND} from '../game/terrain/personalMarkers';
import { storyFieldDestination, encounterRoute, fieldDistance, fieldRoute, sameCell, storyDestinationRegion, storyDestinationRoute } from "./fieldNavigation";
import {RESIDENTIAL_FACILITY_KIND, WARD_TOWER_KIND} from '../game/terrain/terrainContract';

type Props = {
  guidedRoute?: Position[] | null;
  state: State; selected: Position | null; disabled: boolean; now: number;
  select: (position: Position | null, selectedMonsterId?: string) => void;
  selectedMonsterId?: string;
  command: (path: string, body?: Record<string, unknown>, currentResultHandler?: FieldCommandHandler, onConflict?: (message:string)=>void) => unknown;
};
export type Walking = { completed: number; total: number; stopping: boolean; route?: Position[]; approachRoute?: Position[]; approachMonsterId?: string };
const NEARBY_LIMIT = 4;
function monsterName(monster: State["monsters"][number]) {
  const name = fieldMonsterName(monster, t);
  return monster.disposition === AGGRESSIVE_MONSTER_DISPOSITION ? name + ' · ' + t('field.aggressive') : name;
}

const STORY_RETURN_SHORTCUT_ID = 'story:return';
const EVENT_SHORTCUT_LIMIT = 3;
const FIELD_EXIT_DETAILS_ID = "field-exit-details";

export function storyRouteLengthLabel(count: number, distance?: number | null) {
  if (distance == null) return t(count === 1 ? 'field.routeLengthOne' : 'field.routeLength', {count});
  return t(distance === 1 ? 'field.detourLengthOne' : 'field.detourLength', {distance, count});
}

// 현장 연결점은 다음 지역만 가리킨다. 최종 목적지의 이름이나 비용을 추정하지 않는다.
function exitLabel(state: State, exit: State['map']['connections'][number]) {
  const name = exit.targetName ?? exit.target;
  if (!state.me.openWorldOnly || exit.targetSafeTown === undefined) return name;
  const kind = t(exit.targetSafeTown ? 'app.mapTown' : 'app.mapField');
  return `${name} (${kind})`;
}

export function formatFieldRouteCost({ base, expected, max }: ReturnType<typeof fieldMovementEstimate>) {
  return base === max
    ? t("field.fixedRouteCost", { cost: expected })
    : t("field.terrainFpCompact", { base, expected, max });
}

const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_HOUR = 60;
const FP_CHARGE_INTERVAL_SECONDS = 3 * SECONDS_PER_MINUTE;

// 배치별 반경과 배회 후 위치는 서버에서만 안다. 현재 보이는 선공 몬스터 근처에만 비용을 안내한다.
const NEARBY_THREAT_NOTICE_DISTANCE = 2;
const ROAD_TILES = new Set<string>([FIELD_TERRAIN_KIND.road, FIELD_TERRAIN_KIND.dirtRoad, FIELD_TERRAIN_KIND.stoneRoad]);
const ROAD_BUFFER_OFFSETS = [[0,0], [1,0], [-1,0], [0,1], [0,-1]] as const;

function showWorldEncounterCost({map, me, monsters}: State, path: Position[]) {
  if (!me.openWorldOnly || map.safeTown || me.partyId || me.requiresStartSpawn || me.mode !== FIELD_MODE ||
      me.healthRecoveryPending || me.fieldRest?.active || isHealthDepleted(me)) return false;
  const threats = monsters.filter(m => m.state === MONSTER_AVAILABLE_STATE && m.disposition === AGGRESSIVE_MONSTER_DISPOSITION);
  return threats.length > 0 && path.some(step => {
    if (fieldDistance(map.startPoint, step) <= map.safeRadius ||
        !threats.some(m => fieldDistance(m.position, step) <= NEARBY_THREAT_NOTICE_DISTANCE)) return false;
    // 서버의 road_buffer와 같이 교량 상판 및 도로에 인접한 칸도 보호한다.
    return ROAD_BUFFER_OFFSETS.every(([dx,dy]) => {
      const column = step.column + dx, row = step.row + dy;
      if (column < 0 || row < 0 || column >= map.columns || row >= map.rows) return true;
      const code = map.terrainRows?.[row]?.[column];
      const tile = code && map.terrainCodes?.[code];
      return !!tile && !ROAD_TILES.has(tile) && !findBridgeSurface({column,row}, map);
    });
  });
}

function formatFpWait(totalSeconds: number, minuteKey: 'field.worldWaitDuration' | 'field.fpWaitMinutes') {
  const totalMinutes = Math.floor(totalSeconds / SECONDS_PER_MINUTE);
  const seconds = totalSeconds % SECONDS_PER_MINUTE;
  if (totalMinutes < MINUTES_PER_HOUR) return t(minuteKey, {minutes: totalMinutes, seconds});
  return t('field.fpWaitHours', {
    hours: Math.floor(totalMinutes / MINUTES_PER_HOUR), minutes: totalMinutes % MINUTES_PER_HOUR, seconds,
  });
}

function worldStepWait({map, me}: State, first: Position, now: number) {
  const {fp, fpNextChargeAt} = me;
  if (!me.openWorldOnly || map.safeTown || fp == null || !map.movementCosts) return null;
  const {base} = fieldMovementEstimate(map, [first]);
  if (base <= 0 || fp >= base) return null;
  if (fpNextChargeAt == null || fpNextChargeAt <= now) return t('field.worldStepRequired', {base});
  const until = (target: number) => {
    const seconds = Math.ceil(fpNextChargeAt - now) + (target - fp - 1) * FP_CHARGE_INTERVAL_SECONDS;
    return formatFpWait(seconds, 'field.worldWaitDuration');
  };
  const step = until(base);
  return fp < 0 ? t('field.worldDebtWait', {zero: until(0), base, step}) : t('field.worldStepWait', {base, step});
}

// 서버가 잔액을 갱신하기 전에는 지난 충전 시각을 기준으로 대기를 추정하지 않는다.
export function storyFpWait({base, max}: {base: number; max?: number},
    {fp, fpNextChargeAt, fpMax}: Pick<State['me'], 'fp' | 'fpNextChargeAt' | 'fpMax'>, now: number, firstStepBase?: number) {
  if (fp == null || fp >= base || fpNextChargeAt == null || fpNextChargeAt <= now) return null;
  // 출발이 막혀 있을 때는 전체 경로를 충전할 때까지 기다려야 한다고 오해하지 않도록 한다.
  const needsFirstStep = firstStepBase !== undefined && fp < firstStepBase;
  const target = needsFirstStep ? firstStepBase : base;
  if (fpMax != null && target > fpMax) return null;
  const until = (amount: number) => {
    const remainingCharges = Math.ceil(amount - fp) - 1;
    const seconds = Math.ceil(fpNextChargeAt - now) + remainingCharges * FP_CHARGE_INTERVAL_SECONDS;
    return seconds < SECONDS_PER_MINUTE
      ? t('field.fpWaitSeconds', {seconds})
      : formatFpWait(seconds, 'field.fpWaitMinutes');
  };
  const duration = until(target);
  // 음수에서 0으로 회복해도 기본 이동 비용을 더 충전해야 하는 칸이 있다.
  if (needsFirstStep && fp < 0 && target > 0)
    return t('field.worldDebtWait', {zero:until(0), base:target, step:duration});
  if (needsFirstStep) return t('field.storyStepWait', {duration, base: target});
  return t(max === base ? 'field.fixedRouteWait' : 'field.storyFpWait', {duration});
}

// 첫걸음이 막힌 동안에는 출발 시각을 먼저 보여 주고 전체 경로 대기는 펼쳐서 확인한다.
function storyRouteWaitNotice(cost: {base:number; max?:number}, state: State, now: number, firstStepBase?: number) {
  const wait = storyFpWait(cost, state.me, now, firstStepBase);
  const {fp, fpNextChargeAt, fpMax} = state.me;
  const separateWait = firstStepBase !== undefined && firstStepBase < cost.base;
  // 충전 결과가 도착할 때까지 펼침 상태와 키보드 초점을 유지하고 지난 시간은 숨긴다.
  const pending = separateWait && fp != null && fp < firstStepBase
    && fpNextChargeAt != null && fpNextChargeAt <= now && (fpMax == null || cost.base <= fpMax);
  if (!wait && !pending) return null;
  const total = separateWait
    ? storyFpWait(cost, state.me, now) : null;
  if (!total && !pending) return <small>{wait}</small>;
  return <details class="field-details">
    <summary><small>{pending ? t('field.chargePending') : wait} · {t('field.routeWaitDetails')}</small></summary>
    <small>{total}</small>
  </details>;
}

export function routeFpWarning(
  {base, max}: Pick<ReturnType<typeof fieldMovementEstimate>, 'base' | 'max'>,
  available?: number,
  nextStepBlocked = false,
  route?: {map: State['map']; steps?: Position[] | null},
) {
  if (available === undefined || available >= max) return null;
  if (available < base) return t(nextStepBlocked ? 'field.routeFpShortfall' : 'field.routeFpWarning', {available, missing: base - available});
  // 마지막 칸의 기본 비용까지 확보하면 마지막 추첨은 도착 후 잔액에만 영향을 준다.
  const last = route?.steps?.at(-1);
  if (route && last) {
    const cost = fieldMovementEstimate(route.map, [last]);
    const maximumBeforeLastRoll = max - (cost.max - cost.base);
    if (available >= maximumBeforeLastRoll) return t('field.routeFpDebtRisk', {available});
  }
  return t('field.routeFpRisk', {available});
}

function formatCompactMovementEstimate(fieldMap: State["map"], route: Position[]) {
  return formatFieldRouteCost(fieldMovementEstimate(fieldMap, route));
}

function approachEstimateLabel(map: State['map'], route: Position[], detour = false, cost = formatCompactMovementEstimate(map, route)) {
  const count = route.length;
  if (detour) return t('field.approachDetour', {count, cost});
  return t(count === 1 ? 'field.approachEstimateOne' : 'field.approachEstimate', {count, cost});
}

function gridDistanceLabel(count: number) {
  return t(count === 1 ? 'field.gridDistanceOne' : 'field.gridDistance', {count});
}

export function walkedLabel({completed, total}: Walking) {
  return t(total === 1 ? 'field.walkedOne' : 'field.walked', {completed, total});
}

function formatEncounterApproachCost(fieldMap: State["map"], approachRoute: Position[] | null, gridDistance?: number) {
  if (!approachRoute) return t('field.noApproach');
  if (!approachRoute.length) return t(gridDistance === 0 ? 'field.currentPosition' : 'field.adjacentCompact');
  // 조우는 대상의 인접 칸에서 시작하므로 직행 거리는 격자 거리보다 한 칸 짧다.
  const detour = gridDistance !== undefined && approachRoute.length > gridDistance - 1;
  const count = approachRoute.length;
  if (!fieldMap.movementCosts) return t(count === 1 ? 'field.approachCostOne' : 'field.approachCost', {count});
  return approachEstimateLabel(fieldMap, approachRoute, detour);
}

function partyEncounterBlockReasons(state: State, target: Position) {
  if (!state.party) return [];
  if (state.party.leader !== state.me.id) return [t('field.partyLeaderRequired')];
  const partyBlockReasons: string[] = [];
  for (const partyMemberId of state.party.members) {
    if (partyMemberId === state.me.id) continue;
    const currentPartyMember = state.members.find(entry => entry.id === partyMemberId);
    if (!currentPartyMember || currentPartyMember.mode !== FIELD_MODE) {
      partyBlockReasons.push(t('field.partyMemberFieldRequired', { name: currentPartyMember?.name ?? partyMemberId }));
      continue;
    }
    const distanceFromTarget = fieldDistance(currentPartyMember.position, target);
    if (fieldDistance(currentPartyMember.position, state.map.startPoint) <= state.map.safeRadius) {
      partyBlockReasons.push(t('field.partyMemberInsideSafeZone', { name: currentPartyMember.name }));
    } else if (distanceFromTarget > 3) {
      partyBlockReasons.push(t('field.partyMemberTooFar', { name: currentPartyMember.name, distance: distanceFromTarget }));
    }
  }
  return partyBlockReasons;
}

const VALID_DOCUMENT = "VALID";

// 이야기 목적지에 겹쳐도 직접 고른 몬스터의 조우 조작을 유지한다.
export function hasMonsterSelection(trackedMonsterId: string | undefined, chosenFieldTarget: string) {
  return !!trackedMonsterId || chosenFieldTarget.startsWith(FIELD_TARGET_PREFIX.monster);
}

export function resolveTrackedFieldMonster(currentMonsterEntries: State["monsters"], selectedMonsterId?: string) {
  return currentMonsterEntries.find(monster => monster.id === selectedMonsterId && monster.state !== MONSTER_COOLDOWN_STATE);
}

type ShortcutProps = Pick<Props, "state" | "selected" | "select" | "disabled" | "selectedMonsterId">;
type ShortcutSlots = {mapId?:string; ids:string[]};

export function FieldEventShortcuts(props:ShortcutProps) {
  const slots = useRef<ShortcutSlots>({ids:[]});
  return useFieldShortcutButtons(props, slots.current);
}

// 거리로 후보를 먼저 고른 뒤 남은 대상은 원래 칸에 두고 빈 칸만 새 후보로 채운다.
function retainShortcutSlots<T extends {id:string}>(nearest:T[], mapId:string, slots:ShortcutSlots) {
  const fixedGoal = nearest[0]?.id === STORY_RETURN_SHORTCUT_ID;
  const remaining = new Map(nearest.map(event => [event.id, event]));
  const ordered = nearest.map((event, index) => {
    const previousId = slots.ids[index];
    const retained = fixedGoal && index === 0 ? event
      : slots.mapId === mapId ? remaining.get(previousId) : undefined;
    if (retained) remaining.delete(retained.id);
    return retained;
  });
  const newcomers = Array.from(remaining.values());
  const result = ordered.map(event => event ?? newcomers.shift()!);
  slots.mapId = mapId;
  slots.ids = result.map(event => event.id);
  return result;
}

export function useFieldShortcutButtons({ state, selected, select, disabled, selectedMonsterId }: ShortcutProps, slots:ShortcutSlots = {ids:[]}) {
  const { t, locale } = useTranslation();
  const map = localizedFieldMap(state.map, locale, t);
  const currentStoryProgress = state.me.storyPrologue;
  const activeGaramStep = garamStep(currentStoryProgress);
  const shortcutObjective = activeGaramStep
    ? garamObjective(activeGaramStep, outsideStoryRegion(activeGaramStep,map.id,state.me.position), t)
    : undefined;
  const battleShortcut = activeGaramStep?.op === BATTLE_STEP ? activeGaramStep.label?.trim() : undefined;
  const shortcutName = battleShortcut || (activeGaramStep && garamTravelLabel(activeGaramStep, t)) || shortcutObjective ||
    activeGaramStep?.label || currentStoryProgress?.objectiveLabel || t('journal.storyRequirementReturnAction');
  const storyShortcutPosition = activeGaramStep ? storyFieldDestination(currentStoryProgress)
    : isStoryReturnAction(currentStoryProgress?.objectiveAction ?? '')
      ? currentStoryProgress?.destination : undefined;
  const currentReturnDestination = storyShortcutPosition?.mapId === map.id ? storyShortcutPosition : null;
  const currentStoryRegion = storyDestinationRegion(currentStoryProgress);
  const currentStoryRoute = currentReturnDestination && currentStoryRegion
    ? storyDestinationRoute(state.me.position, currentReturnDestination, map, currentStoryRegion) : null;
  const currentStoryDistancePosition = currentStoryRoute?.at(-1) ?? (currentStoryRoute ? state.me.position : currentReturnDestination);
  const candidates = [
    ...(currentReturnDestination ? [{
      id: STORY_RETURN_SHORTCUT_ID, position: currentReturnDestination, name: shortcutName,
      targetSafeTown: undefined as boolean | undefined, kind: '', nameClass: '',
    }] : []),
    ...state.monsters.filter(monster => monster.state === MONSTER_AVAILABLE_STATE).map(monster => ({
      id: FIELD_TARGET_PREFIX.monster + monster.id, position: monster.position, name: monsterName(localizedMonster(monster, locale)),
      targetSafeTown: undefined as boolean | undefined, kind: "", nameClass: monster.disposition === AGGRESSIVE_MONSTER_DISPOSITION ? "monster-name is-aggressive" : "monster-name is-passive",
    })),
    ...map.connections.map(gate => ({
      id: FIELD_TARGET_PREFIX.connection + gate.id, position: gate, name: exitLabel(state, gate), targetSafeTown: gate.targetSafeTown, kind: t(gate.targetSafeTown === undefined ? 'app.mapUnknownKind' : gate.targetSafeTown ? 'app.mapTown' : 'app.mapField'), nameClass: "",
    })),
  ].map(event => ({ ...event, distance: fieldDistance(state.me.position,
    event.id === STORY_RETURN_SHORTCUT_ID && currentStoryDistancePosition ? currentStoryDistancePosition : event.position) }))
    .sort((a, b) => Number(b.id === STORY_RETURN_SHORTCUT_ID) - Number(a.id === STORY_RETURN_SHORTCUT_ID) || a.distance - b.distance || a.id.localeCompare(b.id));
  // 직접 고른 대상이 거리 순위에서 밀려도 스토리 목표와 함께 바로가기에 남긴다.
  const selectedEvent = selectedMonsterId
    ? candidates.find(event => event.id === FIELD_TARGET_PREFIX.monster + selectedMonsterId)
    : selected && candidates.find(event => sameCell(event.position, selected));
  const nearest = candidates.slice(0, EVENT_SHORTCUT_LIMIT);
  if (selectedEvent && !nearest.includes(selectedEvent)) nearest[nearest.length - 1] = selectedEvent;
  const events = retainShortcutSlots(nearest, map.id, slots);
  return <nav class="field-event-shortcuts" aria-label={t('field.nearbyEvents')}>
    {events.map(event => {
      const isMonster = event.id.startsWith(FIELD_TARGET_PREFIX.monster);
      const storyTarget = event.id === STORY_RETURN_SHORTCUT_ID && !!activeGaramStep;
      const coordinates = sharedMonsterCoordinates(event, events);
      // 우회로와 복수 진입 칸을 반영한 경로가 있으면 이동 안내와 같은 거리를 읽어 준다.
      const routeLabel = storyTarget && currentStoryRoute
        ? currentStoryRoute.length ? storyRouteLengthLabel(currentStoryRoute.length) : t('field.currentPosition')
        : undefined;
      const distanceLabel = routeLabel ?? gridDistanceLabel(event.distance);
      const label = [state.me.openWorldOnly && event.targetSafeTown !== undefined ? null : event.kind, event.name, distanceLabel, coordinates]
        .filter(Boolean).join(' · ');
      return <button key={event.id} class="secondary" data-objective={storyTarget || undefined} disabled={disabled}
        aria-pressed={event === selectedEvent}
        title={label} aria-label={label}
        onClick={() => select(event.position, isMonster ? event.id.slice(FIELD_TARGET_PREFIX.monster.length) : undefined)}>
        {event.kind && <MapKindIcon targetMapSafeTown={event.targetSafeTown}/>}
        {storyTarget && <FieldDockIcon name="flag"/>}
        {isMonster && <FieldDockIcon name="paw"/>}
        <strong class={event.nameClass}>{storyTarget ? t('journal.garamObjective') : event.name}</strong>
        <small>{storyTarget || event.kind ? distanceLabel : t(event.distance === 1 ? 'field.shortcutDistanceOne' : 'field.shortcutDistance', {count:event.distance})}
          {coordinates && <span class="field-shortcut-position">{coordinates}</span>}
        </small>
      </button>;
    })}
    {!events.length && <p>{t('field.noEvents')}</p>}
  </nav>;
}

function isWardTower(map: State["map"], position: Position) {
  return map.objects?.some(object => object.kind === WARD_TOWER_KIND && sameCell(object.position, position));
}

/** 경로 도움말과 이동 버튼에서 같은 통행 서류 기준을 사용한다. */
function entryGuard(state:State, connectionId:string) {
  if (state.me.openWorldOnly) return undefined;
  return findFieldGuardCenter(state.map,connectionId);
}

export function FieldSelection({ exitFailure, nearbyMonsterSummary, facilityArrival, nearbyButton, onOpenCardStorage, guidedRoute, stopButton, encounterButton, exitButton, pendingGuildFocus, exitDetails, chosenTargetName, chosenFieldTarget, state, selected, disabled, select, command, walking, walk, stop, encounter, disabledReason, gameSessionClient, now }: Props & {
  encounterButton?: import('preact').RefObject<HTMLButtonElement>;
  stopButton?: import('preact').RefObject<HTMLButtonElement>;
  exitFailure?: {connectionId:string; message:string};
  nearbyMonsterSummary?: import('preact').Ref<HTMLDivElement>;
  facilityArrival?: import('preact').Ref<HTMLDivElement>;
  nearbyButton?: {current: HTMLButtonElement | null};
  pendingGuildFocus?: {current: Position | null};
  exitButton?: import('preact').RefObject<HTMLButtonElement>;
  exitDetails?: import('preact').Ref<HTMLDivElement>;
  chosenFieldTarget?: string; chosenTargetName?: string;
  onOpenCardStorage?: () => void;
  gameSessionClient?: Client;
  walking: Walking | null; walk: (requestedWalkingDestination?: Position) => void; stop?: () => void; encounter?: (monsterId: string) => void; disabledReason?: string;
}) {
  const { t, locale } = useTranslation();
  state = {...state, map: localizedFieldMap(state.map, locale, t)};
  const debt = state.me.fp !== undefined && state.me.fp < 0;
  const healthMovementLocked = state.me.healthRecoveryPending === true;
  function clearTarget() {
    select(null);
    nearbyButton?.current?.focus();
  }
  const resting = state.me.fieldRest?.active === true;
  const restMovementKey = isHealthFull(state.me)
    ? 'field.stopRestAfterRecovery' : 'field.stopRestToMove';
  const canAffordFirstStep = (currentFieldRoute: Position[] | null) =>
    !!currentFieldRoute?.length &&
    canAffordFieldStep(state.map, state.me.fp, currentFieldRoute[0]);
  const canStartFieldRoute = (route: Position[] | null) =>
    !resting && !healthMovementLocked && canAffordFirstStep(route);
  const encounterRestriction = worldEncounterRestriction(state);
  const encounterContext = state.me.openWorldOnly && gameSessionClient ? fieldActionContext(state) : null;
  const spectatorControlDisabled = disabled;
  disabled = disabled || debt;
  if (debt) disabledReason = t('field.debtHelp');
  // 실제 출발 경로에서 서버가 이동을 확인한 칸만 제외한다. 몬스터 추적은 별도 경로를 쓴다.
  const trackedMonster = walking?.approachMonsterId
    ? state.monsters.find(monster => monster.id === walking.approachMonsterId)
    : undefined;
  const selectedBuildingId = chosenFieldTarget?.startsWith(FIELD_TARGET_PREFIX.building)
    ? chosenFieldTarget.slice(FIELD_TARGET_PREFIX.building.length) : undefined;
  const selectedCityBuilding = !chosenFieldTarget || selectedBuildingId
    ? findCityBuilding(state.map.buildings, selected, selectedBuildingId) : undefined;
  const currentBuildingEntrance = selectedCityBuilding?.entrance;
  const routeEnd = walking?.route?.at(-1);
  const walkingBuilding = routeEnd && selectedCityBuilding && sameCell(routeEnd, selectedCityBuilding.entrance)
    ? selectedCityBuilding : undefined;
  const walkingLabel = walkingBuilding
    ? facilityLabel(t(`city.${walkingBuilding.facilityKind}`), walkingBuilding.name).destination + ' · ' + t('field.walking')
    : t('field.walking');
  const walkingExit = routeEnd && !(walking?.stopping && state.me.openWorldOnly) && state.map.connections.find(exit => sameCell(exit, routeEnd));
  const remainingSteps = walking?.route?.slice(walking.completed);
  const remainingCost = remainingSteps?.length && state.map.movementCosts && !walking?.stopping
    ? fieldMovementEstimate(state.map, remainingSteps) : null;
  const remainingWarning = remainingCost && remainingCost.max > 0 && remainingSteps
    ? routeFpWarning(remainingCost, state.me.fp, !canAffordFieldStep(state.map, state.me.fp, remainingSteps[0]),
        {map: state.map, steps: remainingSteps})
    : null;
  let remainingEstimate = null;
  if (remainingSteps && remainingCost) {
    const cost = formatFieldRouteCost(remainingCost);
    const count = remainingSteps.length;
    const costKey = walkingExit && state.me.openWorldOnly
      ? (count === 1 ? 'field.remainingExitCostOne' : 'field.remainingExitCost')
      : (count === 1 ? 'field.remainingWalkCostOne' : 'field.remainingWalkCost');
    remainingEstimate = t(costKey, {count, cost});
  }
  if (walking) return <section class="field-selection field-walking" aria-label={t('field.walkingProgress')}>
    <div class="field-selection-heading"><div><span class="field-kicker">{walkingExit
      ? t('field.walkingToExit', {name:exitLabel(state, walkingExit)})
      : trackedMonster ? monsterName(localizedMonster(trackedMonster, locale)) : walkingLabel}</span>
      <h3>{walking.stopping ? t('field.stopping') : remainingEstimate ?? t(walking.approachRoute ? 'field.trackingHeading' : 'field.walkingHeading')}</h3></div>
      {stop && <button ref={stopButton} class="secondary compact" disabled={walking.stopping} onClick={stop}>{walking.stopping ? t('field.stopRequested') : t('field.stop')}</button>}</div>
    {remainingWarning && <p class="field-unavailable" role="status">{remainingWarning}</p>}
    {!!walking.approachRoute?.length && !walking.stopping && <small>{state.map.movementCosts ? t('field.trackingCost', {
      cost:formatEncounterApproachCost(state.map, walking.approachRoute),
    }) : formatEncounterApproachCost(state.map, walking.approachRoute)}</small>}
    <p role="status">{walkedLabel(walking)} · {walking.stopping ? t('field.stopAfterTile') : t('field.stopAnytime')}</p>
    <progress value={walking.completed} max={walking.total} aria-label={t('field.progressLabel')} />
  </section>;
  if (!selected) return null;
  const currentEntranceRoute = currentBuildingEntrance ? fieldRoute(state.me.position,currentBuildingEntrance,state.map) : null;
  const atBuildingEntrance = currentBuildingEntrance ? sameCell(state.me.position,currentBuildingEntrance) : false;
  const blocked = state.map.blocked.some(p => sameCell(p, selected));
  const path = guidedRoute === undefined ? fieldRoute(state.me.position, selected, state.map) : guidedRoute;

  const pathCost = path?.length && state.map.movementCosts ? fieldMovementEstimate(state.map, path) : null;
  const stepWait = path?.length && !healthMovementLocked ? worldStepWait(state, path[0], now) : null;
  const pathWait = pathCost && !state.me.openWorldOnly && !healthMovementLocked
    ? storyRouteWaitNotice(pathCost, state, now, path?.length && !canAffordFirstStep(path) ? fieldMovementEstimate(state.map, [path[0]]).base : undefined) : null;
  const pathWarning = pathCost && !healthMovementLocked && (!state.me.openWorldOnly || canAffordFirstStep(path)) ? routeFpWarning(pathCost, state.me.fp, !canAffordFirstStep(path), {map: state.map, steps: path}) : null;
  const here = sameCell(state.me.position, selected);
  const monsters = state.monsters.filter(m => m.state !== MONSTER_COOLDOWN_STATE && sameCell(m.position, selected) && (!chosenFieldTarget || chosenFieldTarget === FIELD_TARGET_PREFIX.monster + m.id));
  // 같은 칸의 몬스터는 인접 칸까지의 경로를 공유한다. 관전과 인접 조우에는 이동 비용이 없다.
  const approach = monsters.some(m => m.state === MONSTER_AVAILABLE_STATE && !m.spectatableBattleId)
    ? encounterRoute(state.me.position, selected, state.map) : null;
  const movementRoute = monsters.length ? approach : path;
  const firstStepBlocked = !!movementRoute?.length && !canAffordFirstStep(movementRoute);
  const approachCost = approach?.length && state.map.movementCosts && !healthMovementLocked && !resting && !debt
    ? fieldMovementEstimate(state.map, approach) : null;
  const approachWarning = approachCost && (!state.me.openWorldOnly || !firstStepBlocked)
    ? routeFpWarning(approachCost, state.me.fp, firstStepBlocked, {map:state.map, steps:approach}) : null;
  const approachWait = approachCost && firstStepBlocked && approach
    ? state.me.openWorldOnly ? worldStepWait(state, approach[0], now)
      : storyRouteWaitNotice(approachCost, state, now, fieldMovementEstimate(state.map, [approach[0]]).base)
    : null;
  const gate = state.map.connections.find(g => sameCell(g, selected));
  // 일반 칸 사이에서는 탐색 메뉴를 유지하되 출구나 별도 대상 선택은 구분한다.
  const explorationTarget = chosenFieldTarget?.startsWith(FIELD_TARGET_PREFIX.monster)
    ? chosenFieldTarget
    : gate || monsters.length || selectedCityBuilding || chosenFieldTarget ? [selected.column, selected.row] : null;
  const exitGridDistance = gate && !state.map.safeTown && !blocked && !here
    ? fieldDistance(state.me.position, selected) : null;
  const worldExit = gate && state.me.openWorldOnly ? gate : undefined;
  const routeCostLabel = pathCost ? formatFieldRouteCost(pathCost) : undefined;
  const selectionCostLabel = gate && state.map.safeTown && !blocked && !here && path?.length
    ? approachEstimateLabel(state.map, path, false, routeCostLabel)
    : routeCostLabel;
  const selectedGuardCenter = gate && entryGuard(state,gate.id);
  const {citizenshipSummary, travelerPermitSummary} = state.me;
  const validHere = (record: {cityId:string; status:string; expiresAt:number}) =>
    record.cityId === selectedGuardCenter?.cityId && record.status === VALID_DOCUMENT && now < record.expiresAt;
  const citizenship = citizenshipSummary?.records.find(validHere);
  const entryDocument = citizenship ?? travelerPermitSummary?.records.find(validHere);
  const needsPermit = selectedGuardCenter && citizenshipSummary && travelerPermitSummary && !entryDocument;
  const entryNotice = entryDocument && t(citizenship ? 'field.citizenEntry' : 'field.permitEntry', {
    expires: new Date(entryDocument.expiresAt * 1000).toLocaleString(locale, {dateStyle:'medium',timeStyle:'short'}),
  });
  const permitPrice = selectedGuardCenter && state.me.travelerPayment?.guardCenterId === selectedGuardCenter.id
    ? state.me.travelerPayment.priceP : PERMIT_PRICE_P;
  const safe = state.map.safeTown || fieldDistance(state.map.startPoint, selected) <= state.map.safeRadius;
  const field = state.me.mode === FIELD_MODE;
  const facilityInteractionAvailable = canUseFacilityServices(state);
  const guardAvailable = selectedGuardCenter && here && facilityInteractionAvailable && gameSessionClient;
  const encounterLoadout = field && monsters.some(m => m.state === MONSTER_AVAILABLE_STATE && !m.spectatableBattleId)
    ? battleLoadout(state.me) : null;
  const showEncounterRest = encounterRestriction && monsters.some(m => m.state === MONSTER_AVAILABLE_STATE);
  const travelBlocked = disabled || !field || resting || healthMovementLocked || !!state.me.partyId;
  const travelReason = state.me.partyId ? t('field.partyTravelBlocked') : healthMovementLocked ? recoveryGuide(state.me,t)
    : resting ? t(restMovementKey) : disabled ? disabledReason ?? t('field.busy') : undefined;
  function travel() {
    if (gate && here && !travelBlocked && !needsPermit) command(GAME_API_PATH.transitions,{connectionId:gate.id});
  }
  const showScoutingCardPath = !!gameSessionClient && needsScoutingCardHint(state.me.scouting, state.me.skills?.scouting) &&
    monsters.some(monster => monster.state === MONSTER_AVAILABLE_STATE);
  // 이야기 경로에 회복 시점이 보이면 상단의 음수 FP 제한을 카드 하단에서 반복하지 않는다.
  const showsDebtWait = debt && !monsters.length && !selectedCityBuilding && !!pathWait;
  const unavailable = !field ? t('field.finishPreparation')
    : disabled && !showsDebtWait ? disabledReason ?? t('field.busy') : null;
  return <section class="field-selection" aria-label={t('field.selectedLocation')}>
    <div class="field-command-body">
      {monsters.map(m => {
        const distance = fieldDistance(state.me.position, m.position);
        const route = approach;
        // 조우 거리는 플레이어가 도착할 칸과 몬스터 사이의 격자 거리로만 판정한다.
        const approachEnd = route?.at(-1) ?? state.me.position;
        const heightGap = route && m.state === MONSTER_AVAILABLE_STATE
          ? Math.abs(heightAt(approachEnd, state.map) - heightAt(m.position, state.map)) : 0;
        const partyBlockReasons = field && m.state === MONSTER_AVAILABLE_STATE ? partyEncounterBlockReasons(state, m.position) : [];
        const canSpectateBattle = Boolean(m.spectatableBattleId) && field;
        return <div class="field-target" key={m.id}><div tabIndex={-1} data-monster-id={m.id}
          ref={monsters.length === 1 ? nearbyMonsterSummary : undefined}>
          <strong class={`monster-name ${m.disposition === AGGRESSIVE_MONSTER_DISPOSITION ? "is-aggressive" : "is-passive"}`}>{monsterName(localizedMonster(m, locale))}</strong>
          <small>{canSpectateBattle ? t('field.spectateFromHere') : m.state === MONSTER_AVAILABLE_STATE
            ? formatEncounterApproachCost(state.map, route, distance) : t('field.encounterBusy')}</small>
          {!canSpectateBattle && heightGap > 1 && <small>{t('field.cliffEncounter', {gap:heightGap})}</small>}
          {partyBlockReasons.length > 0 && <div role="status">{partyBlockReasons.map(reason => <small>{reason}</small>)}</div>}</div>
          <button class="secondary compact" aria-label={t('field.clearSelection')} onClick={clearTarget}>{t('field.clear')}</button>
          {canSpectateBattle ? <button class="compact" disabled={spectatorControlDisabled}
            onClick={() => command(GAME_API_PATH.joinSpectator, {monsterId:m.id, battleId:m.spectatableBattleId})}>{t('battle.spectatorTitle')}</button>
          : m.state === MONSTER_AVAILABLE_STATE && <button class="compact" data-monster-id={m.id}
            ref={monsters.length === 1 ? encounterButton : undefined} disabled={disabled || !!encounterRestriction || partyBlockReasons.length > 0 || isHealthDepleted(state.me) || !field || (distance > 1 && (!encounter || !canStartFieldRoute(route)))}
            onClick={() => {
              if (encounterRestriction) return;
              if (encounterContext) {
                const latest = gameSessionClient?.state ?? null;
                if (!canContinueFieldAction(encounterContext, latest) || worldEncounterRestriction(latest)) return;
              }
              if (distance > 1) encounter?.(m.id);
              else command(GAME_API_PATH.reserveEncounter, {monsterId:m.id});
            }}>{chosenTargetName ? t('field.namedAction',{name:chosenTargetName, action:t(distance > 1 ? 'field.approachEncounter' : 'field.startEncounter')}) : t(distance > 1 ? 'field.approachEncounter' : 'field.startEncounter')}</button>}
          {gameSessionClient && !!state.me.borrowedPartyLoanIds?.length && <BorrowedParticipationPreview
            currentGameClient={gameSessionClient} currentGameState={state} currentActionsDisabled={disabled}/>}
          {gameSessionClient && <FieldScouting key={`${state.generation}:${state.me.id}:${state.location.id}:${m.id}`} currentGameState={state} currentTargetMonster={m} currentServerTime={now}
            currentActionsDisabled={disabled} currentGameClient={gameSessionClient} submitScoutCommand={command} />}</div>;
      })}
      {approachWarning && <div class="is-warning" role="status"><small>{approachWarning}</small></div>}
      {approachWait && <div>{typeof approachWait === 'string' ? <small>{approachWait}</small> : approachWait}</div>}
      {(showScoutingCardPath || !!encounterLoadout?.equipped.length) && <div class="encounter-tools">
        {encounterLoadout && encounterLoadout.equipped.length > 0 && <details key="loadout">
          <summary>{t('player.battleSlots')} · {encounterLoadout.equipped.length}</summary>
          <small>{encounterLoadout.equipped.map(action => localizedActionName(action, locale)).join(', ')}</small>
          {needsSwordNotice(state.me, encounterLoadout.selected, encounterLoadout.byId) &&
            <p>{t('player.slottedSwordRequirement')}</p>}
          <small>{t('player.freeActions')}</small>
        </details>}
        {showScoutingCardPath && <details key="scouting">
          <summary>{t('field.learnScouting')}</summary>
          <small>{t(state.me.openWorldOnly ? 'field.worldSkillCardPath' : 'field.skillCardPath')}</small>
        </details>}
        {showScoutingCardPath && skillCardStorageButton(t('journal.traceCards'),onOpenCardStorage)}
      </div>}
      {selectedCityBuilding && <div class="field-target"><div class="field-target-summary"
        ref={atBuildingEntrance ? facilityArrival : undefined} tabIndex={atBuildingEntrance ? -1 : undefined}>
        <FacilitySummary building={selectedCityBuilding}/>
        {!atBuildingEntrance && !!currentEntranceRoute?.length && <small>{approachEstimateLabel(state.map, currentEntranceRoute)}</small>}
        <small>{atBuildingEntrance ? t('city.arrived') : !currentEntranceRoute?.length ? t('field.noRoute') : t(facilityApproachHelp(state,selectedCityBuilding) ?? 'city.entranceHelp')}</small></div>
        <button class="secondary compact" aria-label={t('field.clearSelection')} onClick={clearTarget}>{t('field.clear')}</button>
        {!atBuildingEntrance && <button ref={button => {
          if (!button || !pendingGuildFocus?.current) return;
          const target = pendingGuildFocus.current;
          pendingGuildFocus.current = null;
          if (sameCell(target, selectedCityBuilding.entrance)) button.focus();
        }} disabled={disabled || !field || !canStartFieldRoute(currentEntranceRoute)}
          onClick={()=>walk(selectedCityBuilding.entrance)}>{chosenTargetName ? t('field.namedEntrance',{name:chosenTargetName}) : t('city.approach')}</button>}</div>}
      {selectedCityBuilding && atBuildingEntrance && field && gameSessionClient && <BuildingFacilityNavigation onOpenCardStorage={onOpenCardStorage}
        key={`${state.generation}:${state.epoch}:${state.map.id}:${state.me.id}:${state.location.id}:${selectedCityBuilding.id}`}
        currentBuildingDefinition={selectedCityBuilding} gameSessionClient={gameSessionClient}
        onShowGuild={entrance => {
          if (pendingGuildFocus) pendingGuildFocus.current = entrance;
          select(entrance);
        }}
        actionsAreDisabled={disabled} facilityInteractionAvailable={facilityInteractionAvailable} currentPlayerVersion={state.me.version}/>}
      {selectedGuardCenter && field && (entryNotice || !here) && <p class="field-target-summary" role="status">{entryNotice ?? (needsPermit
        ? t('field.permitBeforeDeparture',{price:permitPrice})
        : t('field.guardCenterHelp'))}</p>}
      {!monsters.length && !selectedCityBuilding && <div class="field-target">
        <div class="field-target-summary" ref={gate ? exitDetails : undefined} tabIndex={gate ? -1 : undefined} id={gate ? FIELD_EXIT_DETAILS_ID : undefined}>
          <strong>{blocked ? t(isWardTower(state.map, selected) ? 'field.wardTower' : 'field.blockedTerrain') : gate ? t('field.destinationHeading', {name:exitLabel(state, gate)}) : here ? t('field.currentPosition') : safe ? t('field.safeArea') : t('field.explorationPoint')}</strong>
          {gate && here && exitFailure?.connectionId === gate.id &&
            <small class="is-warning" role="alert">{exitFailure.message}</small>}
          {exitGridDistance !== null && path && path.length > exitGridDistance &&
            <small>{storyRouteLengthLabel(path.length, exitGridDistance)}</small>}
          {selectionCostLabel ? <small>{worldExit ? t('field.exitCost', {cost:selectionCostLabel}) : selectionCostLabel}</small>
            : here && needsPermit ? <small class="is-warning" role="status">{t('field.permitRequired')}</small>
            : here && gate && !travelBlocked && field && worldExit?.roadProtection?.arrival===false
              ? <small class="is-warning">{t('field.arrivalOutsideRoad')}</small>
            : here && gate && !travelBlocked ? <small>{t('field.arrivalCompact')}</small>
            : !blocked && !here && !path ? <small class="is-warning">{t('field.noApproach')}</small> : null}
          {gate && pathCost && !state.me.openWorldOnly && <small>{t('field.storyExitScope')}</small>}
          {pathWarning && <small class="is-warning" role="status">{pathWarning}</small>}
          {pathWait}
          {stepWait && <small>{stepWait}</small>}
          {pathCost && pathCost.max > 0 && path && showWorldEncounterCost(state, path) &&
            <small>{t('field.worldEncounterCost')}</small>}
        </div>
        <button class="secondary compact" aria-label={t('field.clearSelection')} onClick={clearTarget}>{t('field.clear')}</button>
        {!(gate && here) && <button ref={gate ? exitButton : undefined} aria-describedby={gate ? FIELD_EXIT_DETAILS_ID : undefined} disabled={disabled || blocked || here || !field || !canStartFieldRoute(path)} onClick={()=>walk()}>{worldExit ? t('app.routeWalk', {place:exitLabel(state, worldExit)}) : gate ? t('field.moveToGate') : chosenTargetName ? t('field.namedAction',{name:chosenTargetName,action:t('field.moveHere')}) : t('field.moveHere')}{path && !state.map.safeTown ? state.map.movementCosts ? t(path.length === 1 ? 'field.terrainFpButtonOne' : 'field.terrainFpButton',{count:path.length}) : t(path.length === 1 ? 'field.moveCostOne' : 'field.moveCost',{count:path.length}) : ""}</button>}
        {guardAvailable ? <GuardCenterDialog exitButton={exitButton} exitDetailsId={FIELD_EXIT_DETAILS_ID}
          key={`permit:${state.generation}:${state.epoch}:${state.map.id}:${state.me.id}:${state.location.id}:${selectedGuardCenter.id}`}
          cityName={gate?.targetName} currentGuardDefinition={selectedGuardCenter} gameSessionClient={gameSessionClient}
          admitted={!!entryDocument} actionsAreDisabled={disabled} travelBlocked={travelBlocked}
          travelReason={travelReason} travel={travel}/>
          : gate && here && !needsPermit && <button ref={exitButton} aria-describedby={FIELD_EXIT_DETAILS_ID} disabled={travelBlocked} title={travelReason} onClick={travel}>{t('field.travelTo',{name:exitLabel(state, gate)})} <span aria-hidden="true">↗</span></button>}
      </div>}
      {gate && here && state.me.openWorldOnly && gameSessionClient &&
        <GateChannels key={JSON.stringify([state.me.id,state.generation,state.epoch,gate.id])}
          client={gameSessionClient} state={state} gate={gate} disabled={travelBlocked}
          travel={destinationChannelId=>command(GAME_API_PATH.transitions,{connectionId:gate.id,destinationChannelId})}/>}
      {gate && here && state.me.partyId && <p class="field-unavailable" role="status">{t('field.partyTravelBlocked')}</p>}
      {/* 펼침 상태와 별개로 요청과 결과는 선택한 한 칸에만 속한다. */}
      {gameSessionClient && state.me.exploration && !state.map.safeTown && !blocked && !safe &&
        <details class="field-exploration-options" key={JSON.stringify([
          state.generation, state.epoch, state.me.id, state.location.id, state.map.id, explorationTarget,
        ])}>
          <summary>{t('field.exploreOptions')}</summary>
          <FieldExploration key={JSON.stringify([selected.column, selected.row])}
            onOpenCardStorage={onOpenCardStorage} cardPathAlreadyVisible={showScoutingCardPath}
            currentGameState={state} currentTargetPosition={selected} currentGameClient={gameSessionClient}
            currentActionsDisabled={disabled || healthMovementLocked} submitExplorationCommand={command} />
        </details>}
      {resting && !healthMovementLocked && (!here || gate || showEncounterRest) && <p class="field-unavailable" role="status">{
        showEncounterRest ? t(encounterRestriction) : t(restMovementKey)
      }</p>}
      {firstStepBlocked && !approachWait && !healthMovementLocked && !debt && !here && <p class="field-unavailable" role="status">{t('field.insufficientFp')}{worldExit && <> {t('field.resumeExitWalk',{action:t('app.routeWalk',{place:exitLabel(state,worldExit)})})}</>}</p>}
      {healthMovementLocked && <p class="field-unavailable" role="status">{recoveryGuide(state.me,t)}</p>}
      {monsters.length > 0 && isHealthDepleted(state.me) && <p class="field-unavailable" role="status">{t('field.healthDepleted')}</p>}
      {unavailable && <p class="field-unavailable" role="status">{unavailable}</p>}
    </div>
  </section>;
}

export function FieldPanel({ gameSessionClient, state, selected, disabled, now, select, command, selectedMonsterId,
  previewExit = select, previewFacility = select,
}: Props & {
  gameSessionClient?: Client;
  previewExit?: (exit: State['map']['connections'][number]) => void;
  previewFacility?: (entrance: Position) => void;
}) {
  const { t, locale } = useTranslation();
  state = {...state, map: localizedFieldMap(state.map, locale, t)};
  const monsters = state.monsters.filter(m => m.state !== MONSTER_COOLDOWN_STATE).sort((a, b) => fieldDistance(state.me.position, a.position) - fieldDistance(state.me.position, b.position) || a.id.localeCompare(b.id));
  // 도시에서는 표시할 도보 경로를 한 번만 구해 정렬에도 쓴다. 야외와 동률은 기존 격자 거리 순이다.
  const nearbyExits = state.map.connections.map(gate => {
    const gridDistance = fieldDistance(state.me.position, gate);
    const here = sameCell(gate, state.me.position);
    const route = here ? [] : fieldRoute(state.me.position, gate, state.map);
    const distance = state.map.safeTown ? (route?.length ?? Infinity) : gridDistance;
    return {gate, here, route, distance, gridDistance};
  }).sort((a, b) => a.distance === b.distance ? a.gridDistance - b.gridDistance : a.distance - b.distance);
  function nearbyMonsterStatus(monster: State['monsters'][number]) {
    if (monster.spectatableBattleId) return t('battle.spectatorTitle');
    if (monster.state !== MONSTER_AVAILABLE_STATE) return t('field.unavailable');
    if (monster.disposition === AGGRESSIVE_MONSTER_DISPOSITION) return t('field.aggressiveWarning');
    if (monster.disposition === PASSIVE_MONSTER_DISPOSITION) return t('field.passive');
    return t('field.available');
  }
  function nearbyApproachLabel(target: Position) {
    const route = encounterRoute(state.me.position, target, state.map);
    const distance = fieldDistance(state.me.position, target);
    if (!route?.length || !state.map.movementCosts) return formatEncounterApproachCost(state.map, route, distance);
    // 몬스터가 서 있는 칸은 접근 비용에 포함하지 않는다.
    return nearbyRouteEstimate(route, distance - 1);
  }
  const renderMonster = (m: State["monsters"][number]) => <button key={m.id}
    class={`field-monster nearby-target secondary ${(selectedMonsterId ? selectedMonsterId === m.id : selected && sameCell(selected, m.position)) ? "is-selected" : ""}`}
    aria-pressed={selectedMonsterId ? selectedMonsterId === m.id : !!selected && sameCell(selected, m.position)} onClick={() => select(m.position, m.id)}>
    <FieldDockIcon name="paw"/>
    <span class="nearby-identity">
      <strong class={`monster-name ${m.disposition === AGGRESSIVE_MONSTER_DISPOSITION ? "is-aggressive" : "is-passive"}`}>
        {m.state === MONSTER_AVAILABLE_STATE && !m.spectatableBattleId
          ? fieldMonsterName(localizedMonster(m, locale), t) : monsterName(localizedMonster(m, locale))}
      </strong>
      <span class="nearby-position">{`(${m.position.column}, ${m.position.row})`}</span>
      <small>{nearbyMonsterStatus(m)}</small>
    </span>
    <span class="nearby-route">
      {gridDistanceLabel(fieldDistance(state.me.position, m.position))}
      {m.state === MONSTER_AVAILABLE_STATE && !m.spectatableBattleId && <small>{nearbyApproachLabel(m.position)}</small>}
    </span>
    <span class="nearby-chevron" aria-hidden="true">›</span>
  </button>;
  function waypointRouteLabel(entrance: Position, route = fieldRoute(state.me.position, entrance, state.map), gridDistance?: number) {
    if (sameCell(state.me.position, entrance)) return t('field.currentPosition');
    if (!route?.length) return t('field.noApproach');
    return nearbyRouteEstimate(route, gridDistance);
  }
  function nearbyRouteEstimate(route: Position[], directSteps?: number) {
    const detour = directSteps !== undefined && route.length > directSteps;
    const estimate = fieldMovementEstimate(state.map, route);
    const label = approachEstimateLabel(state.map, route, detour, formatFieldRouteCost(estimate));
    const available = state.me.fp;
    if (state.map.safeTown || !state.map.movementCosts || available === undefined || available >= estimate.max) return label;
    const warning = available < estimate.base
      ? t('field.exitFpShort', {missing: estimate.base - available})
      : t('field.exitFpRisk');
    return <>{label}<span class="waypoint-fp-warning">{warning}</span></>;
  }
  // 안내에 쓰는 경로를 정렬에도 사용한다. 같은 거리의 시설은 지도 순서를 유지한다.
  const currentWaypointBuildings = (state.map.buildings ?? [])
    .filter(building => building.facilityKind !== RESIDENTIAL_FACILITY_KIND)
    .map(building => {
      const here = sameCell(state.me.position, building.entrance);
      const route = state.map.safeTown && !here ? fieldRoute(state.me.position, building.entrance, state.map) : null;
      return {building, here, route, distance: here ? 0 : route?.length ?? Infinity};
    });
  if (state.map.safeTown) currentWaypointBuildings.sort((a,b) => a.distance === b.distance ? 0 : a.distance - b.distance);
  const hasResidents = currentWaypointBuildings.some(({building}) => building.npcs?.length);
  const hasGuild = currentWaypointBuildings.some(({building}) =>
    building.facilityKind === GUILD_FACILITY_KIND && building.facilityId);
  const showStartingGuide = state.map.id === TERRAIN_MAP_ID.iseulon && currentWaypointBuildings.length > 0;
  const reservation = state.reservation;
  const canRespond = state.me.mode === PLAYER_GAME_MODE.reserved && state.location?.roomReady &&
    reservation?.members.includes(state.me.id);
  const reservationDeadlinePassed = !!reservation && now >= reservation.deadline;
  const reservationRenderTime = reservation ? performance.now() : 0;

  // 재접속이나 예약 만료가 화면 갱신보다 먼저 도착해도 이전 버튼으로 수락하지 않는다.
  function submitReservationDecision(acceptPartyEncounter: boolean) {
    if (!reservation || disabled || !canRespond) return;
    const currentState = gameSessionClient ? gameSessionClient.state : state;
    if (!currentState || currentState.me.id !== state.me.id ||
        currentState.generation !== state.generation || currentState.epoch !== state.epoch ||
        currentState.me.mode !== PLAYER_GAME_MODE.reserved || !currentState.location?.roomReady ||
        currentState.location.id !== state.location.id) return;
    const currentReservation = currentState.reservation;
    if (!currentReservation || currentReservation.id !== reservation.id ||
        !currentReservation.members.includes(state.me.id)) return;
    if (acceptPartyEncounter) {
      const elapsedSeconds = (performance.now() - reservationRenderTime) / 1000;
      const serverTime = Math.max(currentState.serverTime ?? now, now + elapsedSeconds);
      if (serverTime >= Math.min(reservation.deadline, currentReservation.deadline) ||
          currentReservation.ready.includes(state.me.id) || isHealthDepleted(currentState.me) ||
          (currentState.me.fp ?? 0) < 0) return;
    }
    const path = acceptPartyEncounter ? GAME_API_PATH.readyEncounter : GAME_API_PATH.cancelEncounter;
    command(path, {reservationId: reservation.id});
  }
  return <section class="card field-panel">
    {state.me.openWorldOnly && activeMarkers(state.me.personalMarkers,state.channel?.id ?? state.map.id,now)
      .filter(marker => isIncense(marker) || marker.kind === LIGHT_MARKER_KIND).map(marker => <p key={marker.id}>
        {t(isIncense(marker) ? 'field.incenseTimer' : 'field.lightTimer',{...marker.position,seconds:Math.ceil(marker.expiresAt-now)})}
        {isIncense(marker) && marker.radius != null && t(fieldDistance(state.me.position,marker.position)<=marker.radius
          ? 'field.incenseInside' : 'field.incenseOutside',{radius:marker.radius})}
      </p>)}
    {state.me.openWorldOnly && !reservation && state.me.worldGuild && researchNotebook({guild:state.me.worldGuild,locale,t})}
    {state.me.openWorldOnly && !reservation && <WorldTracks key={state.me.id} state={state} now={now} disabled={disabled} command={command}/> }
    {reservation ? <div class="field-reservation" aria-label={t('field.preparation')}>
      <h3>{t('field.preparation')}</h3><p role="status">{t('field.readyProgress',{ready:reservation.ready.length,total:reservation.members.length,seconds:Math.max(0,Math.ceil(reservation.deadline-now))})}</p>
      {reservationDeadlinePassed && <p role="status">{t('field.reservationExpired')}</p>}
      <div class="actions"><button disabled={disabled || reservationDeadlinePassed || !canRespond || isHealthDepleted(state.me) || (state.me.fp !== undefined && state.me.fp < 0) || reservation.ready.includes(state.me.id)} onClick={() => submitReservationDecision(true)}>{reservation.ready.includes(state.me.id) ? t('field.waitingParty') : t('field.ready')}</button>
      <button class="secondary" disabled={disabled || !canRespond} onClick={() => submitReservationDecision(false)}>{t('field.cancelReservation')}</button></div>
    </div> : !state.map.safeTown ? <div class="nearby-heading">
      <h3>{t('field.nearby')} <span>{monsters.length}</span></h3>
      <p class="field-subtitle">{t(monsters.length ? 'field.nearbyHelp' : 'field.noMonsters')}</p>
    </div> : <p>{t('city.safeTown')}</p>}
    {state.me.openWorldOnly && state.map.safeTown && !reservation && (hasResidents || hasGuild || showStartingGuide) &&
      <details key={state.map.id}>
        <summary>{t(hasResidents ? 'field.visitTownGuide' : 'field.townGuide')}</summary>
        {showStartingGuide && <ol>
          <li>{state.me.skills?.literacy == null ? t('cards.literacyStart') : t('field.learnedLiteracy',{level:state.me.skills.literacy})}</li>
          <li>{t('field.prepareJelly')}</li>
          {hasGuild && <li>{t('field.fundTravel')}</li>}
        </ol>}
        {hasResidents && <p>{t('field.findResidents')}</p>}
        {hasGuild && <p>{t('field.guildVisitorSale')}</p>}
        {currentWaypointBuildings.flatMap(({building}) => (building.npcs ?? []).map(resident =>
          <button class="secondary compact" key={resident.id} onClick={()=>previewFacility(building.entrance)}>
            {resident.name} · {building.name} ({building.entrance.column}, {building.entrance.row})
          </button>))}
      </details>}
    {currentWaypointBuildings.length ? <><h3>{t('city.facilities')}</h3>{currentWaypointBuildings.map(({building: currentCityBuilding, here, route})=>{
      const help = facilityApproachHelp(state,currentCityBuilding);
      return <button
      key={currentCityBuilding.id} class="field-monster secondary field-waypoint"
      aria-current={here ? 'location' : undefined} onClick={()=>previewFacility(currentCityBuilding.entrance)}>
      <span><FacilitySummary building={currentCityBuilding}/>
        {help && <small>{t(help)}</small>}</span>
      {state.map.safeTown && <span class="waypoint-route">{waypointRouteLabel(currentCityBuilding.entrance, route)}</span>}
    </button>;})}</>:null}
    {state.me.mode === FIELD_MODE && !reservation && state.storyBattles?.map(({battleId,monsterId,name}) =>
      <button key={battleId} class="field-monster secondary" disabled={disabled}
        onClick={() => command(GAME_API_PATH.joinSpectator, {battleId,monsterId})}>
        <strong>{t('battle.storySpectatorTitle',{name})}</strong><span aria-hidden="true">›</span>
      </button>)}
    {monsters.slice(0, NEARBY_LIMIT).map(renderMonster)}
    {monsters.length > NEARBY_LIMIT && <details class="field-details"><summary>{t('field.remainingMonsters',{count:monsters.length-NEARBY_LIMIT})}</summary>{monsters.slice(NEARBY_LIMIT).map(renderMonster)}</details>}
    <details class="field-details" open={!reservation && !state.map.safeTown && !monsters.length && nearbyExits.length > 0}>
      <summary>{t('field.connectedMaps',{count:state.map.connections.length})}</summary>
      {nearbyExits.map(({gate, here, route, gridDistance}) => {
        return <button class="field-monster secondary field-waypoint" aria-current={here ? 'location' : undefined} key={gate.id} onClick={() => previewExit(gate)}>
          <span><MapKindIcon targetMapSafeTown={gate.targetSafeTown}/>{' '}{exitLabel(state, gate)}</span>
          {here ? <strong>{t('field.currentPosition')} <span aria-hidden="true">↗</span></strong>
            : state.map.safeTown ? <span class="waypoint-route">{waypointRouteLabel(gate, route)} <span aria-hidden="true">↗</span></span>
            : <span class="waypoint-route">{gridDistanceLabel(gridDistance)} <span aria-hidden="true">↗</span>
              <small>{waypointRouteLabel(gate, route, gridDistance)}</small>
            </span>}
        </button>;
      })}
      {!state.map.connections.length && <p>{t('field.noConnections')}</p>}
    </details>
  </section>;
}

export function FieldLocationHelp({ walking, guidedRoute, state: currentFieldState, selected: selectedFieldPosition }: Pick<Props, "state" | "selected" | "guidedRoute"> & { walking?: Walking | null }) {
  const { t: translateFieldMessage, locale: currentDisplayLocale } = useTranslation();
  if (!selectedFieldPosition) return null;
  const currentLocalizedMap = localizedFieldMap(currentFieldState.map, currentDisplayLocale, translateFieldMessage);
  const selectedCityBuilding = findCityBuilding(currentLocalizedMap.buildings, selectedFieldPosition);
  // 이동 중에는 확정한 우회 경로를 따른다. 매 화면 갱신마다 새 최단 경로를 찾지 않는다.
  const routeEnd = walking?.route?.at(-1);
  const remainingRoute = routeEnd && walking?.route && !walking.stopping &&
    walking.completed < walking.route.length && sameCell(routeEnd, selectedFieldPosition)
    ? walking.route.slice(walking.completed) : undefined;
  const selectedWalkingRoute = selectedCityBuilding ? null :
    guidedRoute !== undefined ? guidedRoute :
    remainingRoute ?? fieldRoute(currentFieldState.me.position, selectedFieldPosition, currentLocalizedMap);
  const selectedMapConnection = currentLocalizedMap.connections.find(currentMapConnection => sameCell(currentMapConnection, selectedFieldPosition));
  const selectedPositionBlocked = currentLocalizedMap.blocked.some(currentBlockedPosition => sameCell(currentBlockedPosition, selectedFieldPosition));
  const selectedPositionCurrent = sameCell(currentFieldState.me.position, selectedFieldPosition);
  // 출발 전 일반 칸은 확정된 경로와 격자 거리를 비교한다. 이동 중에는 남은 칸만 안내한다.
  const distance = fieldDistance(currentFieldState.me.position, selectedFieldPosition);
  const showsDetour = !walking && !selectedMapConnection && selectedWalkingRoute && selectedWalkingRoute.length > distance;
  // 진행 카드가 같은 출구까지의 남은 거리와 비용을 보여 줄 때만 도움말의 거리를 생략한다.
  const showsExitDistance = remainingRoute && currentLocalizedMap.movementCosts;
  const guard = selectedMapConnection && entryGuard(currentFieldState,selectedMapConnection.id);
  function walkingHelp(count: number) {
    if (guard) return translateFieldMessage(count === 1 ? 'field.guardRouteOne' : 'field.guardRoute', {count});
    if (selectedMapConnection) return translateFieldMessage(count === 1 ? 'field.destinationRouteOne' : 'field.destinationRoute', {count});
    return translateFieldMessage(count === 1 ? 'field.walkRouteOne' : 'field.walkRoute', {count});
  }
  return <div class="field-location-help">
    <p>{translateFieldMessage('field.compactCoordinates', {column: selectedFieldPosition.column, row: selectedFieldPosition.row, height: heightAt(selectedFieldPosition, currentLocalizedMap)})}</p>
    {!selectedCityBuilding && !(guard && selectedPositionCurrent) && <p>{selectedPositionBlocked ? translateFieldMessage(isWardTower(currentLocalizedMap, selectedFieldPosition) ? 'field.wardTowerHelp' : 'field.blockedHelp') : selectedPositionCurrent
      ? translateFieldMessage(selectedMapConnection ? 'field.destinationArrival' : 'field.currentHelp')
      : showsDetour ? translateFieldMessage(distance === 1 ? 'field.detourLengthOne' : 'field.detourLength',
          {distance, count: selectedWalkingRoute.length})
      : selectedWalkingRoute && selectedMapConnection && (!currentLocalizedMap.safeTown || showsExitDistance)
        ? translateFieldMessage(guard ? 'field.guardNextStep' : 'field.destinationNextStep')
      : selectedWalkingRoute ? walkingHelp(selectedWalkingRoute.length)
      : translateFieldMessage('field.noRoute')}</p>}
  </div>;
}

function FacilitySummary({building}: {building: CityBuilding}) {
  const {t} = useTranslation();
  const {title, detail} = facilityLabel(t(`city.${building.facilityKind}`), building.name);
  return <>
    <strong>{title}</strong>
    {detail && <small>{detail}</small>}
    {!!building.npcs?.length && <small>{t('city.staff', {names: building.npcs.map(npc => npc.name).join(', ')})}</small>}
  </>;
}

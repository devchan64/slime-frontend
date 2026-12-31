import {BATTLE_UNIT_SIDE} from '../../client/actorContract';
import {actorSize} from '../terrain/sizes';
import {resolveBattleAttack} from '../../client/battleAttacks';
import {reachableBattlePath} from '../../client/battleMovement';
import {ACTIVE_BATTLE_STATUS, BATTLE_ACTION_TYPE, type BattleOverlayMode} from '../../client/gameContract';
import {isHealthDepleted} from '../../client/health-state.mjs';
import type {Position, State, Unit} from '../../client/types';

type OverlaySelectionInput = {
  state: State;
  mode: BattleOverlayMode | null;
  selectedPosition: Position | null;
  selectedAttackId: string | null;
};

export function battleCellKey(currentCellPosition: Position) {
  return `${currentCellPosition.column},${currentCellPosition.row}`;
}

// 이동 후 예상 공격은 대상이 현재 장면에도 남아 있는 경우에만 표시한다.
function collectArrivalTargets(currentBattleUnits: Unit[], currentTargetEntries: {targetId: string}[] = []) {
  const arrivalTargetCells = new Set<string>();
  for (const currentTargetEntry of currentTargetEntries) {
    const currentTargetUnit = currentBattleUnits.find(currentBattleUnit => currentBattleUnit.id === currentTargetEntry.targetId);
    if (currentTargetUnit) arrivalTargetCells.add(battleCellKey(currentTargetUnit.position));
  }
  return arrivalTargetCells;
}

export function resolveBattleOverlay(currentOverlayInput: OverlaySelectionInput) {
  const {state, mode, selectedPosition, selectedAttackId} = currentOverlayInput;
  const currentBattleState = state.battle;
  const currentBattleUnits = currentBattleState?.units ?? [];
  const availableMoveOptions = mode === BATTLE_ACTION_TYPE.move ? currentBattleState?.tactics.moves ?? [] : [];
  const reachableBattleCells = new Set<string>();
  for (const currentMoveOption of availableMoveOptions) {
    if (currentMoveOption.maxReachableSteps === undefined)
      reachableBattleCells.add(battleCellKey(currentMoveOption.position));
  }
  // 출발 칸을 포함해야 플레이어 발밑에 내부 경계가 생기지 않는다.
  const movingPlayerUnit = currentBattleUnits.find(currentBattleUnit => currentBattleUnit.id === state.me.id);
  if (reachableBattleCells.size && movingPlayerUnit) reachableBattleCells.add(battleCellKey(movingPlayerUnit.position));
  const selectedMove = availableMoveOptions.find(currentMoveOption =>
    selectedPosition?.column === currentMoveOption.position.column && selectedPosition.row === currentMoveOption.position.row);
  const selectedBattlePath = selectedMove && reachableBattlePath(selectedMove);
  const currentAttackOption = currentBattleState?.tactics.canAct && mode === BATTLE_ACTION_TYPE.attack
    ? resolveBattleAttack(currentBattleState, selectedAttackId) : undefined;
  const selectedSkillAction = currentBattleState?.tactics.canAct && mode === BATTLE_ACTION_TYPE.skill
    ? currentBattleState.tactics.skillActions?.find(currentSkillAction => currentSkillAction.actionId === selectedAttackId)
    : undefined;
  const currentTargetEntries = currentAttackOption?.targets ?? selectedSkillAction?.targets ?? [];
  const selectedTargetIds = new Set(currentTargetEntries.map(currentTargetEntry => currentTargetEntry.targetId));
  const targetUnits = new Map<string, Unit>();
  for (const currentBattleUnit of currentBattleUnits) {
    if (selectedTargetIds.has(currentBattleUnit.id) && !isHealthDepleted(currentBattleUnit))
      targetUnits.set(battleCellKey(currentBattleUnit.position), currentBattleUnit);
  }
  return {
    reachableBattleCells, selectedMove, selectedBattlePath, targetUnits,
    playerBattlePosition: movingPlayerUnit?.position,
    activeAttackId: currentAttackOption ? currentAttackOption.actionId : selectedAttackId,
    previewPath: new Set((selectedBattlePath ?? []).map(battleCellKey)),
    arrivalRange: new Set((selectedMove?.attackRange ?? []).map(battleCellKey)),
    arrivalTargets: collectArrivalTargets(currentBattleUnits, selectedMove?.attacks),
    conditionalTargetCells: collectArrivalTargets(currentBattleUnits, selectedMove?.conditionalAttacks),
  };
}

const FAINT_EDGE_ALPHA_LIMIT = 16;
const INNER_RING_RADIUS_RATIO = 0.25;
type AttackFootRing = {position: Position; x:number; y:number; width:number; height:number};

type RingDisplay = {
  scene: unknown;
  visible: boolean;
  active: boolean;
  alpha: number;
  parentContainer?: RingDisplay | null;
};

function isRingDisplayed(display: RingDisplay | undefined): boolean {
  if (!display?.scene || !display.visible || !display.active || !(display.alpha > 0)) return false;
  return !display.parentContainer || isRingDisplayed(display.parentContainer);
}

// 고리 중심을 거의 투명한 픽셀 하나가 가로막을 때만 보정한다. 겹친 실루엣은 기존 순환 선택에 맡긴다.
export function preferVisibleAttackCenter(
  {state,mode,selectedAttackId}: Omit<OverlaySelectionInput,'selectedPosition'>,
  currentFootRing: AttackFootRing, pointerWorldPoint: {x:number;y:number},
  actorPixelAlpha: number, matchedActorCount: number, ringDisplay: RingDisplay | undefined,
) {
  const currentBattleState = state.battle;
  if (mode !== BATTLE_ACTION_TYPE.attack || currentBattleState?.status !== ACTIVE_BATTLE_STATUS || !currentBattleState.tactics?.canAct ||
      !isRingDisplayed(ringDisplay) || selectedAttackId != null ||
      currentBattleState.order[currentBattleState.index] !== state.me.id ||
      matchedActorCount !== 1 || actorPixelAlpha <= 0 || actorPixelAlpha >= FAINT_EDGE_ALPHA_LIMIT) return false;
  const {x,y,width,height,position} = currentFootRing;
  if (width <= 0 || height <= 0 ||
      ((pointerWorldPoint.x-x)*2/width)**2 + ((pointerWorldPoint.y-y)*2/height)**2 > INNER_RING_RADIUS_RATIO**2) return false;
  const currentAttackOption = resolveBattleAttack(currentBattleState,selectedAttackId);
  if (currentAttackOption.actionId !== null) return false;
  const occupyingBattleUnits = currentBattleState.units.filter(currentBattleUnit =>
    battleCellKey(currentBattleUnit.position) === battleCellKey(position));
  const [currentTargetUnit] = occupyingBattleUnits;
  return occupyingBattleUnits.length === 1 && currentTargetUnit.side === BATTLE_UNIT_SIDE.enemy &&
    !isHealthDepleted(currentTargetUnit) && actorSize(currentTargetUnit).scale < 1 &&
    currentAttackOption.targets.some(attackTarget => attackTarget.targetId === currentTargetUnit.id);
}

type RepeatInput = Omit<OverlaySelectionInput,'selectedPosition'>;

// 두 중형 적 중 앞쪽 한 명의 픽셀만 맞은 경우에 한해 다음 입력용 키를 만든다.
export function coveredCenterKey({state, mode, selectedAttackId}: RepeatInput,
  ring: AttackFootRing, display: RingDisplay | undefined, front: Position,
  at: {x:number;y:number}, cameraOrigin: {x:number;y:number}, rotation:number, zoom:number) {
  const battle = state.battle;
  if (mode !== BATTLE_ACTION_TYPE.attack || selectedAttackId != null ||
      battle?.status !== ACTIVE_BATTLE_STATUS || !battle.tactics?.canAct ||
      battle.order[battle.index] !== state.me.id || !battle.id ||
      battle.turnId == null || battle.version == null || !isRingDisplayed(display)) return;
  if (ring.width <= 0 || ring.height <= 0 ||
      ((at.x-ring.x)*2/ring.width)**2 + ((at.y-ring.y)*2/ring.height)**2 > INNER_RING_RADIUS_RATIO**2) return;
  const action = resolveBattleAttack(battle,null);
  if (action.actionId !== null || action.targets.length !== 2) return;
  const pair = [front,ring.position].map(position => battle.units.filter(unit =>
    battleCellKey(unit.position) === battleCellKey(position)));
  if (pair.some(([unit,...others]) => !unit || others.length || unit.side !== BATTLE_UNIT_SIDE.enemy ||
      isHealthDepleted(unit) || actorSize(unit).scale !== 1 ||
      !action.targets.some(target => target.targetId === unit.id))) return;
  if (pair[0][0].id === pair[1][0].id) return;
  return JSON.stringify([battle.id,battle.turnId,battle.version,state.me.id,rotation,zoom,
    cameraOrigin.x,cameraOrigin.y,ring.x,ring.y,...pair.map(([unit])=>[unit.id,battleCellKey(unit.position)])]);
}

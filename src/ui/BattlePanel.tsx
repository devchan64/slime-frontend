import {battleSlots} from '../client/battleLoadout';
import {battleMutation} from '../client/monsterText';
import {partySurrenderStatus} from '../client/encounter-contract.mjs';
import {battleSwingNotice} from "../client/battleSwingNotice";
import {battleSporeNotices} from "../client/battleSporeNotice";
import {type BattleOverlayMode, ACTIVE_BATTLE_STATUS, PREPARING_BATTLE_STATUS, PHYSICAL_ACTIVITY_SKILL, BATTLE_ACTION_TYPE, ATTACK_SKILL_ID} from '../client/gameContract';
import {reserveBands} from '../client/movementReserve';
import {reachableBattlePath} from '../client/battleMovement';
import {SAENYEOK_SEASON} from '../client/worldSeriesContract';
import {BASIC_ATTACK_OUT_OF_RANGE, PRESERVE_STRIKE, AP_BATTLE_VERSION, NO_TARGET_HINT, SKILL_REQUIREMENTS, basicAttackLimit, attackHint, battleAttackOptions, LONGSWORD_SKILL_IDS, selectBattleAttack, skillBlockerMessage} from '../client/battleAttacks';
import {SkillDefenseNotice} from './SkillActionProgression';
import {GameOptionSwitch} from './GameOptionSwitch';
import { turnPlaque, PLAQUE_HEIGHT } from "@slime/engine/battle/turnPlaque";
import {isHealthDepleted} from '../client/health-state.mjs';
import {formatSkillEffectPreview,formatDamageRange} from '../client/skillEffectText';
import {BorrowedExclusionNotice} from './BorrowedParticipation';
import { watchTurnIdle } from "./turnIdleNotice";
import { localizedSkill, selfActionMessage, CHARGE_ACTION, escortMessages, escortActionLabels } from "../client/skillText";
import type { State } from "../client/types";
import { actionPoints, battleActionCosts, turnEndForecast } from "./battleActionPoints";
import { localizedBattle } from '../client/monsterText';
import { useTranslation } from '../i18n';
import { BattleUnitDetails } from "./BattleUnitDetails";
import { BattleActionPoints } from "./BattleActionPoints";
import { healthDisplay } from "../game/terrain/healthDisplay";
import { TerrainLegend } from "./TerrainLegend";
import { useEffect, useRef, useState } from "preact/hooks";
import { battleRecordName, rosterUnitLabel, attackTargetLabel, resolveConfirmedAction, findLivingBattleUnitAt, defaultBattleMode, singleAttackTarget, availableSkillAction, type BattleMode } from "./battleSelection";
import type { Battle, Position, Unit } from "../client/types";
import {BATTLE_UNIT_SIDE} from '../client/actorContract';
import {isWaterTerrainKind} from '../game/terrain/terrainContract';

type Mode = BattleMode;

function interceptorId({targetId, actualTargetId}: {targetId: string; actualTargetId?: string}) {
  return actualTargetId !== targetId ? actualTargetId : undefined;
}

const STANCE_LABELS: Record<string, string> = {
  neutral: 'battle.stanceNeutral', offense: 'battle.stanceOffense', defense: 'battle.stanceDefense',
};
const LABELS: Record<string, string> = {
  STANCE: 'battle.stance',
  SKILL: "battle.skills", MOVE: "battle.move", ATTACK: "battle.attack", GUARD: "battle.guard", END_TURN: "battle.endTurn", WAIT: "battle.wait", SURRENDER: "battle.surrenderVote",
};
const same = (a: Position, b: Position | null) => !!b && a.column === b.column && a.row === b.row;
type TurnEndPreview = {actor: Unit; cost: number; carry: boolean};

export function BattleConfirmation({ movement, turnEnd, title, summary, disabled, close, confirm, confirmButtonLabel, alternateButtonLabel, alternateConfirmAction, alternateActionDisabled, alternateActionDetail }: {
  title: string; summary: string; disabled: boolean; close: () => void; confirm: () => void;
  movement?: {route:string; count:number; ap?:number; movedSteps?:number; nextMoveExtra?:number; targetSummary:string};
  turnEnd?: TurnEndPreview;
  confirmButtonLabel?: string; alternateButtonLabel?: string; alternateConfirmAction?: () => void; alternateActionDisabled?: boolean; alternateActionDetail?: string;
}) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const submitted = useRef(false);
  useEffect(() => {
    const previous = document.activeElement;
    const element = dialog.current!;
    element.showModal();
    return () => { element.close(); if (previous instanceof HTMLElement && previous.isConnected) previous.focus(); };
  }, []);
  function turnOption(guard: boolean, label?: string, detail?: string) {
    const unavailable = guard && alternateActionDisabled;
    const cost = guard ? turnEnd?.cost : 0;
    const forecast = turnEnd && cost !== undefined && !unavailable
      ? turnEndForecast(turnEnd.actor, cost, turnEnd.carry) : undefined;
    return <>
      <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
        {guard ? <path d="M12 2 21 6V11Q21 18 12 22Q3 18 3 11V6Z M8 12l3 3 5-6"/> : <path d="M4 5l8 7-8 7M12 5l8 7-8 7"/>}
      </svg>
      <span class="battle-end-copy"><strong>{label}</strong><span>{detail}</span></span>
      <span class="battle-end-cost"><b>{t('battle.endCost',{cost:cost ?? 0})}</b>
        {forecast !== undefined && <span>{t('battle.endForecast',{count:forecast})}</span>}
      </span>
    </>;
  }
  return <dialog ref={dialog} class="battle-confirm-dialog" aria-labelledby="battle-confirm-title" aria-describedby="battle-confirm-description"
    onCancel={event => { event.preventDefault(); close(); }}>
    <h2 id="battle-confirm-title">{title}
      {movement?.ap !== undefined && <span class="battle-end-balance">{t('battle.remainingAp')} {movement.ap}</span>}
      {turnEnd && <span class="battle-end-balance">{t('battle.remainingAp')} {turnEnd.actor.ap}</span>}
    </h2>
    <p id="battle-confirm-description">{alternateConfirmAction ? t('battle.turnEndPrompt') : summary}</p>
    {movement && <>
      {movement.movedSteps !== undefined && movement.count > 0 && movement.nextMoveExtra !== undefined && movement.nextMoveExtra > 0 &&
        <p>{t('battle.moveSurchargeIncluded', {
          step:movement.movedSteps + 1, extra:movement.nextMoveExtra,
        })}</p>}
      {movement.movedSteps !== undefined && movement.nextMoveExtra !== undefined && movement.count > 1 &&
        <p>{t('battle.moveProgressiveRange', {
          first: movement.movedSteps + 1, last: movement.movedSteps + movement.count,
        })}</p>}
      <p class="battle-move-targets">{movement.targetSummary}</p>
      <details class="battle-move-route">
        <summary>{t('battle.routeDetails',{count:movement.count})}</summary>
        <p>{movement.route}</p>
      </details>
    </>}
    {alternateConfirmAction ? <>
      <div class="battle-end-options">
        <button class="secondary battle-end-option" disabled={disabled} onClick={() => {
          if (disabled || submitted.current) return;
          submitted.current = true;
          confirm();
        }}>{turnOption(false, confirmButtonLabel, t('battle.plainEndDetail'))}</button>
        <button class="secondary battle-end-option battle-end-guard" disabled={disabled || alternateActionDisabled} onClick={() => {
        if (disabled || alternateActionDisabled || submitted.current) return;
        submitted.current = true;
        alternateConfirmAction();
        }}>{turnOption(true, alternateButtonLabel, alternateActionDetail)}</button>
      </div>
      <div class="battle-end-footer"><button class="secondary" autoFocus onClick={close}>{t('battle.cancel')}</button></div>
    </> : <div class="battle-confirm-actions">
      <button class="secondary" autoFocus onClick={close}>{t('battle.cancel')}</button>
      <button disabled={disabled} onClick={() => {
        if (disabled || submitted.current) return;
        submitted.current = true;
        confirm();
      }}>{confirmButtonLabel ?? t('battle.confirm')}</button>
    </div>}
  </dialog>;
}

// 전투 기록과 지도 번호를 유지하기 위해 원본 유닛과 턴 순서는 변경하지 않는다.
function showBattleRosterUnit(currentBattleUnit: Battle['units'][number]) {
  return currentBattleUnit.side !== BATTLE_UNIT_SIDE.ally || !isHealthDepleted(currentBattleUnit);
}

export function BattleTurnOrder({ battle, selected, disabled, select }: {
  battle: Battle; selected: Position | null; disabled: boolean; select: (position: Position) => void;
}) {
  const { t, locale } = useTranslation();
  const units = localizedBattle(battle, locale).units;
  const upcoming = battle.order.findIndex((id, index) => index > battle.index && units.some(u => u.id === id && !isHealthDepleted(u)));
  return <nav class="battle-map-order" aria-label={t('battle.turnOrder')}>
    {battle.order.map((id, index) => {
      const unit = units.find(u => u.id === id);
      if (!unit || !showBattleRosterUnit(unit)) return null;
      const current = index === battle.index;
      const isSelectedBattleUnit = !isHealthDepleted(unit) && same(unit.position, selected);
      const plaque = turnPlaque(index + 1, isSelectedBattleUnit);
      const turnStatus = current ? t('battle.orderCurrent') : index === upcoming ? t('battle.orderNext') : undefined;
      const side = unit.side === BATTLE_UNIT_SIDE.ally ? t('battle.ally') : t('battle.enemy');
      const turnLabel = [turnStatus, index + 1, side, unit.name].filter(Boolean).join(' · ');
      return <button key={id} class="secondary" aria-current={current ? 'step' : undefined}
        aria-label={turnLabel} aria-pressed={isSelectedBattleUnit} disabled={disabled || isHealthDepleted(unit)}
        onClick={() => select(unit.position)}>
        <span class="turn-rank">
          {turnStatus && <small>{turnStatus}</small>}
          <img src={plaque.url} width={plaque.width} height={PLAQUE_HEIGHT} alt={String(index + 1)} />
        </span>
        {unit.name}
      </button>;
    })}
  </nav>;
}

// 한 칸은 기본 비용을 낸 뒤 추가 비용으로 음수가 되어도 도착한다. 여러 칸은 합계만으로 중도 정지를 배제할 수 없다.
// 추가 비용이 확정된 지형에서는 기본 비용보다 최솟값이 크다.
function guaranteedArrivalAp(actor: Unit, move: Battle['tactics']['moves'][number], carryRemainingPoints: boolean) {
  const ap = actor.ap;
  const {apCost: baseApCost, minimumApCost, maximumApCost, expectedApCost, apAfter} = move;
  if (move.maxReachableSteps !== undefined || ap === undefined || baseApCost === undefined ||
      minimumApCost === undefined || maximumApCost === undefined || expectedApCost === undefined ||
      ![ap, baseApCost, minimumApCost, maximumApCost].every(Number.isSafeInteger) || !Number.isFinite(expectedApCost) ||
      baseApCost <= 0 || baseApCost > minimumApCost || minimumApCost > expectedApCost || expectedApCost > maximumApCost || baseApCost > ap) return;
  const lastPathPosition = move.path.at(-1);
  if (!lastPathPosition || !same(lastPathPosition, move.position) || move.cost !== move.path.length) return;
  const mayOverspendAp = maximumApCost > ap;
  if (mayOverspendAp && (!carryRemainingPoints || move.path.length !== 1 ||
      Math.abs(actor.position.column - lastPathPosition.column) + Math.abs(actor.position.row - lastPathPosition.row) !== 1)) return;
  if (apAfter !== undefined && (minimumApCost !== maximumApCost || apAfter !== ap - minimumApCost)) return;
  return { minimumRemainingAp: ap - maximumApCost, maximumRemainingAp: ap - minimumApCost };

}

export function BattlePanel({ movingRows, brokenLongsword, me, battle, actor, selected, disabled, select, execute, onMode, monsterLoreLevel = 0 }: {
  movingRows?: readonly number[];
  brokenLongsword?: boolean;
  me: State["me"]; battle: Battle; monsterLoreLevel?: number; actor: string; selected: Position | null; disabled: boolean;
  onMode?: (mode: BattleOverlayMode | null, selectedAttackId: string | null) => void;
  select: (p: Position | null) => void; execute: (type: string, targetId?: string, selectedActionIdentifier?: string, requestedAutomaticState?: boolean, skillTargetPosition?: Position) => void;
}) {
  const { t, locale } = useTranslation();
  battle = localizedBattle(battle, locale);
  const fallenAllyNames = battle.units.filter(currentBattleUnit => !showBattleRosterUnit(currentBattleUnit)).map(currentBattleUnit => currentBattleUnit.name);
  // 연출은 저장된 유닛 인덱스를 사용하므로 참가 명단 사본만 행동 순서에 맞춘다.
  const ranks = new Map(battle.order.map((id, index) => [id, index]));
  const visibleRosterUnits = battle.units.filter(showBattleRosterUnit).sort((left, right) =>
    (ranks.get(left.id) ?? ranks.size) - (ranks.get(right.id) ?? ranks.size));
  const currentOwnedUnit = battle.units.find(currentUnitRecord => currentUnitRecord.id === actor && currentUnitRecord.side === BATTLE_UNIT_SIDE.ally);
  const currentAutomaticEnabled = currentOwnedUnit?.automaticPlay === true;
  const apBattle = battle.rulesVersion === AP_BATTLE_VERSION;
  const healthLabel = (unit: Battle["units"][number]) => {
    const display = healthDisplay(unit, monsterLoreLevel);
    return t(display.labelKey, display.values);
  };
  const [selectedMode, setMode] = useState<Mode | null>(() => defaultBattleMode(battle, actor));
  const [idleNotice, setIdleNotice] = useState(false);
  const [surrenderDialogOpen, setSurrenderDialogOpen] = useState(false);
  const [skillsOpen, setSkillsOpen] = useState(false);
  const [selectedAttackId, setSelectedAttackId] = useState<string | null>(null);
  const preserve = battle.tactics.preserveStrike;
  const availableAttackOptions = battleAttackOptions(battle, t('battle.preserveStrike'));
  const activeAttackOption = selectBattleAttack(availableAttackOptions, selectedAttackId);
  const currentAttackTargets = activeAttackOption.targets;
  const showAttackOptions = availableAttackOptions.some(currentAttackOption => currentAttackOption.actionId !== null);
  const menuSkillIdentifiers = (me.battleSkillLoadout ?? []).filter(currentSkillId => !LONGSWORD_SKILL_IDS.includes(currentSkillId) &&
    (currentSkillId !== PHYSICAL_ACTIVITY_SKILL || currentOwnedUnit?.basicAttackAvailable !== false));
  const actionSlots = battleSlots(battle.tactics.battleActionLoadout, me.battleActionLoadout);
  const [selectedSkill, setSelectedSkill] = useState<string | null>(null);
  // 턴 종료 확인 중에도 이전 행동과 대상은 유지해 취소 시 그대로 복귀한다.
  const [pendingMode, setPendingMode] = useState<Mode | null>(null);
  const mode = pendingMode ?? selectedMode;
  useEffect(() => { setPendingMode(null); setSurrenderDialogOpen(false); }, [battle.id, battle.turnId, battle.version, battle.status]);
  const selectAttackTarget = (selectedTargetPosition: Position) => {
    select(selectedTargetPosition);
    setPendingMode(null);
  };
  const canActNow = !currentAutomaticEnabled && battle.tactics.canAct && battle.order[battle.index] === actor;
  const [selectedActionIdentifier, setSelectedActionIdentifier] = useState<string | null>(null);
  const overlayMode = !canActNow || disabled || battle.status !== ACTIVE_BATTLE_STATUS ? null
    : skillsOpen ? (selectedActionIdentifier ? BATTLE_ACTION_TYPE.skill : null)
    : mode === BATTLE_ACTION_TYPE.move || mode === BATTLE_ACTION_TYPE.attack ? mode : null;
  const overlayAction = skillsOpen ? selectedActionIdentifier : activeAttackOption.actionId;
  useEffect(() => { onMode?.(overlayMode, overlayAction); }, [overlayMode, overlayAction]);
  useEffect(() => { setSelectedActionIdentifier(null); }, [battle.id, battle.version, skillsOpen, selectedSkill]);
  useEffect(() => {
    const next = defaultBattleMode(battle, actor);
    setSelectedAttackId(null);
    setMode(next); setSurrenderDialogOpen(false); setSkillsOpen(false);
    select(next === BATTLE_ACTION_TYPE.attack ? singleAttackTarget(battle) : null);
  }, [battle.id, battle.turnId, battle.moved, battle.acted, apBattle ? battle.version : null, canActNow, battle.status]);
  useEffect(() => {
    setIdleNotice(false);
    if (!canActNow || disabled || battle.status !== ACTIVE_BATTLE_STATUS) return;
    return watchTurnIdle(document, setIdleNotice);
  }, [battle.id, battle.turnId, battle.status, canActNow, disabled]);
  const chooseMode = (next: Mode) => {
    setSkillsOpen(false);
    setSelectedAttackId(null);
    const automaticTarget = next === BATTLE_ACTION_TYPE.attack ? singleAttackTarget(battle) : null;
    select(automaticTarget);
    setMode(next);
    setPendingMode(null);
  };
  if (battle.status === PREPARING_BATTLE_STATUS) return <section class="card">
    <BorrowedExclusionNotice currentExcludedEntries={battle.excludedBorrowedParticipants ?? []}/>
    <h3>{t('battle.preparing')}</h3><p>{t('battle.preparingHelp')}</p>
  </section>;
  const player = battle.units.find(u => u.id === actor && u.side === BATTLE_UNIT_SIDE.ally);
  const partySurrenderVote = partySurrenderStatus(battle, actor);
  const wards = battle.units.filter(unit => unit.ward && !isHealthDepleted(unit));
  // 방어 대상이 하나로 특정될 때만 행동 순서와 같은 유닛 이름을 안내한다.
  const wardTargets = wards.length === 1 && !wards[0].swarm
    ? battle.units.filter(unit => unit.side === BATTLE_UNIT_SIDE.enemy && !unit.ward && !isHealthDepleted(unit))
    : [];
  const swing = battleSwingNotice(battle.units, player?.position);
  const current = battle.units.find(u => u.id === battle.order[battle.index]);
  const currentActionCosts = battleActionCosts(battle.tactics, current?.ap);
  const carryRemainingPoints = battle.apRecoveryPolicyVersion === 2;
  const manualSaenyeok = me.achievementSeasonId === SAENYEOK_SEASON && apBattle &&
    !currentAutomaticEnabled && current?.id === actor && battle.tactics.canAct;
  const currentRulesMessage = current?.basicAttackAvailable === false
    ? t(carryRemainingPoints ? 'battle.movementRulesFloor' : 'battle.movementRules')
    : manualSaenyeok && carryRemainingPoints && battle.tactics.basicAttackApCost !== undefined
      ? t('battle.saenyeokCarry', {cost: currentActionCosts.basicAttackApCost})
      : t(carryRemainingPoints ? 'battle.apRulesFloor' : 'battle.apRules', {cost: currentActionCosts.basicAttackApCost});
  const guardCostValues = {cost: currentActionCosts.guardApCost};
  const currentGuardIdentifier = battle.tactics.guardActionId;
  const guardSkillLabel = currentGuardIdentifier === ATTACK_SKILL_ID.longswordGuard
    ? t('battle.swordGuard') : t('battle.bodyGuard');
  const guardEffect = t('battle.guardSkillPower', {...guardCostValues, percent: (battle.tactics.guardReduction ?? 0) / 100});
  const guardSkillSummary = currentGuardIdentifier
    ? guardSkillLabel + ' · ' + guardEffect
    : t('battle.noGuardSkill');
  const endTurnSummary = battle.tactics.skillDefense ? guardSkillSummary : currentActionCosts.canGuard
    ? t('battle.turnEndChoice', guardCostValues)
    : t('battle.guardEndUnavailable', guardCostValues);
  const own = !currentAutomaticEnabled && battle.tactics.canAct && current?.id === actor;
  const parry = battle.tactics.skillActions?.find(entry => entry.actionId === ATTACK_SKILL_ID.longswordParry);
  const parryHint = t('battle.parryHint') + (parry?.restTurns ? ' ' + t('battle.parryRest') : '');
  const attackHintKey = attackHint(battle, currentAttackTargets.length > 0, brokenLongsword, me.achievementSeasonId === SAENYEOK_SEASON);
  const apExhausted = own && battle.status === ACTIVE_BATTLE_STATUS && !!current && (actionPoints(current)?.value ?? 1) <= 0;
  const hasMenuActions = actionSlots ? battle.tactics.skillActions?.some(action =>
    actionSlots.includes(action.actionId) && !LONGSWORD_SKILL_IDS.includes(action.skillId)) : !!menuSkillIdentifiers.length;
  const swordActionsOnly = actionSlots ? !!actionSlots.length && actionSlots.every(id =>
    id === ATTACK_SKILL_ID.longswordGuard || battle.tactics.skillActions?.some(action =>
      action.actionId === id && LONGSWORD_SKILL_IDS.includes(action.skillId)))
    : !!me.battleSkillLoadout?.length && me.battleSkillLoadout.every(id => LONGSWORD_SKILL_IDS.includes(id));
  const canMove = (apBattle || !battle.moved) && battle.tactics.moves.length > 0;
  // 검술 편성은 장착 무기를 보장하지 않는다. 서버가 기본 검술의 요건 미충족을 알리면 일반 안내를 유지한다.
  const swordUnavailable = battle.tactics.skillActions?.some(action =>
    action.actionId === ATTACK_SKILL_ID.longswordCut && action.unavailableReason === SKILL_REQUIREMENTS);
  const manualSwordTurn = swordActionsOnly && !brokenLongsword && own && !disabled &&
    !currentAutomaticEnabled && !apExhausted && mode === BATTLE_ACTION_TYPE.move;
  const explainSword = manualSwordTurn && !swordUnavailable;
  const showSwordRequirements = manualSwordTurn && swordUnavailable;
  // 장비·신체 조건 중 어느 쪽이 부족한지는 응답만으로 알 수 없어 대체 공격만 안내한다.
  const suggestBasicAttack = showSwordRequirements && apBattle && current?.basicAttackAvailable !== false &&
    activeAttackOption.actionId === null && (attackHintKey === null || (attackHintKey === NO_TARGET_HINT && canMove));
  const showSwordHint = explainSword && attackHintKey === null;
  const suggestApproach = explainSword && canMove && attackHintKey === NO_TARGET_HINT;
  const explainBasic = manualSaenyeok && current && !brokenLongsword && activeAttackOption.actionId === null;
  function attackLimitMessage(limit: NonNullable<ReturnType<typeof basicAttackLimit>>) {
    return limit === BASIC_ATTACK_OUT_OF_RANGE ? t(limit) : t(limit, {cost: currentActionCosts.basicAttackApCost});
  }
  const currentLimit = explainBasic && attackHintKey && basicAttackLimit(battle, current);
  const attackMessage = currentAutomaticEnabled ? t('battle.automaticActiveHelp')
    : currentLimit ? attackLimitMessage(currentLimit)
    : suggestApproach ? t('battle.swordApproach') : attackHintKey && t(attackHintKey);
  const move = battle.tactics.moves.find(m => same(m.position, selected));
  const currentSelectedBlocked = selected !== null && battle.blocked.some(currentBlockedPosition => same(currentBlockedPosition, selected));
  const currentSelectedTerrain = battle.field.cells?.find(currentTerrainCell => same(currentTerrainCell, selected))?.terrain;
  const currentSelectedWater = currentSelectedTerrain !== undefined && isWaterTerrainKind(currentSelectedTerrain);
  const moveHint = currentSelectedBlocked && !move
    ? t(currentSelectedWater ? 'battle.blockedWater' : 'field.blockedTerrain')
    : t('battle.moveHint');
  const currentReachablePath = move ? reachableBattlePath(move) : [];
  const movementStopsEarly = move?.maxReachableSteps !== undefined;
  const currentRouteSummary = move && t(movementStopsEarly ? 'battle.limitedMoveRoute' : 'battle.moveRoute', {
    count: currentReachablePath.length,
    path: currentReachablePath.map(currentPathCell => `(${currentPathCell.column}, ${currentPathCell.row})`).join(' → '),
  });
  function formatMoveCostLabel() {
    if (!move || movementStopsEarly) return '';
    if (move.expectedApCost !== undefined) {
      const preview = battle.tactics.movedSteps !== undefined && move.minimumApCost !== undefined
        ? t('battle.moveApRange', {min:move.minimumApCost, max:move.maximumApCost!, expected:move.expectedApCost})
        : t('battle.terrainApPreview', {base:move.apCost!, expected:move.expectedApCost, max:move.maximumApCost!});
      const coversMaximum = current?.ap !== undefined && move.maximumApCost !== undefined && current.ap >= move.maximumApCost;
      const arrival = apBattle && canActNow && currentOwnedUnit && battle.status === ACTIVE_BATTLE_STATUS
        ? guaranteedArrivalAp(currentOwnedUnit, move, carryRemainingPoints) : undefined;
      if (arrival) {
        const { minimumRemainingAp, maximumRemainingAp } = arrival;
        const balance = minimumRemainingAp === maximumRemainingAp
          ? t('battle.arrivalAp', { remaining: minimumRemainingAp })
          : t('battle.arrivalApRange', { minimum: minimumRemainingAp, maximum: maximumRemainingAp });
        return ' · ' + preview + ' · ' + balance + (minimumRemainingAp < 0 ? ' · ' + t('battle.arrivalDebt') : '');
      }
      return ' · ' + preview + (coversMaximum ? '' : ' · ' + t('battle.terrainApStopWarning'));
    }
    if (move.apCost === undefined || move.apAfter === undefined) return '';
    return ' · ' + t('battle.apPreview', {cost:move.apCost, remaining:move.apAfter});
  }
  const currentMoveCostLabel = formatMoveCostLabel();
  const moveDestination = move ? t(movementStopsEarly ? 'battle.requestedCell' : 'battle.destinationCell',
    {column:move.position.column,row:move.position.row,count:currentReachablePath.length}) : '';
  const attackTargetName = (currentTargetUnit: Battle['units'][number], isSecondStrike = false) =>
    isSecondStrike ? attackTargetLabel(battle, currentTargetUnit, me.achievementSeasonId, true)
      : rosterUnitLabel(battle, currentTargetUnit, visibleRosterUnits, me.achievementSeasonId);
  const target = findLivingBattleUnitAt(battle, selected);
  const attack = currentAttackTargets.find(a => a.targetId === target?.id);
  const windPathPreview = battle.tactics.skillActions?.find(entry =>
    entry.actionId === ATTACK_SKILL_ID.longswordWindPath && entry.actionId === activeAttackOption.actionId
  )?.targets.find(entry => entry.targetId === target?.id);
  const windPathSummary = windPathPreview?.affectedTargetIds?.map(identifier => {
    const affectedBattleUnit = battle.units.find(unit => unit.id === identifier);
    const affectedTargetEntry = currentAttackTargets.find(entry => entry.targetId === identifier);
    if (!affectedBattleUnit || !affectedTargetEntry) return '';
    return attackTargetName(affectedBattleUnit) + intercepted(affectedTargetEntry) + ' · '
      + t('battle.expectedDamage', {damage:formatDamageRange(affectedTargetEntry)});
  }).join(' / ');
  const [secondSwordTarget, setSecondSwordTarget] = useState<string | null>(null);
  const [reservedSwordCell, setReservedSwordCell] = useState<Position | null>(null);
  useEffect(() => { setReservedSwordCell(null); setSecondSwordTarget(null); }, [battle.id, battle.version, battle.turnId]);
  const secondTargetUnits = battle.units.filter(currentBattleUnit => attack?.secondTargetIds?.includes(currentBattleUnit.id));
  const secondAttackTarget = secondTargetUnits.find(currentBattleUnit => currentBattleUnit.id === secondSwordTarget)
    ?? (secondTargetUnits.length === 1 ? secondTargetUnits[0] : undefined);
  const secondAttackPreview = currentAttackTargets.find(currentTargetEntry => currentTargetEntry.targetId === secondAttackTarget?.id);
  const confirmedBattleAction = resolveConfirmedAction({
    mode, canAct: own, hasMove: !!move,
    targetId: attackHintKey === null ? attack?.targetId : undefined,
    actionId: activeAttackOption.actionId,
  });
  const valid = confirmedBattleAction !== null && (mode !== BATTLE_ACTION_TYPE.attack ||
    activeAttackOption.actionId !== ATTACK_SKILL_ID.longswordDouble || !!secondAttackTarget);
  const attackButtonLabel = activeAttackOption.name ?? t('battle.attack');
  function attackInstructions() {
    if (attack && target && valid) {
      return t('battle.selectedAttackHint', {target: attackTargetName(target), action: attackButtonLabel});
    }
    return t(showAttackOptions ? 'battle.attackActionHint' : 'battle.attackHint');
  }
  const automaticAllyTurn = battle.status === ACTIVE_BATTLE_STATUS && current?.side === BATTLE_UNIT_SIDE.ally && current.id !== actor && current.automaticPlay === true;
  const actionConfirmationVisible = !surrenderDialogOpen && pendingMode !== null && valid;
  const slottedSkill = !actionSlots && selectedSkill && menuSkillIdentifiers.includes(selectedSkill) ? selectedSkill : null;
  const skillAction = availableSkillAction(battle, actor, slottedSkill, slottedSkill ? me.skills[slottedSkill] : 0);
  const skillActionNames = new Map(Object.values(me.skillDefinitions ?? {}).flatMap(skill =>
    skill.actions?.map(currentAttackAction =>
      [currentAttackAction.actionId,currentAttackAction.name] as const) ?? []));
  function logAction(event: Battle['log'][number], index:number) {
    const path = event.path?.map(point => `(${point.column}, ${point.row})`).join(' → ');
    const moving = me.achievementSeasonId === SAENYEOK_SEASON && movingRows?.includes((battle.logOffset ?? 0) + index);
    const movement = path ? t(moving ? 'battle.logMoving' : 'battle.logMove', {path}) : '';
    if (event.action === BATTLE_ACTION_TYPE.move && movement && !event.escortEffect) return movement;

    let label = LABELS[event.action] ? t(LABELS[event.action]) : event.action;
    if (event.escortEffect) label = t(escortActionLabels[event.escortEffect]);
    else if (event.action === BATTLE_ACTION_TYPE.stance && event.actionId && Object.hasOwn(STANCE_LABELS, event.actionId))
      label = t(STANCE_LABELS[event.actionId]);
    else if (event.action === BATTLE_ACTION_TYPE.autoPlay) label = t(event.enabled ? 'battle.automaticEnabledLog' : 'battle.automaticDisabledLog');
    else if (event.action === BATTLE_ACTION_TYPE.attack && event.actionId === PRESERVE_STRIKE) label = t('battle.preserveStrike');
    else if (event.action === BATTLE_ACTION_TYPE.skill && event.actionId) label = skillActionNames.get(event.actionId) ?? label;
    return movement ? `${label} · ${movement}` : label;
  }
  const recordedUnitName = (recordedUnitId: string) => battleRecordName(battle, recordedUnitId, me.achievementSeasonId);
  const name = (id: string) => {
    const unit = battle.units.find(candidate => candidate.id === id);
    return unit ? attackTargetName(unit) : id;
  };
  // 전투기록이 화면 아래에 있어도 이번 턴에 누가 누구를 도왔는지 알 수 있게 한다.
  const latestEscortAction = [...battle.log].reverse().find(currentLogEntry =>
    currentLogEntry.turnId === battle.turnId && currentLogEntry.escortEffect && currentLogEntry.targetId);
  function intercepted(preview: {targetId: string; actualTargetId?: string}) {
    const id = interceptorId(preview);
    return id ? ' · ' + t('battle.interceptedBy', {name:name(id)}) : '';
  }
  const arrivalLimit = explainBasic && move && basicAttackLimit(battle, current, move);
  const targetAvailability = movementStopsEarly ? t('battle.moveStopsEarly', {count: currentReachablePath.length}) : [
    move?.attacks.length && t('battle.arrivalTargetNames', {names: move.attacks.map(a => name(a.targetId)).join(', ')}),
    move?.conditionalAttacks?.length && t('battle.conditionalTargetNames', {names: move.conditionalAttacks.map(currentAttackOption => name(currentAttackOption.targetId) + intercepted(currentAttackOption)).join(', ')}),
  ].filter(Boolean).join(' · ') || (arrivalLimit ? t('battle.saenyeokArrival', {reason:attackLimitMessage(arrivalLimit)}) : t('battle.noArrivalTargets'));
  const visibleBands = mode === BATTLE_ACTION_TYPE.move
    ? Object.entries(reserveBands).filter(([id]) => battle.tactics.moves.some(option => option.apReserve === id))
    : [];
  const moveTargetSummary = !movementStopsEarly && move?.apReserve && Object.hasOwn(reserveBands, move.apReserve)
    ? t(reserveBands[move.apReserve].label) + ' · ' + targetAvailability
    : targetAvailability;
  return <>
    <BorrowedExclusionNotice currentExcludedEntries={battle.excludedBorrowedParticipants ?? []}/>
  <section class="card battle-panel battle-control-card" aria-label={t('battle.controls')}>
    <div class="battle-control-heading">
      <span class={`battle-turn-indicator${own ? " is-own-turn" : ""}`}>{own ? t('battle.myTurn') : t('battle.waiting')}</span>
      {player && <div class="battle-player-health" role="status" aria-live="polite" aria-atomic="true">
        <strong>{player.name}</strong><span>HP {player.hp} / {player.maxHp}</span>
        <progress value={player.hp} max={player.maxHp} aria-label={t('battle.healthLabel', {name:player.name})} />
      </div>}
      {player && me.fp != null && battle.status === ACTIVE_BATTLE_STATUS &&
        <small title={t('battle.fpHelp')}>
          FP {me.fp} · {battle.participants[0] === actor ? t('battle.fpOwnTurn') : t('battle.fpMember')}
          {me.fp < 0 && <> · {t('battle.fpDebt')}</>}
        </small>}
    {apBattle && currentOwnedUnit && battle.status === ACTIVE_BATTLE_STATUS && (
      <GameOptionSwitch label={t('battle.automaticSwitchLabel')} checked={currentAutomaticEnabled}
        title={t('battle.automaticManualHelp')}
        disabled={disabled || (!currentAutomaticEnabled && isHealthDepleted(currentOwnedUnit))}
        onToggle={() => execute(BATTLE_ACTION_TYPE.autoPlay, undefined, undefined, !currentAutomaticEnabled)}/>
    )}
    </div>
<div class="battle-command-area">
    <BattleActionPoints battle={battle} selected={selected} />
    {partySurrenderVote && partySurrenderVote.count > 0 && <p class="battle-action-hint" role="status">
      {t(partySurrenderVote.agreed ? 'battle.fleeVoteRecorded' : 'battle.fleeVotePending',
        {count:partySurrenderVote.count, total:partySurrenderVote.total})}
    </p>}
    {latestEscortAction?.escortEffect && latestEscortAction.targetId && <p class="battle-action-hint" role="status">
      {name(latestEscortAction.unitId)} · {t(escortActionLabels[latestEscortAction.escortEffect])} → {name(latestEscortAction.targetId)}
      {' · '}{t(escortMessages[latestEscortAction.escortEffect])}
    </p>}
    {wards.length > 0 && <p class="battle-action-hint">
      {wards.some(unit => unit.swarm) ? t('battle.swarmLinks')
        : wardTargets.length === 1 && wards[0].name && wardTargets[0].name
          ? t('battle.wardTargets', {ward:wards[0].name, leader:wardTargets[0].name})
          : t('battle.wardActive')}
    </p>}
    {battle.status === ACTIVE_BATTLE_STATUS && battleSporeNotices(battle.units).map(currentSporeNotice => (
      <p key={currentSporeNotice.id} class="battle-action-hint battle-danger" role="status">
        {t(currentSporeNotice.key, currentSporeNotice.noticeParameters)}
      </p>
    ))}
    {battle.status === ACTIVE_BATTLE_STATUS && swing.groups.size > 0 && <div role="status">
      {player && !isHealthDepleted(player) && <p class={swing.count ? "battle-action-hint battle-danger" : "battle-action-hint"}>
        {swing.count ? t('battle.swingHere', {count: swing.count}) : t('battle.swingOutside')}
      </p>}
      {Array.from(swing.groups, ([cells, names]) => <p key={cells} class="battle-action-hint battle-danger">
        {t('battle.nextSwing', {name: names.join(' · '), cells})}
      </p>)}
    </div>}
    {player?.healthRecoveryPending && <p class="battle-action-hint" role="status">{t("battle.recoveryPending")}</p>}
    <p id={!own || apExhausted ? "battle-attack-reason" : undefined} class={`battle-action-hint${apExhausted ? " battle-ap-exhausted" : ""}`} role="status" aria-live="polite">{automaticAllyTurn ? t('battle.automaticAllyTurn', {name: current.name}) : currentAutomaticEnabled ? t('battle.automaticActiveHelp') : apExhausted ? t("battle.apExhausted") : !own ? t('battle.waitFor',{name:current?.name ?? t('battle.participant')}) : skillsOpen ? t(hasMenuActions ? 'battle.selectSkillHelp' : actionSlots?.length ? 'battle.noMenuActions' : 'battle.noSlottedSkills') : mode === BATTLE_ACTION_TYPE.move ? moveHint : mode === BATTLE_ACTION_TYPE.attack ? attackInstructions() : t('battle.endHint')}</p>
    {own && !skillsOpen && mode === BATTLE_ACTION_TYPE.move && !apExhausted && battle.tactics.movedSteps !== undefined &&
      <div class="battle-range-legend" role="group" aria-label={t('battle.moveBudgetLegend')}>
        <span>{battle.tactics.nextMoveExtra
          ? t('battle.movementPace', {count:battle.tactics.movedSteps, extra:battle.tactics.nextMoveExtra})
          : t('battle.movementBasePace', {count:battle.tactics.movedSteps})}</span>
        {visibleBands.map(([id, band]) => <span key={id}>
          <i class="range-key range-key-move" style={{background: '#' + band.color.toString(16)}} aria-hidden="true" />
          {t(band.label)}
        </span>)}
      </div>}
    {own && !skillsOpen && mode === BATTLE_ACTION_TYPE.move && move && <div class="battle-move-choice">
      <span role="status">{moveDestination}{currentMoveCostLabel}</span>
      <span>{moveTargetSummary}</span>
      <button class="secondary compact" onClick={()=>{setPendingMode(null);select(null);}}>{t('battle.clearSelection')}</button>
      <button class="compact" disabled={disabled} onClick={()=>setPendingMode(mode)}>{t('battle.confirmAction',{action:t('battle.move')})}</button>
    </div>}
    <div class="battle-button-toolbar">
    <div class="battle-mode-buttons" role="group" aria-label={t('battle.actions')}>
      {([BATTLE_ACTION_TYPE.move, BATTLE_ACTION_TYPE.attack] as Mode[]).map(value => <button
        class="secondary" aria-pressed={own && !skillsOpen && mode === value}
        disabled={disabled || !own || (value === BATTLE_ACTION_TYPE.move && !canMove) || (value === BATTLE_ACTION_TYPE.attack && attackHintKey !== null)}
        title={value === BATTLE_ACTION_TYPE.attack && attackMessage ? attackMessage : undefined}
        aria-describedby={value === BATTLE_ACTION_TYPE.attack && attackMessage ? "battle-attack-reason" : undefined}
        onClick={() => chooseMode(value)}>{t(LABELS[value])}</button>)}
    <div class="battle-skill-column"><button class="secondary" disabled={disabled || !own || (!actionSlots && !menuSkillIdentifiers.length && !!me.battleSkillLoadout?.length)}
      aria-describedby={showSwordHint || showSwordRequirements ? "battle-sword-hint" : suggestApproach ? "battle-attack-reason" : undefined}
      aria-expanded={skillsOpen} aria-controls="battle-skill-selection" onClick={() => { setSkillsOpen(!skillsOpen); setPendingMode(null); }}>{t("battle.skills")}</button></div>
    </div>
    <div class="battle-end-column"><button class={`${mode === BATTLE_ACTION_TYPE.endTurn ? "" : "secondary"}${apExhausted ? " battle-end-suggested" : ""}`}
      aria-pressed={mode === BATTLE_ACTION_TYPE.endTurn} disabled={disabled || !own} aria-haspopup="dialog" onClick={() => setPendingMode(BATTLE_ACTION_TYPE.endTurn)}>{t('battle.endTurn')}</button></div>
    <div class="battle-submit-row">
      <button class="secondary battle-surrender" disabled={disabled || partySurrenderVote?.agreed} aria-haspopup="dialog"
        onClick={() => { setPendingMode(null); setSurrenderDialogOpen(true); }}>{t('battle.surrender')}</button>
    </div>
    </div>
    </div>
    {own && battle.tactics.stance && battle.tactics.stanceCost !== undefined && <details class="battle-stance">
      <summary>{t('battle.stance')} · {t(STANCE_LABELS[battle.tactics.stance])} · {t('battle.stanceCost', {cost:battle.tactics.stanceCost})}</summary>
      {!battle.tactics.stanceOptions?.length && <p>{t('battle.stanceFirst')}</p>}
      {battle.tactics.stanceOptions?.map(option => <div key={option.actionId} class="battle-stance-option">
        <button class="secondary compact" disabled={disabled} onClick={() => {
          setPendingMode(null);
          setSelectedAttackId(null);
          execute(BATTLE_ACTION_TYPE.stance, undefined, option.actionId);
        }}>{t(STANCE_LABELS[option.actionId])} · {t('battle.stanceAfter', {ap:option.apAfter})}</button>
        <span>{t('battle.stanceRates', {outgoing:option.outgoing, incoming:option.incoming})}</span>
        {[{label:t('battle.basicAttack'), targets:option.attacks},
          {label:t('battle.preserveStrike'), targets:option.preserveAttacks}].map(({label, targets}) =>
          <span key={label}>{label} · {targets.length ? targets.map(entry =>
            name(entry.actualTargetId ?? entry.targetId) + ' ' + formatDamageRange(entry)).join(', ') : t('battle.stanceUnavailable')}</span>)}
      </div>)}
    </details>}
    {(showSwordHint || showSwordRequirements) && <p id="battle-sword-hint" class="battle-action-hint">
      {t(suggestBasicAttack ? 'battle.swordBasicAlternative' :
        showSwordRequirements ? 'battle.swordRequirements' : 'battle.swordAttackMenu')}
    </p>}
    {showSwordRequirements && <details class="battle-action-hint">
      <summary>{t('battle.swordHelp')}</summary>
      <p>{t('battle.swordCheck')}</p>
      <p>{t('equipment.repairWorkshop')}</p>
    </details>}
    {own && !!battle.tactics.pointCells?.length && <div class="skill-loadout-options">
      <span>{t('battle.pointHint')} · {battle.tactics.pointApCost} AP</span>
      {battle.tactics.pointCells.map(currentPointCell => <button class="secondary compact" disabled={disabled}
        onClick={() => {setPendingMode(null); setReservedSwordCell(currentPointCell);}}>
        {t('battle.pointCell', currentPointCell)}</button>)}
    </div>}
    {own && parry?.unavailableReason && !parry.targets.length &&
      <p class="battle-action-hint" role="status">{parry.name} · {t(skillBlockerMessage(parry.unavailableReason))}</p>}
    {own && attackMessage && !apExhausted && <p class="battle-action-hint" id="battle-attack-reason" role="status">{t('battle.attack')} · {attackMessage}</p>}
    {skillsOpen && <section id="battle-skill-selection" class="battle-skill-selection" aria-label={t("battle.skillSelection")}>
      {!actionSlots && <div class="skill-loadout-options">{menuSkillIdentifiers.map((id, index) => {
        const definition = me.skillDefinitions?.[id];
        if (!definition) throw new Error(`등록된 스킬 정의가 없습니다: ${id}`);
        const skill = localizedSkill(definition, locale);
        return <button class="secondary" aria-pressed={selectedSkill === id} key={id} disabled={disabled || !own}
          onClick={() => setSelectedSkill(id)}>{index + 1}. {skill.name} · Lv. {me.skills[id]}</button>;
      })}</div>}
      {!actionSlots && selectedSkill && menuSkillIdentifiers.includes(selectedSkill) && <p>{localizedSkill(me.skillDefinitions![selectedSkill], locale).description}</p>}
      {slottedSkill === PHYSICAL_ACTIVITY_SKILL ? <>
        <p role="status">{t("battle.basicAttackSkillHelp")}</p>
        <button disabled={disabled || !skillAction} onClick={() => { if (skillAction) chooseMode(skillAction); }}>{t("battle.attack")}</button>
      </> : <BattleSkillActionPanel targetName={attackTargetName} selectedActionIdentifier={selectedActionIdentifier} setSelectedActionIdentifier={setSelectedActionIdentifier} key={`${battle.id}:${battle.version}:${slottedSkill}`} currentBattleState={battle}
        actionSlots={actionSlots} selectedSkillIdentifier={slottedSkill} selectedTargetPosition={selected} currentActionsDisabled={disabled || !own}
        selectTargetPosition={select} executeSkillCommand={execute} /> }
    </section>}
    {!skillsOpen && mode === BATTLE_ACTION_TYPE.attack && <section class="attack-targets" aria-label={t('battle.targetSelection')}>
      {showAttackOptions && <div class="skill-loadout-options" role="group" aria-label={t('battle.attackType')}>
        {availableAttackOptions.map(currentAttackOption => <button key={currentAttackOption.actionId ?? 'basic'} class="secondary"
          aria-pressed={activeAttackOption.actionId === currentAttackOption.actionId}
          disabled={disabled || !own || !currentAttackOption.targets.length}
          onClick={() => {
            setPendingMode(null);
            setSelectedAttackId(currentAttackOption.actionId);
            if (!currentAttackOption.targets.some(currentTargetEntry => currentTargetEntry.targetId === target?.id))
              select(singleAttackTarget(battle,currentAttackOption.actionId));
          }}>{currentAttackOption.name ?? t('battle.basicAttack')}{currentAttackOption.apCost !== undefined && ` · ${currentAttackOption.apCost} AP`}
          {'unavailableReason' in currentAttackOption && currentAttackOption.unavailableReason &&
            ' · ' + t(skillBlockerMessage(currentAttackOption.unavailableReason))}</button>)}
      </div>}
      {preserve && showAttackOptions && <p>
        {t('battle.preserveStrike')} · {t(preserve.preservation === 'intact' ? 'battle.preserveIntact' : 'battle.preserveNormal')}
        {' · '}{preserve.usable ? t('battle.preserveLevel', {level:preserve.level})
          : t(preserve.learned ? 'battle.preserveLocked' : 'battle.preserveUnlearned')}
        {preserve.insufficientAp && ' · ' + t(preserve.maximumTooLow ? 'battle.preserveMaximum' : 'battle.preserveBalance')}
      </p>}
      <SkillDefenseNotice currentSkillAction={battle.tactics.skillActions?.find(
        currentActionEntry => currentActionEntry.actionId === activeAttackOption.actionId,
      )} />
      {activeAttackOption.actionId === ATTACK_SKILL_ID.longswordReturnWind && <p>{t('battle.returnWindHint')}</p>}
      {activeAttackOption.actionId === ATTACK_SKILL_ID.longswordWindPath && <p>{t('battle.windPathHint')}</p>}
      {windPathSummary && <p>{windPathPreview?.affectedCells?.map(cell => `(${cell.column}, ${cell.row})`).join(' → ')} · {windPathSummary}</p>}
      {activeAttackOption.actionId === ATTACK_SKILL_ID.longswordParry && <p>{parryHint}</p>}
      {activeAttackOption.actionId === ATTACK_SKILL_ID.longswordDisengage && <p>{t('battle.disengageHint')}</p>}
      {activeAttackOption.actionId === ATTACK_SKILL_ID.longswordDouble && <div class="skill-loadout-options">
        <span>{t('battle.doubleHint')}</span>
        {secondTargetUnits.map(currentSecondUnit => <button class="secondary compact" disabled={disabled}
          aria-pressed={secondAttackTarget?.id === currentSecondUnit.id} onClick={() => setSecondSwordTarget(currentSecondUnit.id)}>
          {attackTargetName(currentSecondUnit, true)}</button>)}
      </div>}
      <div class="battle-target-heading"><h4>{t('battle.targetCount',{count:currentAttackTargets.length})}</h4>
        {attack && target && <div class="battle-target-actions">
          <button class="secondary compact" onClick={() => { setPendingMode(null); select(null); }}>{t('battle.clearSelection')}</button>
          <button class={`compact${actionConfirmationVisible && mode === BATTLE_ACTION_TYPE.attack ? "" : " secondary"}`} aria-haspopup="dialog" disabled={disabled || !own || !valid || (!apBattle && battle.acted)}
            onClick={() => setPendingMode(mode)}>{attackButtonLabel}</button>
        </div>}
      </div>
      {currentAttackTargets.length === 0 && <p>{t('battle.noAttackTargets')}</p>}
      <div class="attack-candidates" aria-label={t('battle.attackCandidates')}>
        {currentAttackTargets.map(candidate => {
          const unit = battle.units.find(u => u.id === candidate.targetId)!;
          return <button key={unit.id} class="secondary compact" aria-pressed={target?.id === unit.id}
            disabled={disabled || !own || (!apBattle && battle.acted)}
            onClick={() => selectAttackTarget(unit.position)}>
              <span class="battle-target-name"><strong>{attackTargetName(unit)}</strong>{unit.worldMutation && <small>{battleMutation(unit,t)}</small>}{target?.id === unit.id && <small>{t('battle.selected')}</small>}</span>
              <span class="battle-target-info">{healthLabel(unit)}{intercepted(candidate)} · {t('battle.expectedDamage',{damage:formatDamageRange(candidate)})}{candidate.apCost !== undefined && current?.ap !== undefined && <> · {t('battle.apPreview',{cost:candidate.apCost,remaining:current.ap-candidate.apCost})}</>}</span>
            </button>;
        })}
      </div>
    </section>}
    {idleNotice && <div class="battle-idle-notice" role="status" aria-live="polite">{t("battle.idleTurnNotice")}</div>}
  </section>
  <section class="card battle-help-card" aria-label={t('battle.help')}>

    {target && <BattleUnitDetails unit={target} displayName={attackTargetName(target)} monsterLoreLevel={monsterLoreLevel} />}
    {apBattle && currentOwnedUnit && !currentAutomaticEnabled && <p class="battle-context-help">{t('battle.automaticManualHelp')}</p>}
    {!skillsOpen && mode === BATTLE_ACTION_TYPE.attack && <p class="battle-context-help">{t('battle.attackHelpDetail')}</p>}
    {!skillsOpen && mode !== null && <>
    {mode === BATTLE_ACTION_TYPE.move && <div class="battle-range-legend" role="group" aria-label={t('battle.movementLegend')}>
      {!visibleBands.length && <span><i class="range-key range-key-move" aria-hidden="true" />{t('battle.moveTiles')}</span>}
      <span><i class="range-key range-key-path" aria-hidden="true"/>{t('battle.pathLine')}</span>
      <span>{t('battle.blockedLegend')}</span>
      {move && !movementStopsEarly && <span><i class="range-key range-key-arrival" aria-hidden="true" />{t('battle.arrivalLine')}</span>}
    </div>}
    <div class="battle-command-content">{mode !== BATTLE_ACTION_TYPE.attack && <div class="command-preview" aria-live="polite">
      {mode === BATTLE_ACTION_TYPE.move ? move ? (movementStopsEarly ? currentRouteSummary : t('battle.moveSummary',{count:move.path.length})) : t('battle.chooseTile')
        : apBattle ? endTurnSummary : battle.acted ? t('battle.endAfterAction') : t('battle.autoGuardHelp')}
    </div>}
    {mode === BATTLE_ACTION_TYPE.move && move && !movementStopsEarly && <div class="arrival-preview" aria-live="polite">

      {battle.acted && !apBattle ? <p>{t('battle.moveEndsTurn')}</p> : <>
        <p>{t('battle.arrivalRange',{range:current?.range?.join('~') ?? ''})}</p>
        {move.attacks.length ? <ul>{move.attacks.map(a => <li>{name(a.targetId)}{intercepted(a)} · {t('battle.expectedDamage',{damage:formatDamageRange(a)})}</li>)}</ul>
          : <p>{moveTargetSummary}</p>}
        <small>{t('battle.moveOnly')}</small>
      </>}
    </div>}
    </div></>}
    <div class="battle-help-sections">
    <section class="battle-status-details" aria-label={t('battle.turnUnits')}><div class="battle-status">
    <p class="battle-round-summary">{t('battle.roundStatus',{round:battle.round,name:current?.name ?? t('battle.participant')})}</p>
    {apBattle ? <p>{currentRulesMessage}</p> : <p>{t('battle.actionUsage',{move:t(battle.moved ? 'battle.used' : 'battle.once'),action:t(battle.acted ? 'battle.used' : 'battle.once')})}<br />{t('battle.legacyActionHelp')}</p>}

    </div>
    </section>
    <section class="battle-terrain-help"><h4>{t('battle.terrainControls')}</h4><div class="battle-help-content"><TerrainLegend field={battle.field} storySceneId={battle.storySceneId} />{Boolean(battle.field.bridges?.length) && <p>{t('battle.bridgeTerrainHelp')}</p>}<p>{t(own && !apExhausted ? 'battle.terrainHelp' : 'battle.cameraHelp')}</p></div></section>
    <div class="battle-secondary">
    <section class="battle-roster-details"><h4>{t('battle.unitCount',{count:visibleRosterUnits.length})}</h4>
    <div class="units" aria-label={t('battle.units')}>
      {visibleRosterUnits.map(u => <button class="secondary unit-row" disabled={isHealthDepleted(u)} onClick={() => { setPendingMode(null); select(u.position); }}>
        <span>{u.side === BATTLE_UNIT_SIDE.ally ? t('battle.ally') : t('battle.enemy')} · {attackTargetName(u)}</span>
        {u.protectingId && <span>{t('battle.protecting',{name:name(u.protectingId)})}</span>}
        {u.protectedById && <span>{t('battle.protectedBy',{name:name(u.protectedById)})}</span>}
        <span>{healthLabel(u)}
          {u.magicBarrier && ' · ' + t('battle.barrierStatus',{amount:u.magicBarrier})}
          {u.magicWeakness && ' · ' + t('battle.weaknessStatus',{amount:u.magicWeakness})}{u.worldMutation && ` · ${battleMutation(u,t)}`}{u.stance && ` · ${t(STANCE_LABELS[u.stance])}`}{u.guard ? ` · ${t('battle.guard')}` : ""}</span>
      </button>)}
    </div>
    </section>
    <section class="battle-records"><h4>{t('battle.logCount',{count:battle.log.length})}</h4>
      <div role="status" aria-atomic="true">{fallenAllyNames.length > 0 && <strong class="battle-exit-summary">{t('battle.allyExitSummary',{names:fallenAllyNames.join(', ')})}</strong>}</div>
      <ol class="battle-log">
      {battle.log.map((event, index) => <li key={`${event.turnId}-${index}`}><span class="battle-log-turn">{t('battle.turnNumber',{turn:event.turnId})} · </span>{recordedUnitName(event.unitId)} · {logAction(event, index)}
        {event.apCost !== undefined && event.apAfter !== undefined ? ` · ${t('battle.apPreview',{cost:event.apCost,remaining:event.apAfter})}` : ''}{event.movementStopped ? ` · ${t('battle.terrainMovementStopped')}` : ''}{event.autoGuard ? ` · ${t('battle.autoGuard')}` : ""}{event.intendedTargetId && ' · ' + t('battle.interceptedFor',{name:recordedUnitName(event.intendedTargetId)})}
        {event.targetId && (event.escortEffect
          ? ' → ' + recordedUnitName(event.targetId) + ' · ' + t(escortMessages[event.escortEffect])
          : event.damage == null ? ' → ' + recordedUnitName(event.targetId)
          : t('battle.logDamage',{name:recordedUnitName(event.targetId),damage:String(event.damage)}))}
        {event.healing != null && ' · ' + t('battle.logHealing',{amount:event.healing})}
        {event.protectionEnded?.map(end => <span> · {recordedUnitName(end.actorId)} → {recordedUnitName(end.targetId)} · {t('battle.release' + end.reason[0].toUpperCase() + end.reason.slice(1))}</span>)}</li>)}
    </ol>{battle.log.length === 0 && <p>{t('battle.emptyLog')}</p>}</section>

    </div>
    </div>
  </section>
  {reservedSwordCell && own && <BattleConfirmation title={t('battle.pointCell', reservedSwordCell)}
    summary={t('battle.pointHint') + ' · ' + battle.tactics.pointApCost + ' AP'} disabled={disabled}
    close={() => setReservedSwordCell(null)} confirm={() => {
      execute(BATTLE_ACTION_TYPE.skill, undefined, ATTACK_SKILL_ID.longswordPoint, undefined, reservedSwordCell);
      setReservedSwordCell(null);
    }} />}
  {surrenderDialogOpen && !partySurrenderVote?.agreed && <BattleConfirmation
    title={t('battle.confirmSurrender')} summary={partySurrenderVote
      ? t('battle.fleeUnanimous') + ' ' + t('battle.surrenderConfirmation') : t('battle.surrenderConfirmation')}
    disabled={disabled} close={() => setSurrenderDialogOpen(false)}
    confirm={() => { setSurrenderDialogOpen(false); execute(BATTLE_ACTION_TYPE.surrender); }} />}
  {actionConfirmationVisible && mode && <BattleConfirmation
    title={t('battle.confirmAction',{action:mode === BATTLE_ACTION_TYPE.attack && activeAttackOption.name ? activeAttackOption.name : t(LABELS[mode])})}
    movement={mode === BATTLE_ACTION_TYPE.move && currentRouteSummary ? {
      movedSteps:battle.tactics.movedSteps, nextMoveExtra:movementStopsEarly ? undefined : battle.tactics.nextMoveExtra,
      route:currentRouteSummary, count:currentReachablePath.length, ap:current?.ap, targetSummary:moveTargetSummary,
    } : undefined}
    summary={mode === BATTLE_ACTION_TYPE.move && move ? moveDestination + currentMoveCostLabel
      : mode === BATTLE_ACTION_TYPE.attack && target && attack ?
        (activeAttackOption.actionId === ATTACK_SKILL_ID.longswordParry ? parryHint + ' ' : '')
        + (activeAttackOption.actionId === ATTACK_SKILL_ID.longswordReturnWind ? t('battle.returnWindHint') + ' ' : '')
        + (windPathSummary || attackTargetName(target) + intercepted(attack) + ' · ' + t('battle.expectedDamage',{damage:formatDamageRange(attack)}))
        + (secondAttackPreview && secondAttackTarget ? ' / ' + attackTargetName(secondAttackTarget) + intercepted(secondAttackPreview)
          + ' · ' + t('battle.expectedDamage',{damage:formatDamageRange(secondAttackPreview)}) : '')
        + (attack.apCost !== undefined && current?.ap !== undefined ? ' · ' + t('battle.apPreview',{cost:attack.apCost,remaining:current.ap-attack.apCost}) : '')
      : apBattle ? endTurnSummary : battle.acted ? t('battle.endNoGuard') : t('battle.endWithGuard')}
    turnEnd={apBattle && mode === BATTLE_ACTION_TYPE.endTurn && current && (!battle.tactics.skillDefense || currentGuardIdentifier)
      ? {actor:current, cost:currentActionCosts.guardApCost, carry:carryRemainingPoints} : undefined}
    confirmButtonLabel={apBattle && mode === BATTLE_ACTION_TYPE.endTurn ? t('battle.plainEndTurn') : undefined}
    alternateButtonLabel={currentGuardIdentifier ? guardSkillLabel : t('battle.guardEndTurn')}
    alternateActionDetail={!currentActionCosts.canGuard ? t('battle.guardEndDisabledDetail')
      : currentGuardIdentifier ? t('battle.endReduction', {percent:(battle.tactics.guardReduction ?? 0) / 100})
      : t('battle.guardEndDetail')}
    alternateActionDisabled={!currentActionCosts.canGuard}
    alternateConfirmAction={apBattle && mode === BATTLE_ACTION_TYPE.endTurn && (!battle.tactics.skillDefense || currentGuardIdentifier) ? () => {
      setPendingMode(null);
      if (currentGuardIdentifier) execute(BATTLE_ACTION_TYPE.skill, undefined, currentGuardIdentifier);
      else execute(BATTLE_ACTION_TYPE.guard);
    } : undefined}
    disabled={disabled || !valid} close={() => {
      setPendingMode(null);
      // 공격 취소 시 현재 표시와 대상은 유지하고 지도 반복 선택 이력만 새로 시작한다.
      if (pendingMode === BATTLE_ACTION_TYPE.attack) onMode?.(overlayMode, overlayAction);
    }}
    confirm={() => {
      if (disabled || !confirmedBattleAction) return;
      setPendingMode(null);
      execute(confirmedBattleAction.type, confirmedBattleAction.targetId, confirmedBattleAction.actionId, undefined, mode === BATTLE_ACTION_TYPE.attack ? secondAttackTarget?.position : undefined);
    }} />}
  </>;
}

function BattleSkillActionPanel({targetName, actionSlots, selectedActionIdentifier, setSelectedActionIdentifier, currentBattleState, selectedSkillIdentifier, selectedTargetPosition, currentActionsDisabled, selectTargetPosition, executeSkillCommand}: {
  targetName: (unit: Battle['units'][number]) => string;
  actionSlots?: string[];
  selectedActionIdentifier: string | null; setSelectedActionIdentifier: (id: string) => void;
  currentBattleState: Battle; selectedSkillIdentifier: string | null; selectedTargetPosition: Position | null; currentActionsDisabled: boolean;
  selectTargetPosition: (selectedTargetPosition: Position | null) => void;
  executeSkillCommand: (selectedCommandType: string, selectedTargetIdentifier?: string, selectedActionIdentifier?: string, requestedAutomaticState?: boolean, skillTargetPosition?: Position) => void;
}) {
  const {t} = useTranslation();

  const [skillConfirmationVisible, setSkillConfirmationVisible] = useState(false);
  const options = currentBattleState.tactics.skillActions ?? [];
  const currentSkillActions = actionSlots
    ? actionSlots.flatMap(id => options.filter(action => action.actionId === id && !LONGSWORD_SKILL_IDS.includes(action.skillId)))
    : options.filter(action => action.skillId === selectedSkillIdentifier);
  const skillPreview = (entry: typeof currentSkillActions[number]['targets'][number]) => {
    const message = selfActionMessage(selectedActionEntry?.effect);
    if (message) return t(message);
    const recipient = currentBattleState.units.find(unit => unit.id === interceptorId(entry));
    return (recipient ? t('battle.interceptedBy',{name:targetName(recipient)}) + ' · ' : '') + formatSkillEffectPreview(entry,t);
  };
  const selectedActionEntry = currentSkillActions.find(currentActionEntry => currentActionEntry.actionId === selectedActionIdentifier);
  const selectedTargetUnit = findLivingBattleUnitAt(currentBattleState, selectedTargetPosition);
  const selectedTargetPreview = selectedActionEntry?.targets.find(currentTargetEntry => currentTargetEntry.targetId === selectedTargetUnit?.id);
  const currentActingUnit = currentBattleState.units.find(currentUnitEntry => currentUnitEntry.id === currentBattleState.order[currentBattleState.index]);
  return <>
    {selectedSkillIdentifier && !currentSkillActions.length && <p role="status">{t('battle.skillPreviewOnly')}</p>}
    <div class="skill-loadout-options">{currentSkillActions.map(currentActionEntry => <button class="secondary" key={currentActionEntry.actionId}
      disabled={currentActionsDisabled || !currentActionEntry.targets.length} aria-pressed={selectedActionIdentifier === currentActionEntry.actionId}
      title={!currentActionEntry.targets.length ? t(skillBlockerMessage(currentActionEntry.unavailableReason)) : undefined}
      onClick={() => {
        setSelectedActionIdentifier(currentActionEntry.actionId); setSkillConfirmationVisible(false);
        const singleTargetIdentifier = currentActionEntry.targets.length === 1 ? currentActionEntry.targets[0].targetId : null;
        selectTargetPosition(currentBattleState.units.find(currentUnitEntry => currentUnitEntry.id === singleTargetIdentifier)?.position ?? null);
      }}>{currentActionEntry.name} · {currentActionEntry.apCost} AP
        {currentActionEntry.unavailableReason && ' · ' + t(skillBlockerMessage(currentActionEntry.unavailableReason))}</button>)}</div>
    {currentSkillActions.length > 0 && currentSkillActions.every(currentActionEntry => !currentActionEntry.targets.length && !currentActionEntry.unavailableReason) && <p role="status">{t('battle.skillUnavailable')}</p>}
    {selectedActionEntry?.actionId===ATTACK_SKILL_ID.longswordHarassingCut && <p>{t('player.actionHarassingCut')}</p>}
    {selectedActionEntry?.actionId === CHARGE_ACTION && <p>{t('battle.chargeEffect')}</p>}
    <SkillDefenseNotice currentSkillAction={selectedActionEntry} />
    {selectedActionEntry && <section class="attack-targets" aria-label={t('battle.targetSelection')}>
      <div class="battle-target-heading"><h4>{t('battle.targetCount', {count: selectedActionEntry.targets.length})}</h4>
        {selectedTargetPreview && <button class="compact" disabled={currentActionsDisabled} aria-haspopup="dialog"
          onClick={() => setSkillConfirmationVisible(true)}>{t('battle.useSkillAction')}</button>}
      </div>
      <div class="attack-candidates">{selectedActionEntry.targets.map(currentTargetEntry => {
        const currentTargetUnit = currentBattleState.units.find(currentUnitEntry => currentUnitEntry.id === currentTargetEntry.targetId);
        if (!currentTargetUnit) throw new Error('스킬 대상 유닛을 찾을 수 없습니다.');
        return <button class="secondary compact" key={currentTargetEntry.targetId} disabled={currentActionsDisabled}
          aria-pressed={selectedTargetUnit?.id === currentTargetEntry.targetId}
          onClick={() => {selectTargetPosition(currentTargetUnit.position); setSkillConfirmationVisible(false);}}>
          <strong>{targetName(currentTargetUnit)}</strong> · {skillPreview(currentTargetEntry)}
          {selectedTargetUnit?.id === currentTargetEntry.targetId && <small> · {t('battle.selected')}</small>}
        </button>;
      })}</div>
    </section>}
    {skillConfirmationVisible && selectedActionEntry && selectedTargetPreview && selectedTargetUnit && <BattleConfirmation
      title={t('battle.confirmAction', {action: selectedActionEntry.name})}
      summary={`${targetName(selectedTargetUnit)} · ${skillPreview(selectedTargetPreview)} · ${t('battle.apPreview', {cost: selectedActionEntry.apCost, remaining: (currentActingUnit?.ap ?? 0) - selectedActionEntry.apCost})}`}
      disabled={currentActionsDisabled} close={() => setSkillConfirmationVisible(false)}
      confirm={() => {setSkillConfirmationVisible(false); executeSkillCommand(BATTLE_ACTION_TYPE.skill, selectedTargetUnit.id, selectedActionEntry.actionId);}} />}
  </>;
}

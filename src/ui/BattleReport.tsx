import {PRESERVE_STRIKE} from '../client/battleAttacks';
import {PRESERVATION_LABEL} from '../client/rawBatches';
import {localizedActionName} from '../client/actionName';
import {battleRecordName} from './battleSelection';
import {SAENYEOK_SEASON} from '../client/worldSeriesContract';
import {localizedBattle, localizedBattleUnit, type BattleNameSource} from '../client/monsterText';
import {BagItemIcon} from './BagItemIcon';
import { battleMaterialName } from '../client/battleMaterialName';
import { useTranslation } from '../i18n';
import { useEffect, useRef, useState } from "preact/hooks";
import type { Battle, State } from "../client/types";
import { PartyRewardReport } from './PartyRewardReport';
import {BATTLE_WIN, BATTLE_ACTION_TYPE, BATTLE_PREPARATION_FAILED} from '../client/gameContract';

export const BATTLE_REPORT_SECONDS = 5;
const RESULT_LABELS: Record<string, string> = {
  [BATTLE_WIN]: "battle.resultWin", LOSE: "battle.resultLose", TIMEOUT: "battle.resultTimeout", SURRENDER: "battle.resultSurrender",
  [BATTLE_PREPARATION_FAILED]: "battle.resultPreparationFailed",
};

// 탭을 떠난 시간은 읽기 시간에서 제외한다. 수동 정지와 닫기 시에는 감시도 해제한다.
export function startReportCountdown(page: Document, seconds: number, update: (seconds: number) => void, finish: () => void) {
  let remainingMs = Math.round(seconds * 1000);
  let visibleSince = Date.now();
  let timer: ReturnType<typeof setInterval> | undefined;
  function stopCounting() {
    if (timer === undefined) return;
    clearInterval(timer);
    timer = undefined;
    remainingMs -= Date.now() - visibleSince;
  }
  function syncVisibility() {
    if (page.hidden) {
      stopCounting();
      return;
    }
    if (timer !== undefined) return;
    visibleSince = Date.now();
    timer = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((remainingMs - (Date.now() - visibleSince)) / 1000));
      update(remaining);
      if (remaining === 0) {
        dispose();
        finish();
      }
    }, 100);
  }
  function dispose() {
    stopCounting();
    page.removeEventListener('visibilitychange', syncVisibility);
    // 화면의 정수 초와 별도로 실제 남은 시간을 재개할 때 사용한다.
    return Math.max(0, remainingMs) / 1000;
  }
  page.addEventListener('visibilitychange', syncVisibility);
  syncVisibility();
  return dispose;
}

export function BattleReport({ result, definitions, units, defeatGuideBattleId, returnsToStory: storyPending = false, initiallyPaused = false, onReturn }: {
  returnsToStory?: boolean;
  defeatGuideBattleId?: string;
  initiallyPaused?: boolean;
  definitions?: State['me']['skillDefinitions'];
  units?: Battle['units'];
  result: NonNullable<State["me"]["lastResult"]>;
  onReturn: () => void;
}) {
  const { t } = useTranslation();
  // 패배 안내가 먼저 표시되는 동안에는 스토리 창이 열리지 않는다.
  const returnsToStory = storyPending && (!defeatGuideBattleId || defeatGuideBattleId !== result.battleId);
  const dialog = useRef<HTMLDialogElement>(null);
  const returned = useRef(false);
  const onReturnRef = useRef(onReturn);
  onReturnRef.current = onReturn;
  const [seconds, setSeconds] = useState(BATTLE_REPORT_SECONDS);
  const remainingSeconds = useRef(BATTLE_REPORT_SECONDS);
  const stopCountdown = useRef<(() => number) | null>(null);
  const [paused, setPaused] = useState(initiallyPaused);
  const finish = () => {
    if (returned.current) return;
    returned.current = true;
    onReturnRef.current();
  };
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  useEffect(() => {
    if (paused) return;
    const stop = startReportCountdown(document, remainingSeconds.current, setSeconds, finish);
    stopCountdown.current = stop;
    return () => {
      stop();
      stopCountdown.current = null;
    };
  }, [paused]);
  function toggleCountdown() {
    // 다음 프레임에 실행되는 effect 정리 전에 만료 콜백이 들어오지 않도록 즉시 멈춘다.
    if (!paused && stopCountdown.current) {
      remainingSeconds.current = stopCountdown.current();
      setSeconds(Math.ceil(remainingSeconds.current));
    }
    setPaused(!paused);
  }
  return <dialog ref={dialog} class="battle-report" aria-labelledby="battle-report-title"
    onCancel={event => { event.preventDefault(); finish(); }}>
    <div class="battle-report-heading" data-outcome={result.result}>
      <svg class="report-crest" viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">
        <path d="M32 4 53 12V29Q53 46 32 59Q11 46 11 29V12Z" fill="currentColor" fill-opacity=".1"/>
        <path d="M32 13 36 20 34 36H30L28 20Z" fill="currentColor"/>
        <path d="M23 39 26 36H38L41 39M32 37V46M29 46H35M5 20V31L9 41M59 20V31L55 41"/>
      </svg>
      <h2 id="battle-report-title">{t('battle.reportTitle')}</h2>
      <p class="battle-report-result">{RESULT_LABELS[result.result] ? t(RESULT_LABELS[result.result]) : result.result}</p>
    </div>
    <div class="battle-report-body">
      <FinalHit hit={result.finalAction} definitions={definitions} units={units}/>
      <BattleLoot result={result}/>
    </div>
    <div class="report-time" aria-hidden="true"><div style={{width: (seconds / BATTLE_REPORT_SECONDS * 100) + '%'}} /></div>
    <div class="battle-report-footer">
      <div class="report-countdown">
        <span role="timer">{paused ? t('battle.returnPaused') : t(returnsToStory ? 'battle.storyReturnCountdown' : 'battle.returnCountdown',{seconds})}</span>
        <button class="secondary compact" onClick={toggleCountdown}>
          {paused ? t('battle.resumeReturn') : t('battle.pauseReturn')}
        </button>
      </div>
      <button autoFocus onClick={finish}>{t(returnsToStory ? 'journal.garamResumeHere' : 'app.backToMap')}</button>
    </div>
  </dialog>;
}

type StoredResult = NonNullable<State["me"]["lastResult"]>;

// 재열람 때의 언어로 이름을 고를 수 있게 당시의 표시 근거만 유지한다.
export function hitNameSource(battleUnitRecord: Battle['units'][number]): BattleNameSource {
  const {id, name, nameTranslations, owner, npcRole, storyOpponent, storyCompanion, monsterTypeId, appearance} = battleUnitRecord;
  return {id, name, nameTranslations, owner, npcRole, storyOpponent, storyCompanion, monsterTypeId, appearance};
}

function finalHitUnitName(
  battleUnitRecords: BattleNameSource[] | undefined,
  recordedUnitId: string | undefined,
  displayLanguageCode: 'ko' | 'en',
) {
  const matchingBattleUnit = battleUnitRecords?.find(battleUnitRecord => battleUnitRecord.id === recordedUnitId);
  return matchingBattleUnit && localizedBattleUnit(matchingBattleUnit, displayLanguageCode).name;
}

export type RecentHitNames = {
  playerId: string;
  battleId: string;
  units: BattleNameSource[];
};
type ResultPlayer = Pick<State['me'], 'id' | 'name'>;

function finalActionName(hit: StoredResult['finalAction'], definitions: State['me']['skillDefinitions'] | undefined, t: ReturnType<typeof useTranslation>['t'], locale: string) {
  // 보존 타격은 지식 장착 목록과 독립적으로 제공된다.
  if (hit?.actionId === PRESERVE_STRIKE) return t('battle.preserveStrike');
  if (!hit?.actionId) return hit?.action === BATTLE_ACTION_TYPE.attack ? t('battle.basicAttack') : undefined;
  const action = Object.values(definitions ?? {}).flatMap(skill => skill.actions ?? []).find(action => action.actionId === hit.actionId);
  return action && localizedActionName(action, locale);
}

// 여러 대상을 타격했을 때 실제 마지막 대상의 쓰러짐만 결정타로 표시한다.
function confirmedFinalTarget(finalBattleAction: StoredResult['finalAction']) {
  const finalTargetId = finalBattleAction?.targetId;
  if (!finalTargetId || !finalBattleAction?.damage || finalBattleAction.damage <= 0) return;
  if (finalBattleAction.presentationHits?.some(hitPart =>
    hitPart.targetId === finalTargetId && hitPart.targetHealthDepleted)) return finalTargetId;
}

// 결과만 수신하면 순번을 추정하지 않는다. 전장과 장면이 일치할 때만 표시용 사본에 이름을 남긴다.
export function finalHitUnits(currentBattleState: Battle, storedBattleResult: StoredResult, achievementSeasonId?: string) {
  const currentBattleUnits = currentBattleState.units;
  const sameField = !storedBattleResult.storySceneId && !currentBattleState.storySceneId;
  const sameStory = achievementSeasonId === SAENYEOK_SEASON && !!storedBattleResult.storySceneId &&
    storedBattleResult.storySceneId === currentBattleState.storySceneId;
  if (storedBattleResult.result !== BATTLE_WIN ||
      !storedBattleResult.battleId || storedBattleResult.battleId !== currentBattleState.id ||
      (!sameField && !sameStory))
    return currentBattleUnits;
  const finalTargetId = confirmedFinalTarget(storedBattleResult.finalAction);
  if (!finalTargetId) return currentBattleUnits;
  const finalTargetUnit = currentBattleUnits.find(currentUnitRecord => currentUnitRecord.id === finalTargetId);
  if (!finalTargetUnit?.name) return currentBattleUnits;
  const localizedTargetLabel = (displayLanguageCode: 'ko' | 'en') =>
    battleRecordName(localizedBattle(currentBattleState, displayLanguageCode), finalTargetId, achievementSeasonId);
  const targetNameTranslations = {ko:localizedTargetLabel('ko'), en:localizedTargetLabel('en')};
  if (targetNameTranslations.ko === localizedBattleUnit(finalTargetUnit, 'ko').name &&
      targetNameTranslations.en === localizedBattleUnit(finalTargetUnit, 'en').name) return currentBattleUnits;
  return currentBattleUnits.map(currentUnitRecord => currentUnitRecord === finalTargetUnit
    ? {...currentUnitRecord, name:targetNameTranslations.ko, nameTranslations:targetNameTranslations}
    : currentUnitRecord);
}

export function FinalHitSummary({hit, definitions, units, showFinalHitLabel = false}: {
  showFinalHitLabel?: boolean;
  hit: StoredResult['finalAction'];
  definitions?: State['me']['skillDefinitions'];
  units: Battle['units'];
}) {
  const {t, locale} = useTranslation();
  if (hit?.damage == null) return null;
  const name = finalActionName(hit, definitions, t, locale);
  const actor = finalHitUnitName(units, hit.unitId, locale);
  const target = finalHitUnitName(units, hit.targetId, locale);
  const confirmedFinalHit = showFinalHitLabel && confirmedFinalTarget(hit) !== undefined;
  return <span>{confirmedFinalHit && <b>{t('battle.reportFinalAction')} · </b>}{name && <b>{name} · </b>}{actor && target
    ? t('battle.finalHitSummary', {actor, target, damage: hit.damage})
    : t('battle.reportDamage', {damage: hit.damage})}</span>;
}

function FinalHit({hit, definitions, units, player}: {
  player?: ResultPlayer;
  hit: StoredResult['finalAction'];
  definitions?: State['me']['skillDefinitions'];
  units?: RecentHitNames['units'];
}) {
  const {t, locale} = useTranslation();
  // 장착 목록으로 추정하지 않고 서버의 마지막 타격 기록만 표시한다.
  const actionName = finalActionName(hit, definitions, t, locale);
  if (hit?.damage == null || !actionName) return null;
  // 전장을 직접 보지 못한 경우에는 기록의 ID와 일치하는 현재 캐릭터만 식별한다.
  const attackerName = finalHitUnitName(units, hit.unitId, locale) ??
    (player?.id && player.id === hit.unitId ? player.name : undefined);
  const recipientDisplayName = finalHitUnitName(units, hit.targetId, locale);
  return <section class="report-hit" aria-label={t('battle.reportFinalAction')}>
    <div>
      <span class="report-hit-label">{t('battle.reportFinalAction')}</span>
      <strong>{actionName}</strong>
      {attackerName && <p>{attackerName}{recipientDisplayName && <> → {recipientDisplayName}</>}</p>}
    </div>
    <strong class="report-hit-damage">{t('battle.reportDamage', {damage:hit.damage})}</strong>
  </section>;
}

export function RecentBattleResult({result, definitions, player, names, openMaterials}: {result: StoredResult; openMaterials?: () => void; names?: RecentHitNames | null; player?: ResultPlayer; definitions?: State['me']['skillDefinitions']}) {
  const {t, locale} = useTranslation();
  const units = names && names.playerId === player?.id && names.battleId === result.battleId ? names.units : undefined;
  const targetId = result.finalAction?.targetId;
  const defeatedName = result.result === BATTLE_WIN && targetId
    ? finalHitUnitName(units, targetId, locale) : undefined;
  const outcome = RESULT_LABELS[result.result] ? t(RESULT_LABELS[result.result]) : result.result;
  const received = result.rewardDistribution
    ? result.rewardDistribution.materials.reduce((sum, item) => sum + item.mineQuantity, 0)
    : (result.materials ?? []).reduce((sum, item) => sum + item.quantity, 0);
  const lost = (result.lostMaterials ?? []).reduce((sum, item) => sum + item.quantity, 0);
  return <details class="recent-battle-result">
    <summary>
      <strong>{t('app.recentBattle')}</strong>
      <span class="recent-outcome" data-win={result.result === BATTLE_WIN}>{outcome}</span>
      {defeatedName && <span>{defeatedName}</span>}
      {!!result.coins && <span class="recent-coins">{result.coins > 0 ? '+' : ''}{result.coins}P</span>}
      {received > 0 && <span>{t('battle.recentLoot', {count:received})}</span>}
      {lost > 0 && <span class="is-warning">{t('battle.recentLost', {count:lost})}</span>}
    </summary>
    <div class="battle-report-body">
      <FinalHit hit={result.finalAction} definitions={definitions} player={player}
        units={units}/>
      <BattleLoot result={result}/>
      {received > 0 && openMaterials && <button type="button" class="secondary compact"
        aria-haspopup="dialog" onClick={openMaterials}>{t('battle.viewBagMaterials')}</button>}
    </div>
  </details>;
}

function BattleLoot({result}: {result: StoredResult}) {
  const {t, locale} = useTranslation();
  return <>
      <dl class="battle-report-loot">{result.coins > 0 && <div><dt><span class="report-coin" aria-hidden="true">P</span>{t('battle.earnedCurrency')}</dt><dd>+{result.coins}P</dd></div>}
        {!result.rewardDistribution && (result.materials ?? []).map(material => <div key={material.materialId}><dt><BagItemIcon kind="material" itemId={material.materialId}/>{battleMaterialName(material, locale)}</dt>
          <dd>{Object.entries(PRESERVATION_LABEL).map(([quality,label])=>{
            const count = material.preservationCounts?.[quality as keyof typeof PRESERVATION_LABEL];
            return count && count > 0 ? <small key={quality} class="loot-quality">{t(label)}{count !== material.quantity && ' ×'+count}</small> : null;
          })}×{material.quantity}</dd></div>)}
      </dl>
      {result.dissection && result.result !== BATTLE_PREPARATION_FAILED && <p>{t('battle.dissectionApplied',{level:result.dissection.usableLevel})}
        {result.dissection.knifeBonus && <><br />{t('battle.knifeBonus',{level:result.dissection.usableLevel+1})}</>}<br />{t('battle.dissectionRecoveryHint')}</p>}
      {result.rewardDistribution && <PartyRewardReport rewardReportData={result.rewardDistribution} />}
      {!result.rewardDistribution && !result.coins && !(result.materials ?? []).length && <p>{t('battle.noLoot')}</p>}
      {!!result.lostMaterials?.length && <section class="battle-lost-loot">
        <h3>{t('battle.lostLoot')}</h3>
        <ul>{result.lostMaterials.map(lostMaterialEntry => <li key={lostMaterialEntry.materialId}>
          <BagItemIcon kind="material" itemId={lostMaterialEntry.materialId}/>{battleMaterialName(lostMaterialEntry, locale)} ×{lostMaterialEntry.quantity}
        </li>)}</ul>
      </section>}
  </>;
}

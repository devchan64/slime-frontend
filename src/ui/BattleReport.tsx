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
  let remainingMs = seconds * 1000;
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
    return startReportCountdown(document, seconds, setSeconds, finish);
  }, [paused]);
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
        <button class="secondary compact" onClick={() => setPaused(!paused)}>
          {paused ? t('battle.resumeReturn') : t('battle.pauseReturn')}
        </button>
      </div>
      <button autoFocus onClick={finish}>{t(returnsToStory ? 'journal.garamResumeHere' : 'app.backToMap')}</button>
    </div>
  </dialog>;
}

type StoredResult = NonNullable<State["me"]["lastResult"]>;

export type RecentHitNames = {
  playerId: string;
  battleId: string;
  units: Pick<Battle['units'][number], 'id' | 'name'>[];
};
type ResultPlayer = Pick<State['me'], 'id' | 'name'>;

function finalActionName(hit: StoredResult['finalAction'], definitions: State['me']['skillDefinitions'] | undefined, basicAttack: string) {
  return hit?.actionId
    ? Object.values(definitions ?? {}).flatMap(skill => skill.actions ?? []).find(action => action.actionId === hit.actionId)?.name
    : hit?.action === BATTLE_ACTION_TYPE.attack ? basicAttack : undefined;
}

export function FinalHitSummary({hit, definitions, units}: {
  hit: StoredResult['finalAction'];
  definitions?: State['me']['skillDefinitions'];
  units: Battle['units'];
}) {
  const {t} = useTranslation();
  if (hit?.damage == null) return null;
  const name = finalActionName(hit, definitions, t('battle.basicAttack'));
  const actor = units.find(unit => unit.id === hit.unitId)?.name;
  const target = units.find(unit => unit.id === hit.targetId)?.name;
  return <span>{name && <b>{name} · </b>}{actor && target
    ? t('battle.finalHitSummary', {actor, target, damage: hit.damage})
    : t('battle.reportDamage', {damage: hit.damage})}</span>;
}

function FinalHit({hit, definitions, units, player}: {
  player?: ResultPlayer;
  hit: StoredResult['finalAction'];
  definitions?: State['me']['skillDefinitions'];
  units?: RecentHitNames['units'];
}) {
  const {t} = useTranslation();
  // 장착 목록으로 추정하지 않고 서버의 마지막 타격 기록만 표시한다.
  const attacker = units?.find(unit => unit.id === hit?.unitId);
  const recipient = units?.find(unit => unit.id === hit?.targetId);
  const actionName = finalActionName(hit, definitions, t('battle.basicAttack'));
  if (hit?.damage == null || !actionName) return null;
  // 전장을 직접 보지 못한 경우에는 기록의 ID와 일치하는 현재 캐릭터만 식별한다.
  const attackerName = attacker?.name ?? (player?.id && player.id === hit.unitId ? player.name : undefined);
  return <section class="report-hit" aria-label={t('battle.reportFinalAction')}>
    <div>
      <span class="report-hit-label">{t('battle.reportFinalAction')}</span>
      <strong>{actionName}</strong>
      {attackerName && <p>{attackerName}{recipient && <> → {recipient.name}</>}</p>}
    </div>
    <strong class="report-hit-damage">{t('battle.reportDamage', {damage:hit.damage})}</strong>
  </section>;
}

export function RecentBattleResult({result, definitions, player, names}: {result: StoredResult; names?: RecentHitNames | null; player?: ResultPlayer; definitions?: State['me']['skillDefinitions']}) {
  const {t} = useTranslation();
  const units = names && names.playerId === player?.id && names.battleId === result.battleId ? names.units : undefined;
  const targetId = result.finalAction?.targetId;
  const defeatedName = result.result === BATTLE_WIN && targetId
    ? units?.find(unit => unit.id === targetId)?.name : undefined;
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
    </div>
  </details>;
}

function BattleLoot({result}: {result: StoredResult}) {
  const {t, locale} = useTranslation();
  return <>
      <dl class="battle-report-loot">{result.coins > 0 && <div><dt><span class="report-coin" aria-hidden="true">P</span>{t('battle.earnedCurrency')}</dt><dd>+{result.coins}P</dd></div>}
        {!result.rewardDistribution && (result.materials ?? []).map(material => <div key={material.materialId}><dt><BagItemIcon kind="material" itemId={material.materialId}/>{battleMaterialName(material, locale)}</dt>
          <dd>×{material.quantity}</dd></div>)}
      </dl>
      {result.dissection && result.result !== BATTLE_PREPARATION_FAILED && <p>{t('battle.dissectionApplied',{level:result.dissection.usableLevel})}<br />{t('battle.dissectionRecoveryHint')}</p>}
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

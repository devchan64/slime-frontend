import {battleLoadout, needsSwordNotice} from '../client/battleLoadout';
import {PLAYER_RECORD_PATHS} from '../client/player-record-paths.mjs';
import {useLayoutEffect, useRef, useState} from 'preact/hooks';
import {useTranslation} from '../i18n';
import type {State, AutomaticBattleRule} from '../client/types';
import {ATTACK_SKILL_ID, BATTLE_ACTION_TYPE} from '../client/gameContract';
const APPROACH_ACTION = 'APPROACH';
const CONDITION_SELECTOR = '[data-rule-condition]';
const UNCONDITIONAL_PATTERN_RULE = 'ALWAYS';

const AUTOMATIC_PATTERN_RULE_LIMIT = 10;
const AUTOMATIC_PATTERN_CONDITIONS = [UNCONDITIONAL_PATTERN_RULE,'SELF_HP','ALLY_HP'] as const;
const AUTOMATIC_PATTERN_ACTIONS = [BATTLE_ACTION_TYPE.attack,BATTLE_ACTION_TYPE.skill,APPROACH_ACTION,BATTLE_ACTION_TYPE.endTurn] as const;
const AUTOMATIC_PATTERN_CONDITION_LABELS = {ALWAYS:'patternConditionAlways',SELF_HP:'patternConditionSelfHp',ALLY_HP:'patternConditionAllyHp'} as const;
const AUTOMATIC_PATTERN_ACTION_LABELS = {ATTACK:'patternActionAttack',SKILL:'patternActionSkill',APPROACH:'patternActionApproach',END_TURN:'patternActionEndTurn'} as const;
const AUTOMATIC_PATTERN_END_RULE: AutomaticBattleRule = {condition:UNCONDITIONAL_PATTERN_RULE,action:BATTLE_ACTION_TYPE.endTurn};

// 항상 턴을 끝내는 규칙 아래는 서버가 검사하지 않는다. 마지막 고정 종료는 경고 대상에서 제외한다.
function patternOrderNotice(rules: AutomaticBattleRule[]) {
  const stopIndex = rules.findIndex(rule =>
    rule.condition === UNCONDITIONAL_PATTERN_RULE && rule.action === BATTLE_ACTION_TYPE.endTurn);
  if (stopIndex >= 0 && stopIndex < rules.length - 2) {
    return {message: 'battle.patternEarlyEnd', number: stopIndex + 1} as const;
  }
  if (rules.every(rule => rule.action === BATTLE_ACTION_TYPE.endTurn)) {
    return {message: 'battle.patternEndOnly'} as const;
  }
  const skills = rules.filter(rule => rule.action === BATTLE_ACTION_TYPE.skill);
  const hasAttack = rules.some(rule => rule.action === BATTLE_ACTION_TYPE.attack);
  // 반격과 달리 방어는 피해를 주지 않고 턴을 끝낸다. 접근을 추가해도 공격이 생기지 않는다.
  if (!hasAttack && skills.length && skills.every(rule =>
    rule.actionId === ATTACK_SKILL_ID.longswordGuard || rule.actionId === ATTACK_SKILL_ID.physicalGuard)) {
    return {message: 'battle.patternGuardOnly'} as const;
  }
  if (!rules.some(rule => rule.action === APPROACH_ACTION)) {
    return {message: 'battle.patternStationary'} as const;
  }
  // 사용자 패턴은 지식 실행에 실패해도 일반 공격을 자동 보충하지 않는다.
  if (!hasAttack) {
    return {message: skills.length ? 'battle.patternSkillFallback' : 'battle.patternMoveOnly'} as const;
  }
}

export function AutomaticBattlePatternPanel({currentPlayerState, currentActionsDisabled, submitPatternCommand,initialDraftRules,onDraftRulesChange,showPanelHeading=true}: {
  showPanelHeading?:boolean;
  initialDraftRules?:AutomaticBattleRule[];onDraftRulesChange?:(currentDraftRules:AutomaticBattleRule[]|null)=>void;
  currentPlayerState: State['me']; currentActionsDisabled: boolean;
  submitPatternCommand: (currentCommandPath: string, currentCommandBody: Record<string, unknown>, currentSuccessHandler: () => void) => unknown;
}) {
  const {t} = useTranslation();
  const [currentPatternRules, setCurrentPatternRules] = useState<AutomaticBattleRule[]>(() =>
    structuredClone(initialDraftRules??currentPlayerState.automaticPattern?.rules ?? [AUTOMATIC_PATTERN_END_RULE]));
  const [currentSaveComplete, setCurrentSaveComplete] = useState(false);
  const pendingRuleFocus = useRef<number | null>(null);
  const ruleEditorFieldset = useRef<HTMLFieldSetElement>(null);
  const addRuleButton = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (pendingRuleFocus.current === null) return;
    const targetIndex = Math.min(pendingRuleFocus.current, currentPatternRules.length - 2);
    const conditionSelect = ruleEditorFieldset.current?.querySelectorAll<HTMLSelectElement>(CONDITION_SELECTOR)[targetIndex];
    (conditionSelect ?? addRuleButton.current)?.focus();
    pendingRuleFocus.current = null;
  }, [currentPatternRules]);
  const {equipped: currentAvailableActions} = battleLoadout(currentPlayerState);
  const equippedById = new Map(currentAvailableActions.map(action => [action.actionId, action]));
  const orderNotice = patternOrderNotice(currentPatternRules);
  const needsSwordReselection = currentPlayerState.automaticPattern?.rules.some(rule =>
    (rule.actionId === ATTACK_SKILL_ID.longswordThrust || rule.actionId === ATTACK_SKILL_ID.longswordParry)
    && !equippedById.has(rule.actionId));
  const currentInvalidRules = currentPatternRules.some(currentRuleRecord =>
    (currentRuleRecord.condition !== UNCONDITIONAL_PATTERN_RULE && (!Number.isInteger(currentRuleRecord.hpPercent) || currentRuleRecord.hpPercent! < 1 || currentRuleRecord.hpPercent! > 100)) ||
    (currentRuleRecord.action === BATTLE_ACTION_TYPE.skill && !equippedById.has(currentRuleRecord.actionId ?? '')));
  const updatePatternRules = (requestedPatternRules: AutomaticBattleRule[]) => {
    setCurrentPatternRules(requestedPatternRules);onDraftRulesChange?.(requestedPatternRules); setCurrentSaveComplete(false);
  };
  const replacePatternRule = (currentRuleIndex: number, requestedRuleRecord: AutomaticBattleRule) =>
    updatePatternRules(currentPatternRules.map((currentRuleRecord, currentEntryIndex) => currentEntryIndex === currentRuleIndex ? requestedRuleRecord : currentRuleRecord));
  const addPatternRule = () => {
    // 마지막 고정 종료 앞에 삽입한 규칙이 화면 밖으로 밀려도 바로 편집할 수 있게 한다.
    pendingRuleFocus.current = currentPatternRules.length - 1;
    updatePatternRules([
      ...currentPatternRules.slice(0, -1),
      {condition: UNCONDITIONAL_PATTERN_RULE, action: BATTLE_ACTION_TYPE.attack},
      AUTOMATIC_PATTERN_END_RULE,
    ]);
  };
  const movePatternRule = (currentRuleIndex: number, requestedIndexOffset: number) => {
    const requestedPatternRules = [...currentPatternRules];
    const requestedTargetIndex = currentRuleIndex + requestedIndexOffset;
    [requestedPatternRules[currentRuleIndex],requestedPatternRules[requestedTargetIndex]] = [requestedPatternRules[requestedTargetIndex],requestedPatternRules[currentRuleIndex]];
    pendingRuleFocus.current = requestedTargetIndex;
    updatePatternRules(requestedPatternRules);
  };
  return <section class={`card automatic-pattern-panel ${showPanelHeading?'':'panel-content-only'}`} aria-label={t('battle.patternTitle')}>
    {showPanelHeading&&<h2>{t('battle.patternTitle')}</h2>}
    <div class="pattern-mode">
      <strong>{t(currentPlayerState.automaticPattern ? 'battle.patternRegistered' : 'battle.patternNotRegistered')}</strong>
      {needsSwordReselection && <p role="alert">{t('battle.windPatternNotice')}</p>}
      {!currentPlayerState.automaticPattern && <p>{t('battle.patternDefaultHelp')}</p>}
    </div>
    <p>{t('battle.patternHelp')}</p>
    <fieldset ref={ruleEditorFieldset} disabled={currentActionsDisabled}>
      {currentPatternRules.map((currentRuleRecord, currentRuleIndex) => <fieldset key={currentRuleIndex}>
        <legend>{t('battle.patternRuleNumber',{number:currentRuleIndex+1})}</legend>
        {currentRuleIndex === currentPatternRules.length-1 ? <p>{t('battle.patternEndRule')}</p> : <>
          <label>{t('battle.patternCondition')}<select data-rule-condition value={currentRuleRecord.condition} onChange={currentInputEvent => {
            const requestedConditionValue = currentInputEvent.currentTarget.value as AutomaticBattleRule['condition'];
            replacePatternRule(currentRuleIndex,{...currentRuleRecord,condition:requestedConditionValue,hpPercent:requestedConditionValue === UNCONDITIONAL_PATTERN_RULE ? null : currentRuleRecord.hpPercent ?? 50});
          }}>{AUTOMATIC_PATTERN_CONDITIONS.map(currentConditionValue => <option value={currentConditionValue}>{t(`battle.${AUTOMATIC_PATTERN_CONDITION_LABELS[currentConditionValue]}`)}</option>)}</select></label>
          {currentRuleRecord.condition !== UNCONDITIONAL_PATTERN_RULE && <label>{t('battle.patternHpPercent')}<input type="number" min="1" max="100" step="1" value={Number.isFinite(currentRuleRecord.hpPercent) ? currentRuleRecord.hpPercent! : ''}
            onInput={currentInputEvent => replacePatternRule(currentRuleIndex,{...currentRuleRecord,hpPercent:currentInputEvent.currentTarget.valueAsNumber})}/></label>}
          <label>{t('battle.patternAction')}<select value={currentRuleRecord.action} onChange={currentInputEvent => {
            const requestedActionValue = currentInputEvent.currentTarget.value as AutomaticBattleRule['action'];
            replacePatternRule(currentRuleIndex,{...currentRuleRecord,action:requestedActionValue,actionId:requestedActionValue === BATTLE_ACTION_TYPE.skill ? currentAvailableActions[0]?.actionId ?? null : null});
          }}>{AUTOMATIC_PATTERN_ACTIONS.map(currentActionValue => <option value={currentActionValue} disabled={currentActionValue === BATTLE_ACTION_TYPE.skill && currentAvailableActions.length === 0}>{t(`battle.${AUTOMATIC_PATTERN_ACTION_LABELS[currentActionValue]}`)}</option>)}</select></label>
          {currentRuleRecord.action === BATTLE_ACTION_TYPE.skill && <label>{t('battle.patternSkillAction')}<select value={currentRuleRecord.actionId ?? ''} onChange={currentInputEvent => replacePatternRule(currentRuleIndex,{...currentRuleRecord,actionId:currentInputEvent.currentTarget.value})}>
            {!equippedById.has(currentRuleRecord.actionId ?? '') && <option value={currentRuleRecord.actionId ?? ''}>{t('battle.patternMissingSkill')}</option>}
            {currentAvailableActions.map(currentActionRecord => <option value={currentActionRecord.actionId}>{currentActionRecord.name}</option>)}
          </select></label>}
          {currentRuleRecord.action === BATTLE_ACTION_TYPE.skill && currentRuleRecord.actionId &&
            needsSwordNotice(currentPlayerState, [currentRuleRecord.actionId], equippedById) &&
            <p class="pattern-end-warning" role="status">{t('player.slottedSwordRequirement')}</p>}
          <div class="field-menu-actions ui-button-row">
            <button class="secondary" disabled={currentRuleIndex===0} onClick={() => movePatternRule(currentRuleIndex,-1)}>{t('battle.patternMoveUp')}</button>
            <button class="secondary" disabled={currentRuleIndex>=currentPatternRules.length-2} onClick={() => movePatternRule(currentRuleIndex,1)}>{t('battle.patternMoveDown')}</button>
            <button class="secondary" onClick={() => {
              pendingRuleFocus.current = currentRuleIndex;
              updatePatternRules(currentPatternRules.filter((_, index) => index !== currentRuleIndex));
            }}>{t('battle.patternRemoveRule')}</button>
          </div>
        </>}
      </fieldset>)}
      <button ref={addRuleButton} class="secondary" disabled={currentPatternRules.length>=AUTOMATIC_PATTERN_RULE_LIMIT} onClick={addPatternRule}>{t('battle.patternAddRule')}</button>
      {currentPatternRules.length>=AUTOMATIC_PATTERN_RULE_LIMIT && <p>{t('battle.patternRuleLimit')}</p>}
      {currentInvalidRules && <p role="alert">{t('battle.patternInvalidRules')}</p>}
      {orderNotice && <p class="pattern-end-warning" role="status">
        {t(orderNotice.message, orderNotice.number ? {number:orderNotice.number} : {})}
      </p>}
      <div class="field-menu-actions ui-button-row pattern-save-actions">
        <button disabled={currentInvalidRules} onClick={() => submitPatternCommand(PLAYER_RECORD_PATHS.automaticPattern,{pattern:{version:1,rules:currentPatternRules}},() => {setCurrentSaveComplete(true);onDraftRulesChange?.(null);})}>{t('battle.patternSave')}</button>
        <button class="secondary" onClick={() => updatePatternRules(structuredClone(currentPlayerState.automaticPattern?.rules ?? [AUTOMATIC_PATTERN_END_RULE]))}>{t(currentPlayerState.automaticPattern ? 'battle.patternReload' : 'battle.patternResetDraft')}</button>
        <button class="secondary" disabled={!currentPlayerState.automaticPattern} onClick={() => submitPatternCommand(PLAYER_RECORD_PATHS.automaticPattern,{pattern:null},() => {
          setCurrentPatternRules([AUTOMATIC_PATTERN_END_RULE]);onDraftRulesChange?.(null); setCurrentSaveComplete(true);
        })}>{t('battle.patternDelete')}</button>
      </div>
    </fieldset>
    {currentSaveComplete && <p role="status">{t('battle.patternSaved')}</p>}
  </section>;
}

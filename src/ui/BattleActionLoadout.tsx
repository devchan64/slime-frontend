import {ProgressIcon} from './ProgressIcon';
import {localizedActionName} from '../client/actionName';
import {orderedActionChoices, battleLoadout, needsSwordNotice} from '../client/battleLoadout';
import {useState} from 'preact/hooks';
import type {State} from '../client/types';
import {localizedSkill} from '../client/skillText';
import {useTranslation} from '../i18n';

const LOADOUT_PATH = '/v2/players/me/skill-loadout';

type Props = {
  me: State['me'];
  disabled: boolean;
  limit: number;
  openEquipment?: () => void;
  command: (path: string, body: Record<string, unknown>) => unknown;
};

export function BattleActionLoadout({me, disabled, limit, command, openEquipment}: Props) {
  const {t, locale} = useTranslation();
  const {choices, selected: saved, byId} = battleLoadout(me);
  const [draft, setDraft] = useState<string[] | null>(null);
  const selected = draft ?? saved;
  const changed = selected.length !== saved.length || selected.some((id, i) => saved[i] !== id);
  const unavailable = selected.filter(id => !byId.has(id));
  const full = selected.length >= limit;
  const overLimit = selected.length > limit;

  // 기존 지식 한 개에서 여러 액션이 열려 한도를 넘는 경우, 사용자가 고를 때까지 원본을 보존한다.
  function save() {
    if (!draft || !changed || disabled || overLimit || unavailable.length) return;
    const skills = [...new Set(draft.map(id => byId.get(id)!.skillId))];
    command(LOADOUT_PATH, {skills, actionIds: draft});
  }

  return <section class="skill-loadout" aria-label={t('player.battleSlots')}>
    <header><h4>{t('player.battleSlots')}</h4><strong role="status">{selected.length} / {limit}</strong></header>
    {choices.length > 0 && <p>{t('player.battleSlotsHelp')}</p>}
    <div class="action-slots" aria-hidden="true">
      {Array.from({length: limit}, (_, i) => <span class={selected[i] ? 'filled' : ''}>{i + 1}</span>)}
    </div>
    <p class="action-defaults">{t('player.freeActions')}</p>
    {needsSwordNotice(me, selected, byId) && <div class="ui-button-row">
      <p role="status">{t('player.slottedSwordRequirement')}</p>
      {/* 장비 탭으로 전환하면 편집 중인 슬롯이 초기화된다. */}
      {openEquipment && !changed && <button class="secondary compact" onClick={openEquipment}>
        {t('player.checkWeapon')}
      </button>}
    </div>}
    {!choices.length && <p role="status">{t('player.noActions')}</p>}
    {unavailable.length > 0 && <button class="secondary" disabled={disabled}
      onClick={() => setDraft(selected.filter(id => byId.has(id)))}>{t('player.removeUnavailableActions')}</button>}
    {overLimit && <p role="alert">{t('player.reduceActions')}</p>}
    <div class="action-choices">{orderedActionChoices(choices, selected).map(action => {
      const index = selected.indexOf(action.actionId);
      const equipped = index >= 0;
      return <button key={action.actionId} class="secondary" aria-pressed={equipped}
        disabled={disabled || (!equipped && full)}
        onClick={() => setDraft(equipped ? selected.filter(id => id !== action.actionId) : [...selected, action.actionId])}>
        <span class="action-number">{equipped ? index + 1 : '+'}</span>
        <span><strong><ProgressIcon actionId={action.actionId} />{localizedActionName(action, locale)}</strong><small>{localizedSkill(me.skillDefinitions![action.skillId], locale).name} · {action.apCost} AP</small></span>
        <span>{equipped ? t('player.unslotAction') : t('player.slotAction')}</span>
      </button>;
    })}</div>
    {changed && !overLimit && !unavailable.length && <p class="action-draft" role="status">
      {selected.length
        ? t('player.pendingLoadout', {actions: selected.map(id => localizedActionName(byId.get(id)!, locale)).join(' → ')})
        : t('player.pendingEmptyLoadout')}
    </p>}
    {changed && <footer>
      <button class="secondary" disabled={disabled} onClick={() => setDraft(null)}>{t('player.undoActions')}</button>
      <button disabled={disabled || overLimit || unavailable.length > 0} onClick={save}>{t('player.saveActions')}</button>
    </footer>}
  </section>;
}

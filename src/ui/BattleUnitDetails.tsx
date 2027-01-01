import {isHealthDepleted} from '../client/health-state.mjs';
import { useTranslation } from '../i18n';
import type { Unit } from '../client/types';
import { healthDisplay } from '../game/terrain/healthDisplay';
import { actionPoints } from './battleActionPoints';
import {BATTLE_UNIT_SIDE} from '../client/actorContract';

const UNREPORTED_STAT = "—";

/** 선택 정보는 맵을 가리지 않는 하단 설명 영역에서 제공한다. */
export function WeaknessBadge({unit}: {unit:Unit}) {
  const {t} = useTranslation();
  return unit.magicWeakness && unit.magicWeakness > 0
    ? <small class="battle-weakness">{t('battle.weaknessStatus',{amount:unit.magicWeakness})}</small> : null;
}

export function BattleUnitDetails({unit, displayName, monsterLoreLevel}: {unit?: Unit; displayName?: string; monsterLoreLevel: number}) {
  const { t } = useTranslation();
  if (!unit) return <div class="battle-unit-details" aria-label={t('battle.unitDetails')}>{t('battle.selectUnitHelp')}</div>;
  const health = healthDisplay(unit, monsterLoreLevel);
  const points = unit.side === BATTLE_UNIT_SIDE.ally ? actionPoints(unit) : null;
  return <section class="battle-unit-details" aria-label={t('battle.unitDetails')} aria-live="polite">
    <strong>{unit.side === BATTLE_UNIT_SIDE.ally ? t('battle.ally') : t('battle.enemy')} · {displayName ?? unit.name}</strong>
    <WeaknessBadge unit={unit} />
    <p>{t(health.labelKey, health.values)} · {isHealthDepleted(unit) ? t('battle.incapacitated') : unit.guard ? t('battle.guarding') : t('battle.noGuard')}</p>
    {unit.side === BATTLE_UNIT_SIDE.ally && <>
      <p>{points ? t(points.maximum === undefined ? 'battle.apValue' : 'battle.apMaximum', points.maximum === undefined ? {value:points.value} : {value:points.value,maximum:points.maximum}) : t('battle.apUnknown')}</p>
      <p>{t('battle.unitStats',{attack:unit.attack,defense:unit.defense,speed:unit.speed ?? UNREPORTED_STAT,move:unit.move ?? UNREPORTED_STAT,range:unit.range.join('~')})}</p>
    </>}
  </section>;
}

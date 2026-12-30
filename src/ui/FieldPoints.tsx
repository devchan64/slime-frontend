import {nextHpGain, recoveryGuide, secondsUntilHpRecovery} from './recoveryGuide';
import type { State } from '../client/types';
import { useTranslation } from '../i18n';
const SECONDS_PER_MINUTE = 60;

export function FieldPoints({fp,max,hp,maxHp,healthRecoveryPending,nextChargeAt,now,fieldRest,connected=true}:{connected?:boolean;fieldRest?:State['me']['fieldRest'];fp?:number;max?:number;hp?:number;maxHp?:number;healthRecoveryPending?:boolean;nextChargeAt?:number|null;now:number}) {
  const { t } = useTranslation();
  const seconds = nextChargeAt == null ? null : Math.ceil(nextChargeAt - now);
  // 이동 중에는 잔액 조회가 미뤄질 수 있어 서버 응답 전에는 회복량을 잔액에 더하지 않는다.
  const recovery = seconds == null ? t('field.maximum')
    : seconds <= 0 ? t('field.chargePending')
    : seconds < SECONDS_PER_MINUTE ? t('field.next', {seconds})
    : t('field.nextMinutes', {minutes:Math.floor(seconds / SECONDS_PER_MINUTE), seconds:seconds % SECONDS_PER_MINUTE});
  function restProgress() {
    // 연결이 끊기면 휴식이 해제될 수 있어 이전 회복 시각을 안내하지 않는다.
    if (!connected || (!fieldRest?.active && !fieldRest?.automatic)) return null;
    if (hp != null && hp === maxHp) {
      return fieldRest.active ? <small class="field-rest-progress">{t('field.restFull')}</small> : null;
    }
    if (fieldRest.nextRecoveryAt != null && fieldRest.nextRecoveryAt <= now) {
      return <small class="field-rest-progress">{t('field.restSync')}</small>;
    }
    if (fieldRest.recoveryPerMinute == null || fieldRest.nextRecoveryAt == null) return null;
    const values = {amount:fieldRest.recoveryPerMinute, seconds:secondsUntilHpRecovery(fieldRest.nextRecoveryAt, now)};
    // 상세 설명에는 분당 회복률을 유지하고 다음 회복 예고만 남은 체력만큼 제한한다.
    const nextAmount = nextHpGain(values.amount, hp, maxHp);
    return <small class="field-rest-progress" title={t(fieldRest.automatic ? 'field.townRecoveryProgress' : 'field.restProgress', {...values, nextAmount})}>
      {t(fieldRest.automatic ? 'field.townRecoveryCompact' : 'field.restCompactProgress', {...values, amount:nextAmount})}
    </small>;
  }
  return <div class="field-points" aria-label={t('field.resources')}>
    <div class="field-resource-values"><strong>HP {hp === undefined || maxHp === undefined ? t('field.healthUnknown') : `${hp} / ${maxHp}`}</strong>
    <strong title={recovery} aria-label={`FP ${fp === undefined ? t('field.connecting') : `${fp} / ${max}`} · ${recovery}`}>FP {fp === undefined ? t('field.connecting') : `${fp} / ${max}`}</strong></div>
    {fp !== undefined && seconds != null && <small class="field-fp-progress" aria-hidden="true">FP · {recovery}</small>}
    {restProgress()}
    {healthRecoveryPending && <small role="status">{recoveryGuide({hp,maxHp,fieldRest,fp},t)}</small>}
    {fp !== undefined && fp < 0 && <small role="status">{t("field.debt")}</small>}
  </div>;
}

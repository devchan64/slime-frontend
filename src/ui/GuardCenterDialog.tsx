import {PermitSeal} from './PermitSeal';
import {useEffect,useRef,useState} from 'preact/hooks';
import type {ComponentProps,RefObject} from 'preact';
import {useTranslation} from '../i18n';
import {TravelerPermitPanel,type PermitReceipt} from './TravelerPermitPanel';

const BUSY_PANEL = '[aria-busy="true"]';

type GuardCenterProps = Omit<ComponentProps<typeof TravelerPermitPanel>,'onCancel'|'onIssued'> & {
  exitButton?: RefObject<HTMLButtonElement>;
  exitDetailsId?: string;
  admitted:boolean;
  travelBlocked:boolean;
  travelReason?:string;
  travel:()=>void;
};

// 입장 자격이 갱신되어도 같은 관문에서는 영수증을 닫을 때까지 유지한다.
export function GuardCenterDialog({admitted,travelBlocked,travelReason,travel,exitButton,exitDetailsId,...panel}:GuardCenterProps) {
  const {t,locale} = useTranslation();
  const [open,setOpen] = useState(!admitted);
  const [receipt,setReceipt] = useState<PermitReceipt|null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const localTrigger = useRef<HTMLButtonElement>(null);
  const trigger = exitButton ?? localTrigger;
  const heading = useRef<HTMLHeadingElement>(null);
  const city = panel.cityName || panel.currentGuardDefinition.cityId;
  useEffect(()=>{
    const element = dialog.current;
    if (!element || !open) return;
    element.showModal();
    return ()=>element.close();
  },[open]);
  useEffect(()=>{
    if (receipt) heading.current?.focus();
  },[receipt]);

  function close() {
    dialog.current?.close();
    setOpen(false);
    setReceipt(null);
    trigger.current?.focus();
  }

  return <>
    <button ref={trigger} aria-describedby={exitDetailsId} disabled={admitted ? travelBlocked : panel.actionsAreDisabled}
      aria-haspopup={admitted ? undefined : 'dialog'}
      onClick={admitted ? travel : ()=>setOpen(true)}>
      {admitted ? t('field.travelTo',{name:city}) : t('field.openGuardCenter')}
    </button>
    {open && <dialog class="guard-center-dialog" ref={dialog} aria-label={panel.currentGuardDefinition.name}
      onCancel={event=>{
        event.preventDefault();
        // 발급 결과가 미확정이면 같은 요청으로 조회할 수 있도록 창구를 유지한다.
        if (!dialog.current?.querySelector(BUSY_PANEL)) close();
      }}>
      {!receipt && !admitted ?
        <TravelerPermitPanel {...panel} onCancel={close} onIssued={setReceipt}/> :
        <section class="permit-panel">
          <div class="permit-heading">
            <PermitSeal/>
            <div>
              <small>{panel.currentGuardDefinition.name}</small>
              <h3 tabIndex={-1} ref={heading}>{t('citizenship.permitDocument',{city})}</h3>
            </div>
            {receipt && <strong class="permit-issued" role="status">{t('citizenship.permitComplete')}</strong>}
          </div>
          {receipt ? <>
            <div class="permit-receipt">
              <div class="permit-validity">
                <strong>{t('citizenship.permitAccessUntil')}</strong>
                <time dateTime={new Date(receipt.expiresAt*1000).toISOString()}>
                  {new Date(receipt.expiresAt*1000).toLocaleString(locale,{dateStyle:'medium',timeStyle:'short'})}
                </time>
              </div>
              <div class="permit-paid">
                <strong>{t('citizenship.paymentSummary')}</strong>
                <div>
                  <p>{t('citizenship.barterCashValue',{cash:receipt.cash})}</p>
                  {receipt.materials.map(item=><p key={item.name}>{t('citizenship.barterMaterialQuantity',item)}</p>)}
                </div>
              </div>
            </div>
            <small>{t('citizenship.permitPurchased')}</small>
          </> : <p>{t('citizenship.alreadyAdmitted')}</p>}
          {travelReason && <p>{travelReason}</p>}
          <div class="permit-actions">
            <button class="secondary" onClick={close}>{t('field.closeGuardCenter')}</button>
            <button disabled={!admitted || travelBlocked} onClick={()=>{close();travel();}}>{t('field.travelTo',{name:city})}</button>
          </div>
        </section>}
    </dialog>}
  </>;
}

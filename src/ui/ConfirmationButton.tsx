import {useId, useRef} from 'preact/hooks';
import {useTranslation} from '../i18n';

type ConfirmationButtonProps = {
  label:string;
  description:string;
  disabled?:boolean;
  class?:string;
  onConfirm:()=>void;
};

/** 확인 전에 창을 닫아 연속 입력을 차단한다. 취소와 Escape는 요청을 보내지 않는다. */
export function ConfirmationButton(props:ConfirmationButtonProps) {
  const {t}=useTranslation();
  const dialog=useRef<HTMLDialogElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const id=useId();
  function applyOnce() {
    if (!dialog.current?.open) return;
    dialog.current.close();
    if (trigger.current && !trigger.current.matches(':disabled')) props.onConfirm();
  }
  return <>
    <button type="button" class={props.class} ref={trigger} disabled={props.disabled}
      aria-haspopup="dialog" onClick={()=>dialog.current?.showModal()}>{props.label}</button>
    <dialog ref={dialog} class="battle-confirm-dialog action-confirmation"
      aria-labelledby={id} aria-describedby={id+'-description'}>
      <h2 id={id}>{props.label}</h2>
      <p id={id+'-description'}>{props.description}</p>
      <div class="actions">
        <button type="button" class="secondary" autoFocus onClick={()=>dialog.current?.close()}>{t('app.developerCancel')}</button>
        <button type="button" disabled={props.disabled} onClick={applyOnce}>{props.label}</button>
      </div>
    </dialog>
  </>;
}

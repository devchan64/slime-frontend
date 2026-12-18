import { useTranslation } from '../i18n';
import { useEffect, useRef, useState } from "preact/hooks";
import type { State } from "../client/types";
import { unallocatedPoints } from "./departurePoints";

type Props = {
  me: State["me"];
  disabled: boolean;
  onEnter: () => unknown;
  onSettings: () => unknown;
};

export function PlayerDeparture({ me, disabled, onEnter, onSettings }: Props) {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const enterButton = useRef<HTMLButtonElement>(null);
  const points = unallocatedPoints(me);
  const blocked = disabled || !!me.battleId;
  useEffect(() => {
    if (confirming) dialog.current?.showModal();
    else dialog.current?.close();
  }, [confirming]);
  function closeConfirmation() {
    setConfirming(false);
    enterButton.current?.focus();
  }
  return <>
    <div class="player-departure">
      <p>{t('player.ready')}<small>{points ? t('player.remaining', { points }) : t('player.location')}</small></p>
      <button ref={enterButton} disabled={blocked} onClick={() => {
        if (points) setConfirming(true);
        else onEnter();
      }}>{me.battleId ? t('player.pending') : t('player.enter')}</button>
    </div>
    <dialog ref={dialog} class="departure-dialog" aria-labelledby="departure-title" aria-describedby="departure-description"
      onCancel={event => { event.preventDefault(); closeConfirmation(); }}>
      <h2 id="departure-title">{t('player.title')}</h2>
      <p id="departure-description">{points ? t('player.confirm', { points }) : t('player.allocated')}</p>
      <div class="departure-dialog-actions">
        <button class="secondary" autoFocus onClick={() => { closeConfirmation(); onSettings(); }}>{t('player.back')}</button>
        <button disabled={blocked} onClick={() => { closeConfirmation(); onEnter(); }}>{t('player.proceed')}</button>
      </div>
    </dialog>
  </>;
}

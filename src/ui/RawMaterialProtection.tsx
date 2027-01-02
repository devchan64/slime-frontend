import {useState} from 'preact/hooks';
import {preservationLabel, protectionChange, RAW_SOURCE_LABEL, type ProtectionChange, type RawBatch} from '../client/rawBatches';
import {useTranslation} from '../i18n';
import {ConfirmationButton} from './ConfirmationButton';

type Props = {
  materialId: string;
  name: string;
  disabled: boolean;
  submit: (change: ProtectionChange) => void;
};

function BatchRow({batch, index, materialId, name, disabled, submit}: Props & {batch: RawBatch; index: number}) {
  const {t} = useTranslation();
  const [input, setInput] = useState('1');
  const max = batch.quantity - batch.reservedQuantity;
  const change = protectionChange(materialId, batch, Number(input));
  const label = t(batch.protected ? 'app.rawUnlock' : 'app.rawLock');
  const source = [t(RAW_SOURCE_LABEL[batch.source]), t(preservationLabel(batch))].join(' · ');
  return <section>
    <strong>{t('app.rawLot', {index, source, count: batch.quantity})}</strong>
    {batch.direct !== undefined && <small>{t(batch.direct ? 'app.rawDirect' : 'app.rawIndirect')}</small>}
    <p>{t('app.rawCounts', {available: batch.availableQuantity, reserved: batch.reservedQuantity,
      protected: batch.protected ? batch.quantity : 0})}</p>
    {batch.deliveryQuantity !== undefined && <p>{t('guild.eligibleQuantity',{count:batch.deliveryQuantity})}</p>}
    {max > 0 ? <div class="actions">
      <label>{t('app.rawAmount', {max})}
        <input type="number" min={1} max={max} step={1} value={input} disabled={disabled}
          onInput={event => setInput(event.currentTarget.value)}/>
      </label>
      <ConfirmationButton class="compact secondary" label={label} disabled={disabled || !change}
        description={t(batch.protected ? 'app.rawUnlockConfirm' : 'app.rawLockConfirm',
          {name, source, index, count: change?.quantity ?? 0})}
        onConfirm={() => { if (change && !disabled) submit(change); }}/>
    </div> : <small>{t('app.rawReserved')}</small>}
  </section>;
}

export function RawMaterialProtection({batches, ...props}: Props & {batches: RawBatch[]}) {
  const {t} = useTranslation();
  const available = batches.reduce((sum, batch) => sum + batch.availableQuantity, 0);
  return <details class="raw-protection">
    <summary>{t('app.rawManage', {available})}</summary>
    <p>{t('app.rawHelp')}</p>
    {batches.some(batch => batch.deliveryQuantity !== undefined) && <p>{t('guild.questDeliveryHelp')}</p>}
    {batches.map((batch, index) => <BatchRow {...props} key={batch.batchId} batch={batch} index={index+1}/>)}
  </details>;
}

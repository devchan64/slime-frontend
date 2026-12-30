import {useState} from 'preact/hooks';
import {useTranslation} from '../i18n';
import {GAME_API_PATH} from '../client/gameContract';
import type {Client} from '../client/api';
import {EquipmentComparison, type Preview} from './EquipmentComparison';

export function EquipmentPreview({client,disabled}:{client:Client;disabled:boolean}) {
  const {locale,t} = useTranslation();
  const [preview,setPreview] = useState<Preview>();
  const [selected,setSelected] = useState<string[]>([]);
  const [pending,setPending] = useState(false);
  const [failed,setFailed] = useState(false);
  async function compare(instanceIds:string[]) {
    const generation = client.state?.generation;
    setPending(true);
    setFailed(false);
    try {
      const result = await client.request(GAME_API_PATH.equipmentPreview,{instanceIds});
      if (generation !== client.state?.generation) return;
      setPreview(result);
      setSelected(instanceIds);
    } catch {
      setPreview(undefined);
      setFailed(true);
    } finally {
      setPending(false);
    }
  }
  const locked = disabled || pending;
  return <section aria-busy={pending}>
    <button class="secondary" disabled={locked} aria-expanded={!!preview}
      onClick={()=>preview ? setPreview(undefined) : void compare([])}>{t('player.carryPreview')}</button>
    {failed && <p role="alert">{t('player.carryRetry')}</p>}
    {preview && <EquipmentComparison preview={preview} selected={selected} locked={locked}
      compare={compare} locale={locale} t={t}/>}
  </section>;
}

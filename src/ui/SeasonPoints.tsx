import {useState} from 'preact/hooks';
import {useTranslation} from '../i18n';
import {GAME_API_PATH} from '../client/gameContract';
import type {Client} from '../client/api';
import {PointStatement, type History} from './PointStatement';

export function SeasonPoints({client,disabled}:{client:Client;disabled:boolean}) {
  const {locale,t} = useTranslation();
  const [history,setHistory] = useState<History>();
  const [pending,setPending] = useState(false);
  const [failed,setFailed] = useState(false);
  async function toggle() {
    if (history) return setHistory(undefined);
    const generation = client.state?.generation;
    setPending(true);
    setFailed(false);
    try {
      const result = await client.request(GAME_API_PATH.seasonPoints);
      if (generation === client.state?.generation) setHistory(result);
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }
  return <>
    <button class="secondary" disabled={disabled||pending} aria-expanded={!!history}
      onClick={()=>void toggle()}>{t('player.seasonStatement')}</button>
    {failed && <p role="alert">{t('player.statementError')}</p>}
    {history && <PointStatement history={history} locale={locale} t={t}/>}
  </>;
}

import {useState} from 'preact/hooks';
import type {Client} from '../client/api';
import {hasOpenWorldService} from '../client/worldSeriesContract';
import {useTranslation} from '../i18n';

export const FIRST_LESSON_SERVICE = 'firstLesson';
const LESSON_FACILITY = 'iseulon-bookshop';
const LESSON_PATH = `/v1/game/bookshops/${LESSON_FACILITY}/first-lesson`;

export function offersFirstLesson(client:Pick<Client, 'state'>, facility:string|null) {
  const me = client.state?.me;
  return facility===LESSON_FACILITY && me?.openWorldOnly===true && hasOpenWorldService(me);
}

export function FirstLesson({client,disabled}:{client:Client;disabled:boolean}) {
  const {t}=useTranslation();
  const [pending,setPending]=useState(false);
  const [failed,setFailed]=useState(false);
  const level=client.state?.me.skills.literacy;
  async function learn() {
    if(disabled || pending || level!==undefined) return;
    setPending(true);
    setFailed(false);
    try {
      await client.command(LESSON_PATH);
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }
  return <section aria-busy={pending}>
    <h3>{t('cards.firstLesson')}</h3>
    {level!==undefined ? <p role="status">{t('cards.lessonKnown',{level})}</p> : <>
      <p>{t('cards.lessonDescription')}</p>
      <button disabled={pending||disabled} onClick={learn}>{t('cards.learnFree')}</button>
      {failed && <p role="alert">{t('cards.lessonFailed')}</p>}
    </>}
  </section>;
}

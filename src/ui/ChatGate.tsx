import {useEffect, useState} from 'preact/hooks';
import type {Client} from '../client/api';
import {noticeText, type Notice} from '../client/notice';
import {useTranslation} from '../i18n';

type ChatGateProps = {
  client: Client;
  generation: number;
  epoch: number;
  room: string;
  approved: boolean;
  onReady: () => void;
  onExit: () => void;
};

export function ChatGate({client, generation, epoch, room, approved, onReady, onExit}: ChatGateProps) {
  const {t, locale} = useTranslation();
  const [error, setError] = useState<Notice>('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (approved) return;
    let cancelled = false;
    setError('');
    void client.connectCurrentChatRoom(() => !cancelled).then(() => {
      if (!cancelled) onReady();
    }).catch(reason => {
      if (!cancelled) setError(reason as Error);
    });
    return () => { cancelled = true; };
  }, [client, generation, epoch, room, approved, retry]);
  if (!error || approved) return null;
  return <section>
    <p role="alert">{noticeText(error, locale, t)}</p>
    <button onClick={() => setRetry(value => value + 1)}>{t('app.reconnect')}</button>
    <button class="secondary" onClick={onExit}>{t('common.logout')}</button>
  </section>;
}

import { chatSender } from './chatSender';
import { useEffect, useRef } from 'preact/hooks';
const chatClock = new Intl.DateTimeFormat('en-GB', {hour:'2-digit', minute:'2-digit', timeZone:'Asia/Seoul'});
function chatTimestamp(seconds?: number) {
  if (typeof seconds !== 'number' || seconds <= 0 || !Number.isFinite(new Date(seconds * 1000).getTime())) return null;
  const date = new Date(seconds * 1000);
  return <time dateTime={date.toISOString()}>{chatClock.format(date)} KST</time>;
}
const USER_CHAT_MESSAGE = 'USER';

// 실제 화면과 반응형 미리보기에서 같은 대화 입력 레이아웃을 사용한다.
export function ChatPanel({title, heroName, messages, value, disabled, onChange, onSubmit}: {
  title: string; heroName: string; messages: {id: string; name: string; kind?: string; text: string; at?: number}[];
  value: string; disabled: boolean; onChange: (value: string) => void; onSubmit: () => void;
}) {
  const chatLinesElement = useRef<HTMLDivElement>(null);
  const isSubmissionBlocked = disabled || !value.trim();
  const latestMessageIdentifier = messages.at(-1)?.id;
  useEffect(() => {
    const currentChatLinesElement = chatLinesElement.current;
    if (currentChatLinesElement) currentChatLinesElement.scrollTop = currentChatLinesElement.scrollHeight;
  }, [latestMessageIdentifier]);
  return <section class="card chat">
    <h3>{title}</h3>
    <div ref={chatLinesElement} class="chat-lines" aria-live="polite">
      {messages.map(message => <p key={message.id}><b>{(message.kind && message.kind !== USER_CHAT_MESSAGE) || message.name === heroName ? message.name : chatSender(message.name, heroName)}</b> {chatTimestamp(message.at)} {message.text}</p>)}
    </div>
    <form onSubmit={event => { event.preventDefault(); if (!isSubmissionBlocked) onSubmit(); }}>
      <input aria-label="채팅 메시지" maxLength={200} value={value} enterKeyHint="send"
        onInput={event => onChange(event.currentTarget.value)} placeholder="함께하는 모험가에게" />
      <button disabled={isSubmissionBlocked}>전송</button>
    </form>
  </section>;
}

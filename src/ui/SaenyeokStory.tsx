import {useState} from 'preact/hooks';
import type {Client} from '../client/api';
import {STORY_COMMAND_PATH} from '../client/travelContract';
import {useTranslation} from '../i18n';

type Place = {name: string; x: number; y: number; exits: number[]};
type Choice = {id: string; label: string; place?: number};
export type SaenyeokStep = {
  requestId?: string;
  sceneId?: string;
  title: string;
  chapter: string;
  place: number;
  location: string;
  places?: Place[];
  destination?: number;
  prompt?: string;
  skill?: string;
  feedback?: string;
  options: Choice[];
  lines?: {speaker: string; text: string}[];
  choices: string[];
  completed: number;
  total: number;
  party: string[];
  bag: string[];
  enemy?: string;
  turn?: number;
  rounds?: number;
  remaining?: number;
  victories: number;
  defeats: number;
};

// 도착지에서 각 길목까지의 거리를 구해 한 걸음 가까워지는 출구를 강조한다.
function distanceToGoal(places: Place[], goal: number) {
  const distances = new Map([[goal, 0]]);
  const queue = [goal];
  for (const point of queue) {
    for (const exit of places[point].exits) {
      if (distances.has(exit)) continue;
      distances.set(exit, distances.get(point)! + 1);
      queue.push(exit);
    }
  }
  return distances;
}

function StarwellMap({places, current, goal}: {places: Place[]; current: number; goal: number}) {
  const {t} = useTranslation();
  return <figure class="starwell-map">
    <figcaption>{t('app.starwell')} · {places[current].name} → <strong>{places[goal].name}</strong></figcaption>
    <svg viewBox="0 0 400 225" role="img" aria-label={places[goal].name}>
      {places.map((point, i) => point.exits.filter(j => j > i).map(j =>
        <line key={i + '-' + j} x1={point.x*4} y1={point.y*2} x2={places[j].x*4} y2={places[j].y*2}
          stroke={i === current || j === current ? '#86ffe4' : '#adc3cc'} stroke-opacity={i === current || j === current ? 1 : 0.47} stroke-dasharray="4 2" stroke-width="1.6" />))}
      {places.map((point, i) => <g key={i} transform={`translate(${point.x*4} ${point.y*2})`}>
        <circle stroke="#09232c" stroke-width="1.4" r={i === goal || i === current ? 7 : 3.5} fill={i === goal ? '#ffce85' : i === current ? '#72efd2' : '#89a7af'} />
        {(i === current || i === goal || places[current].exits.includes(i)) &&
          <text y={i === current ? -10 : 18} text-anchor={point.x < 12 ? 'start' : point.x > 86 ? 'end' : 'middle'}
            fill={i === goal ? '#ffce85' : '#effffa'} stroke="#0c222c" stroke-width="3" paint-order="stroke" font-size="11">
            {point.name}
          </text>}
      </g>)}
    </svg>
  </figure>;
}

type Props = {client: Client; step: SaenyeokStep; disabled: boolean; back: () => void};

export function SaenyeokStory({client, step, disabled, back}: Props) {
  const {t} = useTranslation();
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const busy = sending || disabled;
  const distances = step.places && step.destination !== undefined ? distanceToGoal(step.places, step.destination) : null;
  async function submit(action: string) {
    if (busy || !step.requestId) return;
    setSending(true);
    setFailed(false);
    try {
      await client.command(STORY_COMMAND_PATH, {action, stepRequestId: step.requestId});
    } catch {
      setFailed(true);
    } finally {
      setSending(false);
    }
  }
  if (!step.sceneId) return <main class="lobby"><section class="card">
    <p role="alert">{t('player.storyError')}</p><button onClick={back}>{t('app.back')}</button>
  </section></main>;
  return <main class="saenyeok-book">
    <header>
      <span class="saenyeok-figure" aria-hidden="true" />
      <div><small>{t('app.saenyeok')} · {step.chapter}</small>
        <h1>{step.sceneId} · {step.title}</h1>
        <span>{step.location} · {step.completed} / {step.total}</span>
      </div>
      <progress value={step.completed} max={step.total} />
    </header>
    <section key={step.requestId} aria-live="polite" aria-busy={sending}>
      {step.places && step.destination !== undefined &&
        <StarwellMap places={step.places} current={step.place} goal={step.destination} />}
      {step.enemy && <strong>{step.enemy} · {step.turn} / {step.rounds} · {t('app.formation')} {step.remaining}</strong>}
      {step.skill && <strong>{step.skill}</strong>}
      {step.feedback && <p role="status">{step.feedback}</p>}
      {step.prompt && <p>{step.prompt}</p>}
      {step.lines?.map(({speaker, text}, i) => <p key={i}>{speaker && <b>{speaker}</b>}{text}</p>)}
      {step.completed === step.total && <h2>{t('app.saenyeokEnd')}</h2>}
      <div class="saenyeok-actions">
        {step.options.map(option => {
          const closer = distances && option.place !== undefined &&
            distances.get(option.place)! < distances.get(step.place)!;
          return <button key={option.id} disabled={busy} class={!distances || closer ? '' : 'secondary'}
            onClick={() => submit(option.id)}>{closer && '↗ '}{option.label}</button>;
        })}
      </div>
      {failed && <p role="alert">{t('player.storyError')}</p>}
    </section>
    <details open={step.completed === step.total}>
      <summary>{t('app.storyNotebook')} · {step.victories} {t('app.encountersWon')} / {step.defeats} {t('app.retreats')}</summary>
      <p>{step.bag.join(' · ')}</p>
      {!!step.party.length && <p>{t('app.storyTeam')} · {step.party.join(' · ')}</p>}
      {!!step.choices.length && <p>{step.choices.join(' → ')}</p>}
    </details>
    <button class="secondary" disabled={sending} onClick={back}>← {t('app.startStories')}</button>
  </main>;
}

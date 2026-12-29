import {garamSceneNumber} from '../client/garamStep';
import type {MainJournalPage} from '../client/mainEventJournal';
import type {ComponentChild} from 'preact';
import {QUEST_STATUS} from '../client/quest-status.mjs';
import {REFINING_MISSION_STATUS} from '../client/refining-mission-validation.mjs';

// 페이지 안에서 서버 정렬 순서를 유지하고 종료 기록만 접는다.
export function renderJournalRecords<Entry extends {status:string}>(
  entries: readonly Entry[], historyLabel:string, renderEntry:(entry:Entry)=>ComponentChild,
) {
  const activeEntries: Entry[] = [];
  const pastEntries: Entry[] = [];
  for (const entry of entries) {
    (entry.status === REFINING_MISSION_STATUS.active || entry.status === QUEST_STATUS.accepted ? activeEntries : pastEntries).push(entry);
  }
  return <>
    {!!activeEntries.length && <ul class="bag-items">{activeEntries.map(renderEntry)}</ul>}
    {!!pastEntries.length && <details><summary>{historyLabel} ({pastEntries.length})</summary>
      <ul class="bag-items">{pastEntries.map(renderEntry)}</ul></details>}
  </>;
}

// 스토리 단서는 수령 의뢰와 별개이며 서버가 확인한 장면 순서대로 표시한다.
export function renderStoryRecords(scenes: MainJournalPage['storyScenes'], heading:string, historyHint:string) {
  if (!scenes?.length) return null;
  return <section class="story-records">
    <h3>{heading}</h3>
    <p class="story-record-hint">{historyHint}</p>
    {scenes.map(scene=>{
      const number = garamSceneNumber(scene.sceneId);
      const title = number ? `${number} · ${scene.title}` : scene.title;
      return <details key={scene.sceneId}>
        <summary>{title} ({scene.records.length})</summary>
        <dl>{scene.records.map(record=><div key={record.id}>
          <dt>{record.title}</dt><dd>{record.text}</dd>
        </div>)}</dl>
      </details>;
    })}
  </section>;
}

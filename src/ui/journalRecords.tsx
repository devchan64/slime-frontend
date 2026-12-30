import {garamSceneNumber} from '../client/garamStep';
import type {MainJournalPage} from '../client/mainEventJournal';
import type {ComponentChild, RefObject} from 'preact';
import {QUEST_STATUS} from '../client/quest-status.mjs';
import {REFINING_MISSION_STATUS} from '../client/refining-mission-validation.mjs';

// 진행 중인 메인 의뢰는 서버 순서를 유지하고, 완료 시각이 같은 기록도 원래 순서를 따른다.
export function orderMainJournalEntries(entries: MainJournalPage['entries']) {
  return [...entries].sort((a, b) => {
    if (a.completedAt === null) return b.completedAt === null ? 0 : -1;
    if (b.completedAt === null) return 1;
    return b.completedAt - a.completedAt;
  });
}

// 전달받은 순서를 유지하고 종료 기록만 접는다.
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
export function renderStoryRecords(scenes: MainJournalPage['storyScenes'], heading:string, historyHint:string,
  search?: {input:RefObject<HTMLInputElement>; resetLabel:string; query:string; label:string; update:(query:string)=>void; resultCount:(count:number)=>string}) {
  if (!scenes?.length) return null;
  const query = search?.query.trim().toLowerCase();
  const matches = scenes.filter(scene => !query ||
    [garamSceneNumber(scene.sceneId), scene.title, ...scene.records.flatMap(record => [record.title, record.text])]
      .some(value => value?.toLowerCase().includes(query)));
  return <section class="story-records" data-long-list={scenes.length >= 10 || undefined}>
    <h3>{heading}</h3>
    <p class="story-record-hint">{historyHint}</p>
    {search && <input ref={search.input} type="search" aria-label={search.label} placeholder={search.label}
      value={search.query} onInput={event=>search.update(event.currentTarget.value)}/>}
    {search && <small role="status">{query && search.resultCount(matches.length)}</small>}
    {search && query && !matches.length && <button type="button" class="secondary" onClick={() => {
      search.update('');
      search.input.current?.focus();
    }}>{search.resetLabel}</button>}
    {matches.map(scene=>{
      const number = garamSceneNumber(scene.sceneId);
      const title = number ? `${number} · ${scene.title}` : scene.title;
      return <details key={scene.sceneId} open={!!query}>
        <summary>{title} ({scene.records.length})</summary>
        <dl>{scene.records.map(record=><div key={record.id}>
          <dt>{record.title}</dt><dd>{record.text}</dd>
        </div>)}</dl>
      </details>;
    })}
  </section>;
}

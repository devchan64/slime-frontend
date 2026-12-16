import type {ComponentChild} from 'preact';

// 페이지 안에서 서버 정렬 순서를 유지하고 종료 기록만 접는다.
export function renderJournalRecords<Entry extends {status:string}>(
  entries: readonly Entry[], historyLabel:string, renderEntry:(entry:Entry)=>ComponentChild,
) {
  const activeEntries: Entry[] = [];
  const pastEntries: Entry[] = [];
  for (const entry of entries) {
    (entry.status === 'ACTIVE' || entry.status === 'ACCEPTED' ? activeEntries : pastEntries).push(entry);
  }
  return <>
    {!!activeEntries.length && <ul class="bag-items">{activeEntries.map(renderEntry)}</ul>}
    {!!pastEntries.length && <details><summary>{historyLabel} ({pastEntries.length})</summary>
      <ul class="bag-items">{pastEntries.map(renderEntry)}</ul></details>}
  </>;
}

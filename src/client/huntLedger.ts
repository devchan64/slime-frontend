export type HuntLedgerEntry = {
  id:number; monsterInstanceId:string; monsterTypeId:string; battleId:string;
  spawnId:string; mapId:string; quantity:number; result:string; createdAt:number;
};
export type HuntNameTranslations = Record<string,{ko:string;en:string}>;
export type HuntLedgerPage = {
  monsterNames?:HuntNameTranslations; mapNames?:HuntNameTranslations;
  entries:HuntLedgerEntry[]; totals:{monsterTypeId:string;quantity:number}[]; nextCursor:number|null;
};
export function parseHuntLedgerPage(receivedLedgerValue:unknown, requestedLedgerCursor=0):HuntLedgerPage {
  const currentLedgerPage=receivedLedgerValue as HuntLedgerPage;
  const invalidLedgerMessage='사냥 원장 응답이 올바르지 않습니다.';
  if(!Number.isSafeInteger(requestedLedgerCursor)||requestedLedgerCursor<0||!currentLedgerPage
    ||!Array.isArray(currentLedgerPage.entries)||!Array.isArray(currentLedgerPage.totals)) throw new Error(invalidLedgerMessage);
  const seenSpeciesIdentifiers=new Set<string>();
  for(const currentSpeciesTotal of currentLedgerPage.totals){
    if(!currentSpeciesTotal||typeof currentSpeciesTotal.monsterTypeId!=='string'||!currentSpeciesTotal.monsterTypeId
      ||seenSpeciesIdentifiers.has(currentSpeciesTotal.monsterTypeId)||!Number.isSafeInteger(currentSpeciesTotal.quantity)||currentSpeciesTotal.quantity<1)
      throw new Error(invalidLedgerMessage);
    seenSpeciesIdentifiers.add(currentSpeciesTotal.monsterTypeId);
  }
  let previousEntryIdentifier=requestedLedgerCursor;
  const seenInstanceIdentifiers=new Set<string>();
  for(const currentLedgerEntry of currentLedgerPage.entries){
    if(!currentLedgerEntry||!Number.isSafeInteger(currentLedgerEntry.id)||currentLedgerEntry.id<=previousEntryIdentifier
      ||!['monsterInstanceId','monsterTypeId','battleId','spawnId','mapId','result'].every(currentEntryKey=>
        typeof currentLedgerEntry[currentEntryKey as keyof HuntLedgerEntry]==='string'&&String(currentLedgerEntry[currentEntryKey as keyof HuntLedgerEntry]).length>0)
      ||seenInstanceIdentifiers.has(currentLedgerEntry.monsterInstanceId)||!seenSpeciesIdentifiers.has(currentLedgerEntry.monsterTypeId)
      ||!Number.isSafeInteger(currentLedgerEntry.quantity)||currentLedgerEntry.quantity<1
      ||!Number.isFinite(currentLedgerEntry.createdAt)||currentLedgerEntry.createdAt<0||!Number.isFinite(new Date(currentLedgerEntry.createdAt*1000).getTime()))
      throw new Error(invalidLedgerMessage);
    previousEntryIdentifier=currentLedgerEntry.id;seenInstanceIdentifiers.add(currentLedgerEntry.monsterInstanceId);
  }
  if(currentLedgerPage.nextCursor!==null&&(!currentLedgerPage.entries.length||currentLedgerPage.nextCursor!==previousEntryIdentifier))
    throw new Error(invalidLedgerMessage);
  validateHuntNameTranslations(currentLedgerPage.monsterNames, [...seenSpeciesIdentifiers]);
  validateHuntNameTranslations(currentLedgerPage.mapNames, currentLedgerPage.entries.map(currentLedgerEntry=>currentLedgerEntry.mapId));
  return currentLedgerPage;
}

function validateHuntNameTranslations(receivedNameTranslations:HuntNameTranslations|undefined, requiredNameIdentifiers:string[]) {
  if(receivedNameTranslations===undefined)return; // 이전 v1 응답은 식별자로 표시한다.
  if(!receivedNameTranslations||typeof receivedNameTranslations!=='object'||Array.isArray(receivedNameTranslations)
    ||requiredNameIdentifiers.some(currentNameIdentifier=>!Object.hasOwn(receivedNameTranslations,currentNameIdentifier))
    ||Object.values(receivedNameTranslations).some(currentNamePair=>!currentNamePair||typeof currentNamePair!=='object'
      ||Object.keys(currentNamePair).sort().join()!=='en,ko'||Object.values(currentNamePair).some(currentNameText=>typeof currentNameText!=='string'||!currentNameText.trim())))
    throw new Error('사냥 기록 이름 번역이 올바르지 않습니다.');
}
export function localizedHuntName(receivedNameTranslations:HuntNameTranslations|undefined,currentNameIdentifier:string,currentLocaleCode:'ko'|'en'):string {
  if(receivedNameTranslations===undefined)return currentNameIdentifier;
  return receivedNameTranslations[currentNameIdentifier][currentLocaleCode];
}

// 페이지 경계와 원장 순서를 유지하고 같은 전투에서 처치한 같은 종만 합산한다.
export function groupPageHunts(entries: readonly HuntLedgerEntry[]): HuntLedgerEntry[] {
  const groups = new Map<string, HuntLedgerEntry>();
  for (const entry of entries) {
    const key = JSON.stringify([entry.battleId, entry.monsterTypeId, entry.mapId, entry.result, entry.createdAt]);
    const previous = groups.get(key);
    if (!previous) {
      groups.set(key, {...entry});
      continue;
    }
    const quantity = previous.quantity + entry.quantity;
    if (!Number.isSafeInteger(quantity)) return [...entries];
    previous.quantity = quantity;
  }
  return [...groups.values()];
}

// 다른 플레이어의 기록으로 ID가 건너뛸 수 있어 실제 페이지 끝 ID만 이전 경로에 추가한다.
export function lastHuntPageInBatch(batch: HuntLedgerPage, cursors: number[], pageSize: number) {
  if (!Number.isSafeInteger(pageSize) || pageSize < 1) throw new RangeError("페이지 크기는 양의 정수여야 합니다.");
  const history = [...cursors];
  let start = 0;
  while (start + pageSize < batch.entries.length) {
    start += pageSize;
    history.push(batch.entries[start - 1].id);
  }
  return {page: {...batch, entries: batch.entries.slice(start)}, history};
}

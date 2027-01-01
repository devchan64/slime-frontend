import {storageRefreshProps} from './storageRefresh';
import type {Position} from '../client/types';
import {accountRewardPagePath, accountRewardClaimPath, CLAIM_ALL_REWARDS_PATH} from '../client/account-rewards.mjs';
import {GAME_STATE_PATH} from '../client/travelContract';
import {SkillCardPanel} from './SkillCardPanel';
import {ParcelPanel} from './ParcelPanel';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Client } from '../client/api';
import { LocalizedError, noticeText, type Notice } from '../client/notice';
import { parseAccountRewardPage, parseAccountRewardClaim, parseAccountRewardReceipt, type AccountRewardClaimSummary, rewardRemainingSeconds, REWARD_CLOCK_INTERVAL_MS, type AccountRewardPage } from '../client/accountRewards';
import { useTranslation } from '../i18n';
const ACCOUNT_STORAGE_CATEGORY = {
  cards: 'cards',
  parcels: 'parcels',
  rewards: 'rewards',
} as const;

const BULK_REWARD_SELECTION = Symbol();
const REWARD_SYNC_FAILED = 'rewards.syncFailed';
const REWARD_CLAIMED_NOTICE = 'rewards.claimed';

export type AccountStorageCategory = 'cards' | 'parcels' | 'rewards';

export function AccountRewardsPanel({pendingSkillReturn, onViewSkills, previewBookshop, gameSessionClient, actionsAreDisabled, initialStorageCategory = 'cards'}: {pendingSkillReturn?: {current:string|null}; onViewSkills?: () => void; previewBookshop?: (entrance: Position) => void; gameSessionClient: Client; actionsAreDisabled: boolean; initialStorageCategory?: AccountStorageCategory}) {
  const {t: translateRewardText, locale: currentLocaleCode} = useTranslation();
  const [selectedStorageCategory, setSelectedStorageCategory] = useState<AccountStorageCategory>(initialStorageCategory);
  const [rewardPageCursorHistory, setRewardPageCursorHistory] = useState<(string | undefined)[]>([undefined]);
  const [storedRewardPage, setStoredRewardPage] = useState<AccountRewardPage | null>(null);
  const [latestClaimSummary, setLatestClaimSummary] = useState<AccountRewardClaimSummary | null>(null);
  const [currentRewardNotice, setCurrentRewardNotice] = useState<Notice>('');
  const [requestedPageNumber, setRequestedPageNumber] = useState<number | null>(null);
  const [isRewardLoading, setIsRewardLoading] = useState(false);
  const [claimedRewardIdentifier, setClaimedRewardIdentifier] = useState<string | typeof BULK_REWARD_SELECTION | null>(null);
  const [rewardClockValue, setRewardClockValue] = useState(performance.now());
  const rewardPageStatus = useRef<HTMLSpanElement>(null);
  const rewardClockAnchor = useRef(performance.now());
  const activePanelReference = useRef(false);
  const pendingRewardRequest = useRef(false);
  const rewardSnapshotRequired = useRef(false);
  const initialSessionReference = useRef({
    owner: gameSessionClient.tokens?.user_id, generation: gameSessionClient.state?.generation,
    playerId: gameSessionClient.state?.me.id,
  });
  useLayoutEffect(() => {
    const pageStatusElement = rewardPageStatus.current;
    if (requestedPageNumber !== null && currentRewardNotice && pageStatusElement && document.activeElement === pageStatusElement) {
      pageStatusElement.closest('nav')?.scrollIntoView({block: 'nearest', inline: 'nearest'});
    }
  }, [currentRewardNotice, requestedPageNumber]);
  function panelSessionMatches() {
    return activePanelReference.current && gameSessionClient.tokens?.user_id === initialSessionReference.current.owner
      && gameSessionClient.state?.generation === initialSessionReference.current.generation
      && gameSessionClient.state?.me.id === initialSessionReference.current.playerId;
  }
  // 영수증 확인 뒤 가방 동기화만 실패하면 다음 새로고침에서 상태 조회만 다시 시도한다.
  async function refreshClaimedInventory() {
    try {
      const currentPlayerState = await gameSessionClient.request(GAME_STATE_PATH);
      if (!panelSessionMatches()) return false;
      gameSessionClient.accept(currentPlayerState);
      rewardSnapshotRequired.current = false;
      return panelSessionMatches();
    } catch {
      throw new LocalizedError(REWARD_SYNC_FAILED);
    }
  }

  function displayRewardPage(receivedRewardPage: AccountRewardPage) {
    rewardClockAnchor.current = performance.now();
    setRewardClockValue(rewardClockAnchor.current);
    setStoredRewardPage(receivedRewardPage);
  }

  async function loadRewardPage(pageNavigationHistory?: (string | undefined)[]) {
    if (pendingRewardRequest.current || !panelSessionMatches()) return;
    const requestedCursorHistory = pageNavigationHistory ?? [undefined];
    setRequestedPageNumber(pageNavigationHistory?.length ?? null);
    pendingRewardRequest.current = true;
    setIsRewardLoading(true);
    setCurrentRewardNotice('');
    try {
      if (rewardSnapshotRequired.current && !await refreshClaimedInventory()) return;
      const afterRewardIdentifier = requestedCursorHistory[requestedCursorHistory.length - 1];
      const receivedRewardPage = parseAccountRewardPage(await gameSessionClient.request(accountRewardPagePath(afterRewardIdentifier)));
      if (!panelSessionMatches()) return;
      displayRewardPage(receivedRewardPage);
      setLatestClaimSummary(null);
      setRewardPageCursorHistory(requestedCursorHistory);
    } catch (rewardRequestError) { if (panelSessionMatches()) setCurrentRewardNotice(rewardRequestError as Error); }
    finally { pendingRewardRequest.current = false; if (panelSessionMatches()) setIsRewardLoading(false); }
  }
  function navigateRewardPage(requestedCursorHistory: (string | undefined)[]) {
    rewardPageStatus.current?.focus();
    void loadRewardPage(requestedCursorHistory);
  }
  useEffect(() => {
    activePanelReference.current = true; void loadRewardPage();
    const rewardClockTimer = setInterval(() => setRewardClockValue(performance.now()), REWARD_CLOCK_INTERVAL_MS);
    return () => {activePanelReference.current = false; clearInterval(rewardClockTimer);};
  }, []);
  async function claimStoredRewards(currentRewardSelection: string | typeof BULK_REWARD_SELECTION) {
    if (pendingRewardRequest.current || actionsAreDisabled || !panelSessionMatches()) return;
    pendingRewardRequest.current = true;
    setRequestedPageNumber(null);
    setClaimedRewardIdentifier(currentRewardSelection);
    setCurrentRewardNotice('');
    setLatestClaimSummary(null);
    try {
      const isBulkClaim = currentRewardSelection === BULK_REWARD_SELECTION;
      const rewardClaimPath = isBulkClaim ? CLAIM_ALL_REWARDS_PATH : accountRewardClaimPath(currentRewardSelection);
      const currentClaimResponse = await gameSessionClient.request(rewardClaimPath, {});
      if (!panelSessionMatches()) return;

      if (isBulkClaim) {
        const receivedClaimSummary = parseAccountRewardClaim(currentClaimResponse);
        setLatestClaimSummary(receivedClaimSummary);
        setStoredRewardPage(null);
        setRewardPageCursorHistory([undefined]);
      } else {
        parseAccountRewardReceipt(currentClaimResponse, currentRewardSelection);
        setStoredRewardPage(previousRewardPage => previousRewardPage && ({
          ...previousRewardPage,
          entries: previousRewardPage.entries.filter(storedRewardEntry => storedRewardEntry.id !== currentRewardSelection),
        }));
        setCurrentRewardNotice({key: REWARD_CLAIMED_NOTICE});
      }

      rewardSnapshotRequired.current = true;
      const inventoryRefreshSucceeded = await refreshClaimedInventory();
      if (!inventoryRefreshSucceeded || !isBulkClaim || !panelSessionMatches()) return;
      const receivedRewardPage = parseAccountRewardPage(await gameSessionClient.request(accountRewardPagePath()));
      if (panelSessionMatches()) displayRewardPage(receivedRewardPage);
    } catch (rewardRequestError) {
      if (panelSessionMatches()) setCurrentRewardNotice(rewardRequestError as Error);
    } finally {
      pendingRewardRequest.current = false;
      if (panelSessionMatches()) setClaimedRewardIdentifier(null);
    }
  }
  const hasOtherPages = rewardPageCursorHistory.length > 1 || !!storedRewardPage?.nextCursor;
  const emptyRewardStorage = !hasOtherPages && storedRewardPage?.entries.length === 0;
  const rewardActionPending = isRewardLoading || claimedRewardIdentifier !== null;
  return <section class="account-storage" aria-label={translateRewardText('rewards.title')}>
    <div class="account-storage-categories" role="group" aria-label={translateRewardText('rewards.title')}>
      <button class="secondary" aria-pressed={selectedStorageCategory === ACCOUNT_STORAGE_CATEGORY.cards} aria-controls="account-storage-cards" onClick={() => setSelectedStorageCategory(ACCOUNT_STORAGE_CATEGORY.cards)}>{translateRewardText('cards.tab')}</button>
      <button class="secondary" aria-pressed={selectedStorageCategory === ACCOUNT_STORAGE_CATEGORY.parcels} aria-controls="account-storage-parcels" onClick={() => setSelectedStorageCategory(ACCOUNT_STORAGE_CATEGORY.parcels)}>{translateRewardText('parcels.title')}</button>
      <button class="secondary" aria-pressed={selectedStorageCategory === ACCOUNT_STORAGE_CATEGORY.rewards} aria-controls="account-storage-rewards" onClick={() => setSelectedStorageCategory(ACCOUNT_STORAGE_CATEGORY.rewards)}>{translateRewardText('rewards.loanRewards')}</button>
    </div>
    <div id="account-storage-cards" hidden={selectedStorageCategory !== ACCOUNT_STORAGE_CATEGORY.cards}>
    <SkillCardPanel pendingSkillReturn={pendingSkillReturn} onViewSkills={onViewSkills} previewBookshop={previewBookshop} key={`${gameSessionClient.state?.me.id}:${gameSessionClient.state?.generation}:${gameSessionClient.state?.epoch}`} gameSessionClient={gameSessionClient} actionsAreDisabled={actionsAreDisabled || isRewardLoading || claimedRewardIdentifier!==null}/>
    </div>
    <div id="account-storage-parcels" hidden={selectedStorageCategory !== ACCOUNT_STORAGE_CATEGORY.parcels}>
    <ParcelPanel gameSessionClient={gameSessionClient} actionsAreDisabled={actionsAreDisabled || isRewardLoading || claimedRewardIdentifier!==null}/>
    </div>
    <div id="account-storage-rewards" hidden={selectedStorageCategory !== ACCOUNT_STORAGE_CATEGORY.rewards}>
    <div class="card-inventory-tools">
      <strong>{translateRewardText('rewards.loanRewards')}</strong>
      <button class="secondary" {...storageRefreshProps(actionsAreDisabled || claimedRewardIdentifier !== null, isRewardLoading, loadRewardPage)}>{translateRewardText('rewards.refresh')}</button>
    </div>
    {!emptyRewardStorage && <>
      <p class="storage-terms">{translateRewardText('rewards.help')}</p>
      <button disabled={actionsAreDisabled || rewardActionPending || !(hasOtherPages || storedRewardPage?.entries.some(storedRewardEntry => rewardRemainingSeconds(storedRewardEntry.expiresAt, storedRewardPage.serverTime, rewardClockValue - rewardClockAnchor.current) > 0))} onClick={() => void claimStoredRewards(BULK_REWARD_SELECTION)}>{translateRewardText(claimedRewardIdentifier === BULK_REWARD_SELECTION ? 'rewards.claiming' : 'rewards.claimAll')}</button>
    </>}
    {hasOtherPages && <p>{translateRewardText('rewards.claimAllHelp')}</p>}
    {latestClaimSummary && <p role="status">{latestClaimSummary.claimedCount === 0
      ? translateRewardText('rewards.nothingClaimed')
      : translateRewardText('rewards.claimSummary', {count: latestClaimSummary.claimedCount, quantity: latestClaimSummary.materialQuantity})}</p>}
    {requestedPageNumber === null && currentRewardNotice && <p role={currentRewardNotice instanceof Error ? 'alert' : 'status'}>{noticeText(currentRewardNotice, currentLocaleCode, translateRewardText)}</p>}
    {requestedPageNumber === null && isRewardLoading && <p role="status">{translateRewardText('rewards.loading')}</p>}
    {!isRewardLoading && !(currentRewardNotice instanceof Error) && storedRewardPage?.entries.length === 0 && <div class="storage-empty">
      <strong>{translateRewardText('rewards.empty')}</strong>
      {emptyRewardStorage && <p>{translateRewardText('rewards.help')}</p>}
    </div>}
    <ul class="bag-items">{storedRewardPage?.entries.map(storedRewardEntry => {
      const remainingRewardSeconds = rewardRemainingSeconds(storedRewardEntry.expiresAt, storedRewardPage.serverTime, rewardClockValue - rewardClockAnchor.current);
      return <li key={storedRewardEntry.id}>
        {storedRewardEntry.materials.map(storedMaterialEntry => <div key={storedMaterialEntry.materialId}><strong>{storedMaterialEntry.nameTranslations[currentLocaleCode]}</strong><span>×{storedMaterialEntry.quantity.toLocaleString(currentLocaleCode)}</span></div>)}
        <p>{remainingRewardSeconds > 0 ? translateRewardText('rewards.remaining', {hours:Math.floor(remainingRewardSeconds / 3600), minutes:Math.floor(remainingRewardSeconds % 3600 / 60)}) : translateRewardText('rewards.expired')}</p>
        <p>{translateRewardText('rewards.expires', {time:new Date(storedRewardEntry.expiresAt * 1000).toLocaleString(currentLocaleCode)})}</p>
        <button disabled={actionsAreDisabled || rewardActionPending || remainingRewardSeconds <= 0} onClick={() => void claimStoredRewards(storedRewardEntry.id)}>{translateRewardText(claimedRewardIdentifier === storedRewardEntry.id ? 'rewards.claiming' : 'rewards.claim')}</button>
      </li>;
    })}</ul>
    {requestedPageNumber !== null && isRewardLoading && <p role="status">{translateRewardText('rewards.pageLoading', {page: requestedPageNumber})}</p>}
    {requestedPageNumber !== null && currentRewardNotice && <p role="alert">
      {noticeText(currentRewardNotice, currentLocaleCode, translateRewardText)} {translateRewardText('rewards.retryPage', {page: requestedPageNumber})}
    </p>}
    {storedRewardPage && hasOtherPages && <nav class="record-page-navigation ui-button-row" aria-label={translateRewardText('rewards.pagination')}>
      <button class="secondary" disabled={actionsAreDisabled || rewardActionPending || rewardPageCursorHistory.length <= 1} onClick={() => navigateRewardPage(rewardPageCursorHistory.slice(0, -1))}>{translateRewardText('rewards.previous')}</button>
      <span ref={rewardPageStatus} role="status" tabIndex={-1} aria-atomic="true">{translateRewardText('rewards.page', {page: rewardPageCursorHistory.length})}</span>
      <button class="secondary" disabled={actionsAreDisabled || rewardActionPending || !storedRewardPage.nextCursor} onClick={() => navigateRewardPage([...rewardPageCursorHistory, storedRewardPage.nextCursor!])}>{translateRewardText('rewards.next')}</button>
    </nav>}
    </div>
  </section>;
}

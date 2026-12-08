import {useState} from 'preact/hooks';
import {noticeText, type Notice} from '../client/notice';
import type {State} from '../client/types';
import {useTranslation} from '../i18n';

type StorySceneAction = 'START' | 'HOLD_CARGO' | 'RETIE_ROPE' | 'FINISH';

export function StoryProloguePanel({currentCharacterData, actionsAreDisabled, advanceStoryScene}: {
  currentCharacterData: State['me']; actionsAreDisabled: boolean;
  advanceStoryScene: (currentStoryAction: StorySceneAction) => Promise<unknown>;
}) {
  const {t, locale} = useTranslation();
  const [currentStoryError, setCurrentStoryError] = useState<Notice>('');
  const [storyCommandPending, setStoryCommandPending] = useState(false);
  async function submitSceneAction(currentStoryAction: StorySceneAction) {
    if (storyCommandPending || actionsAreDisabled) return;
    setCurrentStoryError('');
    setStoryCommandPending(true);
    try {
      await advanceStoryScene(currentStoryAction);
    } catch (currentActionError) {
      setCurrentStoryError(currentActionError as Error);
    } finally {
      setStoryCommandPending(false);
    }
  }
  const currentSceneProgress = currentCharacterData.storyPrologue;
  const sceneActionsDisabled = storyCommandPending || actionsAreDisabled || currentCharacterData.mode !== 'FIELD';
  if (currentSceneProgress === undefined) return <p>{t('journal.storyPending')}</p>;
  return <section aria-live="polite">
    <h4>{t('journal.sceneTitle')}</h4>
    {currentStoryError && <p role="alert">{noticeText(currentStoryError, locale, t)}</p>}
    {!!currentSceneProgress?.optionalCompanions.length && <p>{t('journal.sceneCompanions', {
      names: currentSceneProgress.optionalCompanions.map(currentStoryCompanion => currentStoryCompanion.name).join(', '),
    })}</p>}
    {currentCharacterData.mode !== 'FIELD' && <p>{t('journal.fieldRequired')}</p>}
    {!currentSceneProgress && <><p>{t('journal.departureParty')}</p>
      <button disabled={sceneActionsDisabled} onClick={() => void submitSceneAction('START')}>{t('journal.startScene')}</button></>}
    {currentSceneProgress?.stage === 'CHOICE' && <><p>{t('journal.cargoOpening')}</p>
      <div class="field-menu-actions">
        <button disabled={sceneActionsDisabled} onClick={() => void submitSceneAction('HOLD_CARGO')}>{t('journal.holdCargo')}</button>
        <button disabled={sceneActionsDisabled} onClick={() => void submitSceneAction('RETIE_ROPE')}>{t('journal.retieRope')}</button>
      </div></>}
    {currentSceneProgress?.stage === 'RESULT' && <><p>{t(currentSceneProgress.choice === 'HOLD_CARGO' ? 'journal.heldCargo' : 'journal.retiedRope')}</p>
      <p>{t('journal.cargoThanks')}</p>
      <button disabled={sceneActionsDisabled} onClick={() => void submitSceneAction('FINISH')}>{t('journal.finishScene')}</button></>}
    {currentSceneProgress?.stage === 'COMPLETE' && <p>{t('journal.departureReady')}</p>}
  </section>;
}

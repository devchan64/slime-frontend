import {SpectatorPlayback} from '../game/battle/spectatorPlayback';
import {protagonistName} from '../client/protagonist';
import {useEffect, useRef, useState} from 'preact/hooks';
import type {Client} from '../client/api';
import type {State} from '../client/types';
import {useTranslation} from '../i18n';
import {localizedSpectatorBattle} from '../client/monsterText';
import {SpectatorBattleCanvas} from './SpectatorBattleCanvas';
import {ChatPanel} from './ChatPanel';
import {WorldDrawer} from './WorldDrawer';
import {BATTLE_PREPARATION_FAILED} from '../client/gameContract';
import {BATTLE_UNIT_SIDE} from '../client/actorContract';
import {FIELD_MODE} from '../client/travelContract';

type SpectatorRoomProps = {
  heroName: string;
  gameSessionClient: Client;
  currentBattleIdentifier: string;
  latestMessageIdentifier?: string | null;
};

export function SpectatorBattleChat({heroName, gameSessionClient, currentBattleIdentifier, latestMessageIdentifier}: SpectatorRoomProps) {
  const {t} = useTranslation();
  const [chatPanelOpen, setChatPanelOpen] = useState(false);
  const [chatMessageText, setChatMessageText] = useState('');
  const [publicRoomMessages, setPublicRoomMessages] = useState<{id:string; name:string; text:string}[]>([]);
  const [chatRequestError, setChatRequestError] = useState('');
  const [sendingChatMessage, setSendingChatMessage] = useState(false);
  const [lastReadIdentifier, setLastReadIdentifier] = useState(latestMessageIdentifier);
  useEffect(() => {
    if (!chatPanelOpen) return;
    let requestStillCurrent = true;
    void gameSessionClient.request('/v1/game/spectating/' + encodeURIComponent(currentBattleIdentifier) + '/messages').then(result => {
      if (requestStillCurrent) {
        setPublicRoomMessages(result.entries);
        setLastReadIdentifier(latestMessageIdentifier);
        setChatRequestError('');
      }
    }).catch(error => { if (requestStillCurrent) setChatRequestError(error.message); });
    return () => { requestStillCurrent = false; };
  }, [gameSessionClient, currentBattleIdentifier, latestMessageIdentifier, chatPanelOpen]);
  async function sendPublicMessage() {
    if (sendingChatMessage || !chatMessageText.trim()) return;
    setSendingChatMessage(true);
    try {
      await gameSessionClient.command('/v1/game/spectating/messages', {battleId:currentBattleIdentifier, text:chatMessageText.trim()});
      setChatMessageText('');
      setChatRequestError('');
    } catch (error) {
      setChatRequestError(error instanceof Error ? error.message : String(error));
    } finally {
      setSendingChatMessage(false);
    }
  }
  return <section class="card spectator-chat">
    <button class="secondary" aria-expanded={chatPanelOpen} onClick={() => setChatPanelOpen(!chatPanelOpen)}>
      {t('battle.spectatorChat')}{!chatPanelOpen && latestMessageIdentifier && latestMessageIdentifier !== lastReadIdentifier && ' · ' + t('battle.spectatorUnread')}
    </button>
    {chatPanelOpen && <ChatPanel heroName={heroName} title={t('battle.spectatorAudience')} messages={publicRoomMessages} value={chatMessageText}
      disabled={sendingChatMessage} onChange={setChatMessageText} onSubmit={() => void sendPublicMessage()}/>}
    {chatRequestError && <p role="alert">{chatRequestError}</p>}
  </section>;
}

const publicActionLabels: Record<string,string> = {MOVE:'battle.move', ATTACK:'battle.attack', GUARD:'battle.guard',
  END_TURN:'battle.endTurn', SKILL:'battle.skills', SURRENDER:'battle.surrenderVote', WAIT:'battle.wait', AUTO_PLAY:'battle.spectatorAuto'};

export function SpectatorBattleView({currentGameState, gameSessionClient, leaveSpectatorBattle}: {
  currentGameState:State; gameSessionClient:Client; leaveSpectatorBattle:(id:string)=>void;
}) {
  const {t,locale} = useTranslation();
  const [showBattleRendering, setShowBattleRendering] = useState(false);
  const [showActionPresentation, setShowActionPresentation] = useState(true);
  const publicActionList = useRef<HTMLOListElement>(null);
  const [playback]=useState(()=>new SpectatorPlayback());
  const [,refresh]=useState(0);
  const completedBattleResult=currentGameState.me.spectatorResult;
  const {scene,view}=playback.update(currentGameState.spectating,completedBattleResult,
    showBattleRendering && showActionPresentation && currentGameState.me.mode===FIELD_MODE);
  const currentBattleView=localizedSpectatorBattle(view,locale);
  const latestPublicAction = currentBattleView?.actions.at(-1);
  useEffect(() => {
    const list = publicActionList.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [currentBattleView?.id, currentBattleView?.actionCount, currentBattleView?.actions.length, latestPublicAction?.turnId, latestPublicAction?.actor, latestPublicAction?.action]);
  const currentBattleIdentifier = currentBattleView?.id ?? completedBattleResult?.id;
  if (!currentBattleIdentifier || currentGameState.me.mode !== FIELD_MODE) return null;
  return <WorldDrawer title={t('battle.spectatorTitle')} onClose={() => leaveSpectatorBattle(currentBattleIdentifier)}>
    {completedBattleResult && !scene ? <p role="status">{t('battle.spectatorResult', {result:t('battle.spectatorResult' + (completedBattleResult.result === BATTLE_PREPARATION_FAILED ? 'PreparationFailed' : completedBattleResult.result))})}</p>
    : currentBattleView && <>
      <p role="status">{scene ? t('battle.spectatorPlayback',{turn:scene.turnId,name:currentBattleView.units[scene.actorIndex]?.name??'—'}) : t('battle.spectatorTurn', {round:currentBattleView.round,name:currentBattleView.currentActor ?? '—'})}</p>
      <label><input type="checkbox" checked={showBattleRendering} onChange={event => setShowBattleRendering(event.currentTarget.checked)}/> {t('battle.spectatorRendering')}</label>
      {showBattleRendering && <>
        <label><input type="checkbox" checked={showActionPresentation} onChange={event => setShowActionPresentation(event.currentTarget.checked)}/> {t('battle.spectatorActionEffects')}</label>
        <SpectatorBattleCanvas scene={scene} onFinish={finished=>{playback.finish(finished);refresh(value=>value+1);}}
          mapId={currentGameState.map.id} battle={currentBattleView} label={t('battle.spectatorRendering')} showEffects={showActionPresentation}/>
      </>}
      <ul>{currentBattleView.units.map((unit,index) => <li key={index}>{t(unit.side === BATTLE_UNIT_SIDE.ally ? 'battle.ally' : 'battle.enemy')} · {unit.name}
        {' (' + unit.position.column + ', ' + unit.position.row + ')'}{unit.healthBand && ' · ' + t('battle.spectatorHealth' + unit.healthBand)}</li>)}</ul>
      <h3>{t('battle.spectatorActions')}</h3>
      <ol ref={publicActionList} class="spectator-actions">{currentBattleView.actions.map((action,index) => <li key={index}>{t('battle.turnNumber',{turn:action.turnId})} · {action.actor} · {publicActionLabels[action.action] ? t(publicActionLabels[action.action]) : action.action}</li>)}</ol>
      {!completedBattleResult && <SpectatorBattleChat heroName={protagonistName(currentGameState.me, locale, t('common.heroName'))} key={currentBattleIdentifier} currentBattleIdentifier={currentBattleIdentifier} gameSessionClient={gameSessionClient}
        latestMessageIdentifier={currentGameState.spectatorChatRevision}/>}
    </>}
  </WorldDrawer>;
}

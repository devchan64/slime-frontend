import { useEffect, useRef } from "preact/hooks";
import type { State } from "../client/types";
import { PlayerSettings } from "./PlayerSettings";

type Props = {
  me: State["me"];
  disabled: boolean;
  command: (path: string, body?: Record<string, unknown>) => unknown;
  onClose: () => void;
};

export function PlayerSettingsDialog({ me, disabled, command, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return <dialog ref={dialog} class="player-dialog" aria-labelledby="player-settings-title"
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <header class="player-dialog-header">
      <h2 id="player-settings-title">플레이어 설정</h2>
      <button class="secondary compact" onClick={onClose} autoFocus>닫기</button>
    </header>
    <PlayerSettings me={me} disabled={disabled} command={command} expanded />
    {!["LOBBY", "FIELD"].includes(me.mode) && <p>전투·조우 준비 중에는 CP를 분배할 수 없습니다.</p>}
  </dialog>;
}

import {useEffect, useRef} from "preact/hooks";
import {useTranslation} from "../i18n";
import "./communityWindow.css";

export const COMMUNITY_PATH = "/community/";
export const COMMUNITY_ROUTE = "#/community";
const FRAME = {ready:"slime.community.ready", grant:"slime.community.grant", leave:"slime.community.leave"};

// 같은 출처의 커뮤니티 프레임에만 현재 액세스 토큰을 전달한다. 게임 입력과 구독은 추가하지 않는다.
export function CommunityWindow({token, close}: {token?:string; close:()=>void}) {
  const {t} = useTranslation();
  const modal = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(()=>{
    const dialog = modal.current!;
    const receive = (event:MessageEvent)=>{
      const target = frame.current?.contentWindow;
      if (!target || event.origin !== location.origin || event.source !== target) return;
      if (event.data?.type === FRAME.ready)
        target.postMessage({type:FRAME.grant,token},location.origin);
      if (event.data?.type === FRAME.leave) close();
    };
    window.addEventListener("message",receive);
    dialog.showModal();
    frame.current!.src = COMMUNITY_PATH;
    return ()=>{
      window.removeEventListener("message",receive);
      dialog.close();
    };
  },[]);
  return <dialog ref={modal} class="community-window" aria-label={t("auth.community")}
    onCancel={event=>{event.preventDefault();close();}}>
    <button class="secondary" onClick={close}>{t("common.close")}</button>
    <iframe ref={frame} title={t("auth.community")} />
  </dialog>;
}

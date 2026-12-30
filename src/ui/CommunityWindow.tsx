import {useEffect, useRef} from "preact/hooks";
import {useTranslation} from "../i18n";
import "./communityWindow.css";

export const COMMUNITY_PATH = "/community/";
export const COMMUNITY_ROUTE = "#/community";
const FRAME = {ready:"slime.community.ready", grant:"slime.community.grant", leave:"slime.community.leave"};

// 같은 출처의 커뮤니티 창이 요청할 때만 인증한다. 실패해도 공개 글은 읽을 수 있다.
export function CommunityWindow({requestToken, close, returnHash}: {returnHash:string; requestToken:()=>Promise<string|undefined>; close:()=>void}) {
  const {t} = useTranslation();
  const modal = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(()=>{
    const dialog = modal.current!;
    let active = true;
    const receive = async (event:MessageEvent)=>{
      const target = frame.current?.contentWindow;
      if (!target || event.origin !== location.origin || event.source !== target) return;
      if (event.data?.type === FRAME.ready) {
        const token = await requestToken().catch(()=>undefined);
        if (active && frame.current?.contentWindow === target)
          target.postMessage({type:FRAME.grant,token,unavailable:!token},location.origin);
      }
      if (event.data?.type === FRAME.leave) close();
    };
    window.addEventListener("message",receive);
    dialog.showModal();
    frame.current!.src = COMMUNITY_PATH + returnHash;
    return ()=>{
      active = false;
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

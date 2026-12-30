import { useTranslation } from "../i18n";
import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";

// 보조 메뉴는 맵의 카메라와 선택 상태를 유지한 채 열고 닫는다.
export function WorldDrawer({ title, onClose, children, suspended = false, preventDismissal = false }: {
  suspended?: boolean;
  preventDismissal?: boolean; title: string; onClose: () => void; children: ComponentChildren;
}) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  // 연결 안내가 모달 뒤에 가려지지 않도록 조사 목록과 펼친 기록은 그대로 두고 닫는다.
  useLayoutEffect(() => {
    if (suspended) return;
    const previous = document.activeElement;
    const element = dialog.current!;
    element.showModal();
    return () => {
      element.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, [suspended]);
  const closeButton = useRef<HTMLButtonElement>(null);
  // 같은 dialog 안에서 메뉴가 교체되면 이전 버튼이 사라져 초점이 본문으로 빠질 수 있다.
  useLayoutEffect(() => {
    if (dialog.current?.open && document.activeElement === document.body) {
      closeButton.current?.focus();
    }
  }, [title]);
  return <dialog ref={dialog} class="world-drawer" aria-labelledby="world-drawer-title"
    onCancel={event => { event.preventDefault(); if (!preventDismissal) onClose(); }}>
    <div class="drawer-heading"><h2 id="world-drawer-title">{title}</h2>
      {!preventDismissal && <button ref={closeButton} class="secondary compact" autoFocus onClick={onClose}>{t("common.close")}</button>}</div>
    {children}
  </dialog>;
}

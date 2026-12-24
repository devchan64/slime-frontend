import { render } from "preact";
import "./styles.css";

const root = document.getElementById("app") as HTMLElement;
if (import.meta.env.MODE === "community") {
  const communityFontStylesheet = document.createElement("link");
  communityFontStylesheet.rel = "stylesheet";
  communityFontStylesheet.href = "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css";
  document.head.append(communityFontStylesheet);
  void import("./ui/CommunityWorld").then(({ CommunityWorld }) => render(<CommunityWorld />, root));
} else {
  void Promise.all([import("./ui/App"), import("./ui/design-system/official-fonts.css")]).then(([{ App }]) => render(<App />, root));
}

// 로컬 플레이 중에는 모듈 변경으로 메모리의 로그인 세션과 전장을 버리지 않는다.
if (import.meta.hot && import.meta.env.MODE !== "community") {
  const playing = () => location.pathname === "/auth/callback" || location.hash.startsWith("#/");
  // Vite 6은 disconnect 리스너가 끝나면 서버를 폴링하고 페이지를 새로고침한다.
  // 게임 소켓의 자체 재접속을 유지하고 탭을 떠날 때 개발용 연결 처리를 끝낸다.
  import.meta.hot.on("vite:ws:disconnect", () => {
    if (!playing()) return;
    console.info("[SLIME] 개발 서버 재기동 중 플레이를 유지합니다. 코드 갱신은 새로고침 후 재개됩니다.");
    return new Promise<void>(resolve => {
      window.addEventListener("pagehide", () => resolve(), { once: true });
    });
  });
  import.meta.hot.accept("./ui/App", () => {
    if (!playing()) {
      location.reload();
      return;
    }
    console.info("[SLIME] 플레이 중 변경된 게임 코드는 새로고침 후 적용됩니다.");
  });
}

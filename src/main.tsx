import {AUTH_CALLBACK} from './client/authRoute';
import { render } from "preact";
import "./styles.css";
import "./ui/fieldStoryReader.css";
import {COMMUNITY_BUILD_MODE} from './client/buildMode';


const VITE_DISCONNECTED = "vite:ws:disconnect";
const VITE_RELOAD = "vite:beforeFullReload";
const GAME_ROUTE_PREFIX = "#/";

const root = document.getElementById("app") as HTMLElement;
if (import.meta.env.MODE === COMMUNITY_BUILD_MODE) {
  const communityFontStylesheet = document.createElement("link");
  communityFontStylesheet.rel = "stylesheet";
  communityFontStylesheet.href = "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css";
  document.head.append(communityFontStylesheet);
  void import("./ui/CommunityWorld").then(({ CommunityWorld }) => render(<CommunityWorld />, root));
} else {
  void Promise.all([import("./ui/App"), import("./ui/design-system/official-fonts.css")]).then(([{ App }]) => render(<App />, root));
}

// 로컬 플레이 중에는 모듈 변경으로 메모리의 로그인 세션과 전장을 버리지 않는다.
if (import.meta.hot && import.meta.env.MODE !== COMMUNITY_BUILD_MODE) {
  const playing = () => location.pathname === AUTH_CALLBACK || location.hash.startsWith(GAME_ROUTE_PREFIX);
  // Vite 6은 리스너가 끝난 뒤 페이지를 다시 연다. 플레이 중에는 개발용 갱신 큐만
  // 보류하고 게임 소켓과 메모리 세션은 유지한다. 직접 새로고침하면 새 코드를 받는다.
  function deferReloadDuringPlay() {
    if (!playing()) return;
    console.info("[SLIME] 플레이를 유지합니다. 개발 코드 변경은 새로고침 후 적용됩니다.");
    return new Promise<void>(resolve => {
      window.addEventListener("pagehide", () => resolve(), { once: true });
    });
  }
  import.meta.hot.on(VITE_DISCONNECTED, deferReloadDuringPlay);
  import.meta.hot.on(VITE_RELOAD, deferReloadDuringPlay);
  import.meta.hot.accept("./ui/App", () => {
    if (!playing()) {
      location.reload();
      return;
    }
    console.info("[SLIME] 플레이 중 변경된 게임 코드는 새로고침 후 적용됩니다.");
  });
}

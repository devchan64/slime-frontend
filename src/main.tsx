import {AUTH_CALLBACK} from './client/authRoute';
import { render } from "preact";
import "./styles.css";
import {COMMUNITY_BUILD_MODE} from './client/buildMode';


const VITE_DISCONNECTED = "vite:ws:disconnect";
const VITE_RELOAD = "vite:beforeFullReload";
const GAME_ROUTE_PREFIX = "#/";
const SESSION_MARKER = "[data-preserve-session]";

const root = document.getElementById("app") as HTMLElement;

// 앱과 언어팩을 불러오지 못해도 복구할 수 있게 진입점에서 직접 표시한다.
// 인증 콜백은 사용자가 선택할 때만 현재 주소 그대로 다시 연다.
function showStartupFailure() {
  render(<main class="location-loading">
    <section class="loading-card" role="alert">
      <h2 lang="ko">게임을 불러오지 못했습니다</h2>
      <p lang="en">The game could not load.</p>
      <button type="button" onClick={() => location.reload()}>
        <span lang="ko">다시 불러오기</span> · <span lang="en">Reload</span>
      </button>
    </section>
  </main>, root);
}

if (import.meta.env.MODE === COMMUNITY_BUILD_MODE) {
  const communityFontStylesheet = document.createElement("link");
  communityFontStylesheet.rel = "stylesheet";
  communityFontStylesheet.href = "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css";
  document.head.append(communityFontStylesheet);
  void import("./ui/CommunityWorld").then(({ CommunityWorld }) => render(<CommunityWorld />, root), showStartupFailure);
} else {
  void Promise.all([import("./ui/App"), import("./ui/design-system/official-fonts.css")]).then(([{ App }]) => render(<App />, root), showStartupFailure);
}

// 시작 화면에서 로그인하거나 커뮤니티를 열면 URL이 /여도 메모리에만 있는 세션이 있다.
// 갱신 요청마다 현재 화면을 읽어 로그아웃한 뒤에는 다시 자동 갱신을 허용한다.
if (import.meta.hot && import.meta.env.MODE !== COMMUNITY_BUILD_MODE) {
  const preserveSession = () => location.pathname === AUTH_CALLBACK ||
    location.hash.startsWith(GAME_ROUTE_PREFIX) || root.querySelector(SESSION_MARKER) !== null;

  // Vite 6은 이벤트 리스너가 끝나면 문서를 다시 연다. 수동 새로고침은 그대로 허용한다.
  function deferReloadDuringSession() {
    if (!preserveSession()) return;
    console.info("[SLIME] 현재 세션을 유지합니다. 개발 코드 변경은 새로고침 후 적용됩니다.");
    return new Promise<void>(resolve => {
      window.addEventListener("pagehide", () => resolve(), { once: true });
    });
  }
  import.meta.hot.on(VITE_DISCONNECTED, deferReloadDuringSession);
  import.meta.hot.on(VITE_RELOAD, deferReloadDuringSession);
  import.meta.hot.accept("./ui/App", () => {
    if (!preserveSession()) {
      location.reload();
      return;
    }
    console.info("[SLIME] 현재 세션을 유지합니다. 개발 코드 변경은 새로고침 후 적용됩니다.");
  });
}

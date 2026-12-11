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

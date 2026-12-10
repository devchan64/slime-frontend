import { render } from "preact";
import "./styles.css";

const root = document.getElementById("app") as HTMLElement;
if (import.meta.env.MODE === "community") {
  void import("./ui/CommunityWorld").then(({ CommunityWorld }) => render(<CommunityWorld />, root));
} else {
  void import("./ui/App").then(({ App }) => render(<App />, root));
}

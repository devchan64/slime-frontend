import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
async function loadAccountClient(currentEnvironmentValues) {
  const currentClientBuild = await build({
    stdin: { contents: "export {Client} from './client/api';export {noticeText} from './client/notice';", resolveDir: process.cwd() + "/src" },
    bundle: true,
    write: false,
    format: "esm",
    platform: "node",
    define: { "import.meta.env": JSON.stringify(currentEnvironmentValues) },
    plugins: [{ name: "test-locale", setup(currentBuildContext) {
      currentBuildContext.onResolve({ filter: /^\.\.\/i18n$/ }, () => ({ path: "locale", namespace: "test" }));
      currentBuildContext.onLoad({ filter: /.*/, namespace: "test" }, () => ({ contents: 'export const getLocale=()=>"ko";' }));
    } }]
  });
  const { Client, noticeText } = await import("data:text/javascript;base64," + Buffer.from(currentClientBuild.outputFiles[0].contents).toString("base64"));
  const currentTestClient = new Client();
  currentTestClient.connect = async () => {
  };
  return { client: currentTestClient, noticeText };
}
const cmd = await build({ entryPoints: ["src/client/battleCommand.ts"], bundle: true, write: false, format: "esm" });
const { buildBattleCommand } = await import("data:text/javascript;base64," + Buffer.from(cmd.outputFiles[0].contents).toString("base64"));
const scenarios = {
  ok: "정상 해제는 다시 조회하지 않는다",
  on: "해제 거절 뒤 같은 전투 자동 켜짐을 알린다",
  off: "이미 꺼진 전투에 해제를 반복하지 않는다",
  before: "거절 응답보다 앞선 실시간 갱신을 보존한다",
  during: "조회 중 더 새 실시간 상태가 오면 이전 응답을 버린다",
  after: "조회 뒤 실시간 자동 꺼짐을 수신한다",
  ended: "전투 종료 후 이전 명령을 재전송하지 않는다",
  other: "교체된 전투에는 이전 해제를 적용하지 않는다",
  generation: "다른 세대의 조회 결과를 버린다",
  player: "다른 캐릭터의 조회 결과를 버린다",
  session: "세션 교체 중에는 갱신을 취소한다",
  disconnect: "개발 프록시가 끊겨도 상태 조회는 한 번만 보낸다",
  failed: "조회 실패 시 자동 꺼짐으로 단정하지 않는다",
  enable: "자동 시작 명령의 기존 충돌 처리를 유지한다",
  move: "일반 이동은 자동 해제 복구를 실행하지 않는다",
  conflict: "기존 VERSION_CONFLICT 처리를 유지한다"
};
for (const [kind, title] of Object.entries(scenarios)) {
  test(title, async (t) => {
    const { client, noticeText } = await loadAccountClient({ DEV: kind === "disconnect" });
    client.stopped = false;
    client.tokens = { access_token: "test", user_id: "hero", expires_in: 3600 };
    const state = (revision, enabled = true) => ({
      messages: [],
      protocolVersion: 2,
      generation: 1,
      epoch: 1,
      cursor: 10 + revision,
      serverTime: 1,
      location: { id: "a" },
      me: { id: "hero", mode: "IN_BATTLE" },
      battle: { id: "current", turnId: 2, version: 10 + revision, status: "ACTIVE", units: [{ id: "hero", ap: 7 - revision, automaticPlay: enabled }, { id: "enemy", dangerCells: [{ column: revision, row: 3 }] }] }
    });
    client.accept(state(0));
    const calls = [];
    t.mock.method(globalThis, "fetch", async (url, opt) => {
      calls.push(String(url).split("/").at(-1));
      if (calls.length === 1) {
        if (kind === "ok") return Response.json({ state: state(1, false) });
        if (kind === "before") client.accept(state(2, false));
        return Response.json({ code: kind === "conflict" ? "VERSION_CONFLICT" : "STALE_STATE", message: "전투 버전을 확인하세요." }, { status: 409 });
      }
      if (kind === "disconnect") throw new TypeError("disconnected");
      const latest = state(1, kind !== "off");
      if (kind === "during") client.accept(state(2, false));
      if (kind === "session") client.sessionRevision++;
      if (kind === "player") latest.me.id = "otherHero";
      if (kind === "generation") latest.generation++;
      if (kind === "ended") latest.battle = null;
      if (kind === "other") latest.battle.id = "other";
      return kind === "failed" ? Response.json({ code: "ERROR" }, { status: 503 }) : Response.json(latest);
    });
    let error;
    try {
      await client.command("/v1/game/battle/commands", buildBattleCommand(client.state.battle, { type: kind === "move" ? "MOVE" : "AUTO_PLAY", enabled: kind === "enable", position: null }));
    } catch (e) {
      error = e;
    }
    const noRead = ["ok", "enable", "move"].includes(kind);
    assert.deepEqual(calls, noRead ? ["commands"] : ["commands", "state"]);
    if (kind === "after") client.accept(state(2, false));
    if (["on", "off", "other", "ended", "failed", "disconnect"].includes(kind)) {
      const ko = noticeText(error, "ko", (key) => key);
      const en = noticeText(error, "en", (key) => key);
      assert.match(ko, /[가-힣]/);
      assert.match(en, /auto battle|battle ended/i);
    }
    const battle = client.state.battle;
    if (["on", "after"].includes(kind)) assert.match(error.message, /다시 꺼/);
    if (["before", "during", "off"].includes(kind)) assert.match(error.message, /이미 꺼져/);
    if (["other", "ended"].includes(kind)) assert.match(error.message, /끝나거나/);
    if (["player", "generation", "session"].includes(kind)) assert.equal(error.key, "network.sessionChanged");
    if (kind === "conflict") assert.equal(error.code, "VERSION_CONFLICT");
    if (["failed", "disconnect"].includes(kind)) assert.match(error.message, /확인하지 못/);
    if (kind === "ended") return assert.equal(battle, null);
    const i = ["before", "during", "after"].includes(kind) ? 2 : ["failed", "disconnect", "player", "session", "generation", "enable", "move"].includes(kind) ? 0 : 1;
    assert.equal(battle.units[0].ap, 7 - i);
    assert.equal(battle.units[1].dangerCells[0].column, i);
    assert.equal(battle.units[0].automaticPlay, !["before", "during", "after", "off", "ok"].includes(kind));
  });
}

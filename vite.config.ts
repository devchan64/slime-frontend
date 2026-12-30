import {engineCachePlugin} from './scripts/engine-cache.mjs';
import {createBattlefieldPreviewPlugin} from './scripts/battlefield-preview-data.mjs';
import {createContentImagePlugin} from './scripts/content-image-module.mjs';
import {createMapMusicPlugin} from './scripts/map-bgm-module.mjs';
import {createAssetListPlugin} from "./scripts/asset-list-module.mjs";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { ServerResponse } from "node:http";
import { join } from "node:path";
import { defineConfig, type Plugin, type ProxyOptions } from "vite";
import { fileURLToPath } from "node:url";
import {COMMUNITY_BUILD_MODE} from './src/client/buildMode';

const SHARED_ASSET_ROOT = fileURLToPath(new URL("../slime-assets/assets", import.meta.url));
const FRONTEND_PROJECT_ROOT = fileURLToPath(new URL(".", import.meta.url));
const COMMUNITY_ORIGIN = "http://127.0.0.1:18082";
// 관리 게이트웨이는 재기동 ID만 기록한다. Vite가 자신의 연결을 직접 정리한다.
function reviewRestartPlugin(): Plugin {
  return {
    name: 'slime-review-restart',
    apply: 'serve',
    configureServer(server) {
      if (server.config.mode === COMMUNITY_BUILD_MODE || !server.httpServer) return;
      const directory = join(FRONTEND_PROJECT_ROOT, '.local');
      const request = join(directory, 'review-restart.request');
      mkdirSync(directory, {recursive: true});
      const readJob = () => existsSync(request) ? readFileSync(request, 'utf8') : 'initial';
      const started = readJob();
      server.httpServer.once('listening', () => {
        writeFileSync(join(directory, 'review-vite.ack'), started);
      });
      const timer = setInterval(() => {
        const next = readJob();
        if (next !== started && /^[0-9a-f-]{36}$/.test(next)) {
          clearInterval(timer);
          void server.restart();
        }
      }, 500);
      timer.unref();
      server.httpServer.once('close', () => clearInterval(timer));
    },
  };
}

// 정적 배포에는 dist만 전달되므로 설치된 패키지의 고지 원문을 빌드에 포함한다.
function createLicenseNoticePlugin(): Plugin {
  const dependencyLicenseFiles = [
    "preact/LICENSE", "phaser/LICENSE.md", "eventemitter3/LICENSE", "yaml/LICENSE", "vite/LICENSE.md",
  ];
  return {
    name: "slime-license-notices",
    apply: "build",
    generateBundle() {
      const readProjectFile = (relativeFilePath: string) =>
        readFileSync(join(FRONTEND_PROJECT_ROOT, relativeFilePath), "utf8");
      const dependencyLicenseTexts = dependencyLicenseFiles.map(packageLicensePath =>
        packageLicensePath + "\n\n" + readProjectFile("node_modules/" + packageLicensePath));
      dependencyLicenseTexts.push(readProjectFile("LICENSES/Phaser-components.txt"));
      this.emitFile({type: "asset", fileName: "LICENSE.txt", source: readProjectFile("LICENSE")});
      this.emitFile({type: "asset", fileName: "LICENSES/MIT.txt", source: readProjectFile("LICENSES/MIT.txt")});
      this.emitFile({type: "asset", fileName: "THIRD-PARTY-NOTICES.txt", source: dependencyLicenseTexts.join("\n\n")});
    },
    transformIndexHtml() {
      return [
        {tag: "link", attrs: {rel: "license", href: "/LICENSE.txt", title: "게임 코드 라이선스"}},
        {tag: "link", attrs: {rel: "license", href: "/THIRD-PARTY-NOTICES.txt", title: "제3자 소프트웨어 고지"}},
      ];
    },
  };
}
const GAME_API_ORIGIN = "http://127.0.0.1:18080";
const LOGIN_API_ORIGIN = "http://127.0.0.1:18766";
const LOGIN_ENDPOINTS = "^/v1/auth/(?:local/|session(?:[?]|$)|logout(?:[?]|$)|community/login(?:[?]|$))";
const LOCAL_LOGIN_MODE = "game-cognito";

function localApiProxy(ws = false, target = GAME_API_ORIGIN): ProxyOptions {
  return {
    target, ws,
    configure(proxy) {
      // Vite의 기본 오류 처리기가 빈 500을 쓰기 전에 연결 실패를 구분한다.
      proxy.on("error", (error, _request, response) => {
        if (!(response instanceof ServerResponse) || response.headersSent || response.writableEnded) return;
        const code = (error as NodeJS.ErrnoException).code;
        if (code !== "ECONNREFUSED" && code !== "ECONNRESET" && code !== "EPIPE" && code !== "ETIMEDOUT") return;
        const refused = code === "ECONNREFUSED";
        response.writeHead(503, {"Content-Type": "application/json", "Cache-Control": "no-store"})
          .end(JSON.stringify({
            ok: false,
            code: refused ? "DEV_API_REFUSED" : "DEV_API_INTERRUPTED",
            messages: refused ? {
              ko: "개발 API에 연결할 수 없습니다. 잠시 후 다시 시도하세요.",
              en: "The development API is unavailable. Try again shortly.",
            } : {
              ko: "개발 API 연결이 끊겼습니다. 다시 시도하기 전에 진행 상태를 확인하세요.",
              en: "The development API connection was interrupted. Check progress before retrying.",
            },
          }));
      });
    },
  };
}

// Linux에서는 다른 개발 도구와 inotify 한도를 공유하지 않도록 폴링한다.
const LOCAL_WATCH_POLL_INTERVAL = 500;
const LOCAL_WATCH_BINARY_INTERVAL = 1000;
const LOCAL_WATCH_IGNORED_PATHS = ["**/.local/**", "**/.tmp/**", "**/report/**"];
export default defineConfig(({mode}) => ({
  publicDir: fileURLToPath(new URL("../slime-assets/assets/ui/web-public/", import.meta.url)),
  plugins: [engineCachePlugin(), reviewRestartPlugin(), createLicenseNoticePlugin(), createBattlefieldPreviewPlugin(), createAssetListPlugin(), createMapMusicPlugin(), createContentImagePlugin(fileURLToPath(new URL('../slime-assets',import.meta.url)))],
  server: {
    fs: { allow: [FRONTEND_PROJECT_ROOT, SHARED_ASSET_ROOT] },
    host: "127.0.0.1",
    port: 8080,
    strictPort: true,
    watch: {
      usePolling: process.platform === "linux",
      interval: LOCAL_WATCH_POLL_INTERVAL,
      binaryInterval: LOCAL_WATCH_BINARY_INTERVAL,
      ignored: LOCAL_WATCH_IGNORED_PATHS,
    },
    proxy: {
      "/community/": COMMUNITY_ORIGIN,
      "/v1/community/": COMMUNITY_ORIGIN,
      // 프로필 조회(/v1/auth/me)와 월드 소켓은 게임 API에 남긴다.
      ...(mode === LOCAL_LOGIN_MODE ? {[LOGIN_ENDPOINTS]: localApiProxy(false, LOGIN_API_ORIGIN)} : {}),
      "^/v[12]/": localApiProxy(true),
      "/healthz": localApiProxy(),
      "/readyz": localApiProxy(),
    },
  },
  build: {
    rollupOptions: { output: { manualChunks: { phaser: ["phaser"] } } },
  },
}));

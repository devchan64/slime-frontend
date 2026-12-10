import {createBattlefieldPreviewPlugin} from './scripts/battlefield-preview-data.mjs';
import {createContentImagePlugin} from './scripts/content-image-module.mjs';
import {createMapMusicPlugin} from './scripts/map-bgm-module.mjs';
import {createAssetListPlugin} from "./scripts/asset-list-module.mjs";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { defineConfig, type Plugin } from "vite";
import { fileURLToPath } from "node:url";
const SHARED_ASSET_ROOT = fileURLToPath(new URL("../slime-assets/assets", import.meta.url));
const FRONTEND_PROJECT_ROOT = fileURLToPath(new URL(".", import.meta.url));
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
// Linux에서는 다른 개발 도구와 inotify 한도를 공유하지 않도록 폴링한다.
const LOCAL_WATCH_POLL_INTERVAL = 500;
const LOCAL_WATCH_BINARY_INTERVAL = 1000;
const LOCAL_WATCH_IGNORED_PATHS = ["**/.local/**", "**/.tmp/**", "**/report/**"];
export default defineConfig(() => ({
  publicDir: fileURLToPath(new URL("../slime-assets/assets/ui/web-public/", import.meta.url)),
  plugins: [createLicenseNoticePlugin(), createBattlefieldPreviewPlugin(), createAssetListPlugin(), createMapMusicPlugin(), createContentImagePlugin(fileURLToPath(new URL('../slime-assets',import.meta.url)))],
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
      "^/v[12]/": { target: "http://127.0.0.1:18080", ws: true },
      "/healthz": "http://127.0.0.1:18080",
      "/readyz": "http://127.0.0.1:18080",
    },
  },
  build: {
    rollupOptions: { output: { manualChunks: { phaser: ["phaser"] } } },
  },
}));

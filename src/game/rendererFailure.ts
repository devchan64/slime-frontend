// Phaser는 컨텍스트 생성 실패에 별도 오류 코드를 제공하지 않는다.
const WEBGL_FAILURES = new Set(['WebGL unsupported', 'Cannot create WebGL context, aborting.']);
const MISSING_EXPORT = /does not provide an export named|doesn't provide an export named|export .* was not found in/i;

export class InvalidMapViewportError extends Error {}

/** 모듈을 불러오기 전의 오류와 게임 생성 단계의 오류를 분리한다. 원문은 진단 로그에만 남긴다. */
export function rendererFailureNotice(error:unknown, moduleLoaded:boolean) {
  const message = error instanceof Error ? error.message : '';
  if (!moduleLoaded) {
    return {key: MISSING_EXPORT.test(message) ? 'app.rendererVersionMismatch' : 'app.rendererModuleLoadFailed'};
  }
  if (error instanceof InvalidMapViewportError) return {key:'app.rendererViewportInvalid'};
  if (WEBGL_FAILURES.has(message)) return {key:'app.webglUnsupported'};
  return {key:'app.rendererInitFailed'};
}

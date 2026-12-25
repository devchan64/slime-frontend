import path from 'node:path';

const STAGING_ROOT = 'SLIME_RENDERER_STAGING_ROOT';

// 일괄 배포는 검증 전까지 전용 임시 디렉터리에만 쓴다. 기존 개별 빌드 경로도 유지한다.
export function rendererOutput(project, kind, version) {
  const root = process.env[STAGING_ROOT] || path.join(project, '.tmp');
  return path.join(root, kind, version);
}

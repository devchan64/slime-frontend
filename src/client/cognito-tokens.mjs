export const LOCAL_COGNITO_DOMAIN = 'http://127.0.0.1:18765';
export const LOCAL_COGNITO_CLIENT_ID = 'slime-local-game';
export const LOCAL_COGNITO_MODE = 'game-cognito';
const LOCAL_APPLICATION_STAGE = 'local';
const LOCAL_LOGIN_ENABLED = '1';

export class RetryableTokenError extends Error {}

export function readCognitoProviderOrigin(domain, clientId) {
  if (typeof domain !== 'string' || !URL.canParse(domain) || typeof clientId !== 'string' || !clientId.trim())
    throw new Error('Cognito 도메인과 공개 앱 클라이언트 ID를 설정하세요.');
  const origin = new URL(domain);
  if (origin.href === LOCAL_COGNITO_DOMAIN + '/' && clientId === LOCAL_COGNITO_CLIENT_ID) {
    const localLoginEnabled = typeof window === 'undefined'
      ? typeof process !== 'undefined' && process.env.APP_ENV === LOCAL_APPLICATION_STAGE && process.env.SLIME_LOCAL_TEST_LOGIN === LOCAL_LOGIN_ENABLED
      : import.meta.env?.DEV && (import.meta.env?.MODE === LOCAL_COGNITO_MODE || import.meta.env?.VITE_LOCAL_TEST_LOGIN === LOCAL_LOGIN_ENABLED) &&
        ['http://localhost:8080','http://127.0.0.1:8080'].includes(window.location.origin);
    if (localLoginEnabled) return origin;
  }
  if (origin.protocol !== 'https:' || origin.href !== origin.origin + '/')
    throw new Error('Cognito 도메인에는 경로와 인증 정보가 없는 HTTPS 주소를 사용하세요.');
  return origin;
}

// 웹과 텍스트 클라이언트 모두 공급자 토큰을 메모리에만 보관한다.
export async function requestCognitoTokens(domain, clientId, grant, fetcher = fetch) {
  const origin = readCognitoProviderOrigin(domain,clientId);
  const response = await fetcher(new URL('/oauth2/token', origin).href, {
    method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'},
    body:new URLSearchParams({...grant,client_id:clientId}), credentials:'omit',
    cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)
  });
  if (response.status >= 500 || response.status === 408 || response.status === 429)
    throw new RetryableTokenError('인증 서버에 일시적으로 연결할 수 없습니다.');
  if (!response.ok) throw new Error('Cognito 인증이 만료되었습니다. 다시 로그인하세요.');
  const tokens = await response.json();
  const refresh = tokens.refresh_token ?? grant.refresh_token;
  if (typeof tokens.access_token !== 'string' || !tokens.access_token ||
      typeof refresh !== 'string' || !refresh || !Number.isFinite(tokens.expires_in) || tokens.expires_in <= 0)
    throw new Error('Cognito 토큰 응답을 확인할 수 없습니다.');
  return {access_token:tokens.access_token,refresh_token:refresh,expires_in:tokens.expires_in};
}

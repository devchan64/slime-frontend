import {AUTH_CALLBACK, COMMUNITY_LOGIN} from './authRoute';
import {LocalizedError} from './notice';
import {LOCAL_COGNITO_DOMAIN, LOCAL_COGNITO_CLIENT_ID, LOCAL_COGNITO_MODE, readCognitoProviderOrigin} from './cognito-tokens.mjs';
export const usesLocalCognito = import.meta.env?.DEV && import.meta.env?.MODE === LOCAL_COGNITO_MODE;
export const currentProviderDomain = usesLocalCognito ? LOCAL_COGNITO_DOMAIN : import.meta.env?.VITE_COGNITO_DOMAIN;
export const currentClientIdentifier = usesLocalCognito ? LOCAL_COGNITO_CLIENT_ID : import.meta.env?.VITE_COGNITO_CLIENT_ID;
const COGNITO_SIGNUP_ACTION = 'signup';
export const EXTERNAL_PROVIDERS = ['Kakao', 'Google', 'Naver'] as const;
export type LoginAction = typeof EXTERNAL_PROVIDERS[number] | 'login' | 'signup';
const COGNITO_AUTHORIZATION_PATH = {signup: '/signup', login: '/oauth2/authorize'} as const;
const pendingAuthorizationKey = "slime.cognito.authorization";

export class InvalidAuthorizationRequestError extends Error {}

function createProviderUrl(currentEndpointPath: string) {
  const currentProviderOrigin = readCognitoProviderOrigin(currentProviderDomain,currentClientIdentifier);
  return new URL(currentEndpointPath, currentProviderOrigin);
}

function encodeAuthorizationBytes(currentRandomBytes: Uint8Array) {
  return btoa(String.fromCharCode(...currentRandomBytes)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

const LOCAL_READY_PATH = "/v1/auth/local/ready";
const LOCAL_READY_WINDOW_MS = 40_000;
const LOCAL_PROBE_TIMEOUT_MS = 3_000;
const LOCAL_RETRY_DELAY_MS = 1_000;
const LOCAL_UNAVAILABLE = "auth.localUnavailable";
const LOCAL_RETRYABLE_STATUS = new Set([500, 502, 503, 504]);

// 개발 API가 자동 재기동 중이면 연결이 끊기거나 프록시가 5xx를 반환할 수 있다.
async function localLoginReady(timeoutMs: number): Promise<boolean> {
  const signal = AbortSignal.timeout(timeoutMs);
  try {
    const response = await fetch(LOCAL_READY_PATH, {
      credentials: "omit", redirect: "error", cache: "no-store", signal,
    });
    if (response.status === 404) throw new LocalizedError("auth.localModeMismatch");
    if (LOCAL_RETRYABLE_STATUS.has(response.status)) return false;
    if (!response.ok) throw new LocalizedError(LOCAL_UNAVAILABLE);
    const result = await response.json();
    if (typeof result?.ready !== "boolean") throw new LocalizedError(LOCAL_UNAVAILABLE);
    return result.ready;
  } catch (error) {
    if (error instanceof LocalizedError) throw error;
    if (signal.aborted || error instanceof TypeError) return false;
    throw new LocalizedError(LOCAL_UNAVAILABLE);
  }
}

// 준비 상태만 재조회한다. 인증 요청 생성과 페이지 이동은 준비 확인 후 한 번만 수행한다.
async function checkLocalLoginReadiness() {
  if (import.meta.env.VITE_API_BASE_URL) throw new LocalizedError("auth.localOriginRequired");
  const deadline = performance.now() + LOCAL_READY_WINDOW_MS;
  while (true) {
    const remaining = Math.ceil(deadline - performance.now());
    if (remaining <= 0) break;
    if (await localLoginReady(Math.min(remaining, LOCAL_PROBE_TIMEOUT_MS))) return;
    if (deadline - performance.now() <= LOCAL_RETRY_DELAY_MS) break;
    await new Promise(resolve => setTimeout(resolve, LOCAL_RETRY_DELAY_MS));
  }
  throw new LocalizedError(LOCAL_UNAVAILABLE);
}

export async function startCognitoLogin(currentAuthenticationAction: LoginAction = "login", currentInterfaceLanguage: "ko" | "en" = "ko") {
  const localSignup = usesLocalCognito && currentAuthenticationAction === COGNITO_SIGNUP_ACTION;
  const currentAuthorizeUrl = createProviderUrl(localSignup ? COGNITO_AUTHORIZATION_PATH.signup : COGNITO_AUTHORIZATION_PATH.login);
  if (usesLocalCognito) await checkLocalLoginReadiness();
  const currentRequestState = encodeAuthorizationBytes(crypto.getRandomValues(new Uint8Array(32)));
  const currentCodeVerifier = encodeAuthorizationBytes(crypto.getRandomValues(new Uint8Array(32)));
  const currentChallengeDigest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(currentCodeVerifier));
  currentAuthorizeUrl.search = new URLSearchParams({response_type: "code", scope: "openid", client_id: currentClientIdentifier,
    redirect_uri: location.origin + AUTH_CALLBACK, state: currentRequestState,
    code_challenge_method: "S256", code_challenge: encodeAuthorizationBytes(new Uint8Array(currentChallengeDigest))}).toString();
  if (currentAuthorizeUrl.origin === LOCAL_COGNITO_DOMAIN) currentAuthorizeUrl.searchParams.set("lang", currentInterfaceLanguage);
  if (!usesLocalCognito) {
    const provider = EXTERNAL_PROVIDERS.find(name => name === currentAuthenticationAction);
    if (!provider) throw new InvalidAuthorizationRequestError("외부 로그인 방법을 선택하세요.");
    currentAuthorizeUrl.searchParams.set("identity_provider", provider);
  }
  const communityRoute = location.hash?.startsWith(COMMUNITY_LOGIN) ? location.hash : undefined;
  sessionStorage.setItem(pendingAuthorizationKey, JSON.stringify({communityRoute, currentRequestState, currentCodeVerifier, createdAt: Date.now()}));
  location.assign(currentAuthorizeUrl.href);
}

export function consumeCognitoCallback() {
  const currentCallbackParams = new URLSearchParams(location.search);
  history.replaceState(null, "", "/");
  const pendingAuthorizationRecord = sessionStorage.getItem(pendingAuthorizationKey);
  sessionStorage.removeItem(pendingAuthorizationKey);
  const currentAuthorizationCode = currentCallbackParams.get("code");
  const currentSavedRequest = JSON.parse(pendingAuthorizationRecord || "null");
  if (!currentAuthorizationCode || !currentSavedRequest || currentCallbackParams.get("state") !== currentSavedRequest.currentRequestState ||
      Date.now() - currentSavedRequest.createdAt > 600000)
    throw new InvalidAuthorizationRequestError("인증 요청이 만료되었거나 취소되었습니다. 다시 로그인하세요.");
  // 인증 요청 검증이 끝난 뒤 같은 탭의 커뮤니티 복귀 경로만 복원한다.
  const route = currentSavedRequest.communityRoute;
  if (typeof route === "string" && route.startsWith(COMMUNITY_LOGIN))
    history.replaceState(null, "", "/" + route);
  return {code: currentAuthorizationCode, code_verifier: currentSavedRequest.currentCodeVerifier as string};
}

export function finishCognitoLogout() {
  // 로컬 발급기는 브라우저 세션을 보관하지 않는다. 게임 로그아웃 후 외부 이동이 필요 없다.
  if (usesLocalCognito) return;
  const currentLogoutUrl = createProviderUrl("/logout");
  currentLogoutUrl.search = new URLSearchParams({client_id: currentClientIdentifier, logout_uri: location.origin + "/"}).toString();
  location.assign(currentLogoutUrl.href);
}

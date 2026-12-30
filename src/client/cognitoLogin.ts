import {AUTH_CALLBACK} from './authRoute';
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

async function checkLocalLoginReadiness() {
  if (import.meta.env.VITE_API_BASE_URL) throw new LocalizedError("auth.localOriginRequired");
  try {
    const currentHealthResponse = await fetch("/v1/auth/local/ready", {
      credentials: "omit", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(3000),
    });
    if (currentHealthResponse.status === 404) throw new LocalizedError("auth.localModeMismatch");
    if (currentHealthResponse.ok && (await currentHealthResponse.json())?.ready === true) return;
  } catch (currentHealthError) {
    if (currentHealthError instanceof LocalizedError) throw currentHealthError;
  }
  throw new LocalizedError("auth.localUnavailable");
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
  sessionStorage.setItem(pendingAuthorizationKey, JSON.stringify({currentRequestState, currentCodeVerifier, createdAt: Date.now()}));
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
  return {code: currentAuthorizationCode, code_verifier: currentSavedRequest.currentCodeVerifier as string};
}

export function finishCognitoLogout() {
  // 로컬 발급기는 브라우저 세션을 보관하지 않는다. 게임 로그아웃 후 외부 이동이 필요 없다.
  if (usesLocalCognito) return;
  const currentLogoutUrl = createProviderUrl("/logout");
  currentLogoutUrl.search = new URLSearchParams({client_id: currentClientIdentifier, logout_uri: location.origin + "/"}).toString();
  location.assign(currentLogoutUrl.href);
}

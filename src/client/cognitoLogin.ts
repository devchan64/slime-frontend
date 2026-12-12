import {readCognitoProviderOrigin} from './cognito-tokens.mjs';
const currentProviderDomain = import.meta.env?.VITE_COGNITO_DOMAIN;
const currentClientIdentifier = import.meta.env?.VITE_COGNITO_CLIENT_ID;
const pendingAuthorizationKey = "slime.cognito.authorization";

export class InvalidAuthorizationRequestError extends Error {}

function createProviderUrl(currentEndpointPath: string) {
  const currentProviderOrigin = readCognitoProviderOrigin(currentProviderDomain,currentClientIdentifier);
  return new URL(currentEndpointPath, currentProviderOrigin);
}

function encodeAuthorizationBytes(currentRandomBytes: Uint8Array) {
  return btoa(String.fromCharCode(...currentRandomBytes)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

export async function startCognitoLogin(currentAuthenticationAction: "login" | "signup" = "login", currentInterfaceLanguage: "ko" | "en" = "ko") {
  const currentAuthorizeUrl = createProviderUrl(currentAuthenticationAction === "signup" ? "/signup" : "/oauth2/authorize");
  const currentRequestState = encodeAuthorizationBytes(crypto.getRandomValues(new Uint8Array(32)));
  const currentCodeVerifier = encodeAuthorizationBytes(crypto.getRandomValues(new Uint8Array(32)));
  const currentChallengeDigest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(currentCodeVerifier));
  currentAuthorizeUrl.search = new URLSearchParams({response_type: "code", scope: "openid", client_id: currentClientIdentifier,
    redirect_uri: location.origin + "/auth/callback", state: currentRequestState,
    code_challenge_method: "S256", code_challenge: encodeAuthorizationBytes(new Uint8Array(currentChallengeDigest))}).toString();
  if (currentAuthorizeUrl.origin === "http://127.0.0.1:18765") currentAuthorizeUrl.searchParams.set("lang", currentInterfaceLanguage);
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
  const currentLogoutUrl = createProviderUrl("/logout");
  currentLogoutUrl.search = new URLSearchParams({client_id: currentClientIdentifier, logout_uri: location.origin + "/"}).toString();
  location.assign(currentLogoutUrl.href);
}

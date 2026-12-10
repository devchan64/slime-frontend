import {readCognitoProviderOrigin} from './cognito-tokens.mjs';
const currentProviderDomain = import.meta.env?.VITE_COGNITO_DOMAIN;
const currentClientIdentifier = import.meta.env?.VITE_COGNITO_CLIENT_ID;
const pendingAuthorizationKey = "slime.cognito.authorization";

function createProviderUrl(currentEndpointPath: string) {
  const currentProviderOrigin = readCognitoProviderOrigin(currentProviderDomain,currentClientIdentifier);
  return new URL(currentEndpointPath, currentProviderOrigin);
}

function encodeAuthorizationBytes(currentRandomBytes: Uint8Array) {
  return btoa(String.fromCharCode(...currentRandomBytes)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

export const usesLocalReviewProvider = currentProviderDomain === "http://127.0.0.1:18765" || currentProviderDomain === "http://127.0.0.1:18765/";

export async function startCognitoLogin(currentAuthenticationAction: "login" | "signup" | "review" = "login") {
  const currentAuthorizeUrl = createProviderUrl(currentAuthenticationAction === "signup" ? "/signup" :
    usesLocalReviewProvider && currentAuthenticationAction === "login" ? "/login" : "/oauth2/authorize");
  const currentRequestState = encodeAuthorizationBytes(crypto.getRandomValues(new Uint8Array(32)));
  const currentCodeVerifier = encodeAuthorizationBytes(crypto.getRandomValues(new Uint8Array(32)));
  const currentChallengeDigest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(currentCodeVerifier));
  currentAuthorizeUrl.search = new URLSearchParams({response_type: "code", scope: "openid", client_id: currentClientIdentifier,
    redirect_uri: location.origin + "/auth/callback", state: currentRequestState,
    code_challenge_method: "S256", code_challenge: encodeAuthorizationBytes(new Uint8Array(currentChallengeDigest))}).toString();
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
    throw new Error("인증 요청이 만료되었거나 취소되었습니다. 다시 로그인하세요.");
  return {code: currentAuthorizationCode, code_verifier: currentSavedRequest.currentCodeVerifier as string};
}

export function finishCognitoLogout() {
  const currentLogoutUrl = createProviderUrl("/logout");
  currentLogoutUrl.search = new URLSearchParams({client_id: currentClientIdentifier, logout_uri: location.origin + "/"}).toString();
  location.assign(currentLogoutUrl.href);
}

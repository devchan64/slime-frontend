import {readCognitoProviderOrigin} from '../src/client/cognito-tokens.mjs';
import {createHash, randomBytes} from 'node:crypto';
import {createServer} from 'node:http';

export async function authorizeTextClient(currentAbortSignal) {
  const currentClientIdentifier = process.env.COGNITO_CLIENT_ID;
  const currentLoginDomain = readCognitoProviderOrigin(process.env.COGNITO_DOMAIN,currentClientIdentifier);
  const currentRequestState = randomBytes(32).toString('base64url');
  const currentCodeVerifier = randomBytes(32).toString('base64url');
  const currentRedirectUri = 'http://127.0.0.1:8765/auth/callback';
  const currentLoginUrl = new URL('/oauth2/authorize', currentLoginDomain);
  currentLoginUrl.search = new URLSearchParams({client_id:currentClientIdentifier, response_type:'code', scope:'openid',
    redirect_uri:currentRedirectUri, state:currentRequestState, code_challenge_method:'S256',
    code_challenge:createHash('sha256').update(currentCodeVerifier).digest('base64url')}).toString();
  return new Promise((resolve, reject) => {
    const currentCallbackServer = createServer((request, response) => {
      if (!request.url?.startsWith('/auth/callback?')) {
        response.writeHead(404).end();
        return;
      }
      const currentCallbackUrl = new URL(request.url, currentRedirectUri);
      if (request.method !== 'GET' || request.headers.host !== '127.0.0.1:8765' ||
          currentCallbackUrl.pathname !== '/auth/callback' || currentCallbackUrl.searchParams.get('state') !== currentRequestState) {
        response.writeHead(400).end();
        return;
      }
      const currentAuthorizationCode = currentCallbackUrl.searchParams.get('code');
      response.writeHead(200, {'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}).end('터미널로 돌아가세요.');
      finishAuthorization();
      if (currentAuthorizationCode) resolve({client:'cli',code:currentAuthorizationCode,code_verifier:currentCodeVerifier});
      else reject(new Error('Cognito 로그인이 취소되었습니다.'));
    });
    function finishAuthorization() {
      clearTimeout(currentLoginTimer);
      currentAbortSignal.removeEventListener('abort', cancelAuthorization);
      currentCallbackServer.close();
    }
    function cancelAuthorization() {
      finishAuthorization();
      reject(new Error('로그인 대기가 종료되었습니다.'));
    }
    const currentLoginTimer = setTimeout(cancelAuthorization, 600000);
    currentAbortSignal.addEventListener('abort', cancelAuthorization, {once:true});
    currentCallbackServer.once('error', error => {finishAuthorization(); reject(error);});
    if (currentAbortSignal.aborted) return cancelAuthorization();
    currentCallbackServer.listen(8765, '127.0.0.1', () => console.log('이 컴퓨터의 브라우저에서 로그인하세요.\n' + currentLoginUrl.href));
  });
}

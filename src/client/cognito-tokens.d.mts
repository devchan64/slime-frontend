export const LOCAL_COGNITO_DOMAIN: string;
export const LOCAL_COGNITO_CLIENT_ID: string;
export const LOCAL_COGNITO_MODE: string;
export class RetryableTokenError extends Error {}
export function readCognitoProviderOrigin(domain: unknown, clientId: unknown): URL;
export function requestCognitoTokens(domain: string, clientId: string, grant: Record<string,string>, fetcher?: typeof fetch):
  Promise<{access_token:string; refresh_token:string; expires_in:number}>;

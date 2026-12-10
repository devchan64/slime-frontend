import {useEffect, useState} from 'preact/hooks';

type World = {
  playerId: string;
  channel: string;
  coins: number;
  revision: number;
  pendingExploration: string | null;
};

async function requestWorldApi<T>(path: string, token?: string, body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {'Content-Type': 'application/json', ...(token && {Authorization: 'Bearer ' + token})},
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
    redirect: 'error',
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(typeof error?.detail === 'string' ? error.detail : '요청 실패 (' + response.status + ')');
  }
  return response.json();
}

export function CommunityWorld() {
  const [token, setToken] = useState('');
  const [world, setWorld] = useState<World | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reward, setReward] = useState<number | null>(null);
  const [requestId, setRequestId] = useState('');

  useEffect(() => {
    if (!token || !world?.pendingExploration) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const next = await requestWorldApi<World>('/v1/community/world', token);
        if (!active) return;
        setWorld(next);
        setError('');
        if (!next.pendingExploration) {
          setReward(next.coins - world!.coins);
          setRequestId('');
          return;
        }
      } catch (failure) {
        if (!active) return;
        setError(String(failure));
      }
      timer = setTimeout(refresh, 1000);
    }
    timer = setTimeout(refresh, 500);
    return () => { active = false; clearTimeout(timer); };
  }, [token, world?.pendingExploration]);

  async function login(form: HTMLFormElement) {
    setBusy(true);
    setError('');
    try {
      const values = new FormData(form);
      const session = await requestWorldApi<{access_token: string}>('/v1/auth/community/login', undefined,
        {login_name: values.get('username'), password: values.get('password')});
      const initial = await requestWorldApi<World>('/v1/community/world', session.access_token);
      setWorld(initial);
      setToken(session.access_token);
      form.reset();
    } catch (failure) { setError(String(failure)); }
    finally { setBusy(false); }
  }

  async function explore() {
    if (!world || busy) return;
    setBusy(true);
    setError('');
    setReward(null);
    const id = requestId || crypto.randomUUID();
    setRequestId(id);
    try {
      await requestWorldApi('/v1/community/explorations', token, {requestId: id, revision: world.revision});
      const next = await requestWorldApi<World>('/v1/community/world', token);
      setWorld(next);
      if (!next.pendingExploration) {
        setReward(next.coins - world.coins);
        setRequestId('');
      }
    } catch (failure) { setError(String(failure)); }
    finally { setBusy(false); }
  }

  return <main aria-label="커뮤니티 월드">
    <h1>커뮤니티 월드</h1>
    {world ? <section>
      <h2>채널 {world.channel}</h2>
      <p>보유 코인 <strong>{world.coins}</strong></p>
      <button disabled={busy || !!world.pendingExploration} onClick={explore}>탐사하기</button>
      <p role="status">{world.pendingExploration ? '탐사 중…' : reward !== null ? `탐사 완료 · ${reward}코인 획득` : ''}</p>
      <button disabled={busy} onClick={() => {setWorld(null); setToken(''); setReward(null); setRequestId(''); setError('');}}>월드 나가기</button>
    </section> : <form onSubmit={event => {event.preventDefault(); void login(event.currentTarget);}}>
      <label>계정 <input required name="username" autoComplete="username" /></label>
      <label>비밀번호 <input required name="password" type="password" autoComplete="current-password" /></label>
      <button disabled={busy}>월드 입장</button>
    </form>}
    {error && <p role="alert">{error}</p>}
  </main>;
}

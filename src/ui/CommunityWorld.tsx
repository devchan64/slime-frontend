import {useEffect, useState} from 'preact/hooks';

type World = {
  playerId: string;
  channel: string;
  position: {column: number; row: number};
  map: {columns: number; rows: number; blocked: {column: number; row: number}[]};
  coins: number;
  revision: number;
  encounter: {name: string; position: {column: number; row: number}; remaining: number};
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

  // 접수 직후와 폴링 중 어느 쪽에서 정산을 처음 확인해도 같은 기준으로 표시한다.
  function applyExplorationSnapshot(nextWorldState: World, coinsBeforeExploration: number): void {
    setWorld(nextWorldState);
    if (nextWorldState.pendingExploration) return;
    setReward(nextWorldState.coins - coinsBeforeExploration);
    setRequestId('');
  }

  useEffect(() => {
    if (!token || !world?.pendingExploration) return;
    // 월드를 나간 뒤 도착한 응답이 다음 세션을 덮어쓰지 않도록 한다.
    const coinsBeforeExploration = world.coins;
    let isPollingActive = true;
    let explorationPollTimer: ReturnType<typeof setTimeout>;
    async function pollExplorationStatus(): Promise<void> {
      try {
        const nextWorldState = await requestWorldApi<World>('/v1/community/world', token);
        if (!isPollingActive) return;
        applyExplorationSnapshot(nextWorldState, coinsBeforeExploration);
        setError('');
        if (!nextWorldState.pendingExploration) return;
      } catch (failure) {
        if (!isPollingActive) return;
        setError(String(failure));
      }
      explorationPollTimer = setTimeout(pollExplorationStatus, 1000);
    }
    explorationPollTimer = setTimeout(pollExplorationStatus, 500);
    return () => { isPollingActive = false; clearTimeout(explorationPollTimer); };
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

  async function move(column: number, row: number) {
    if (!world || busy) return;
    setBusy(true);
    setError('');
    try {
      setWorld(await requestWorldApi<World>('/v1/community/move', token, {column, row, revision: world.revision}));
      setReward(null);
    } catch (failure) {
      setError(String(failure));
      try { setWorld(await requestWorldApi<World>('/v1/community/world', token)); } catch { /* 다음 이동 시 재확인 */ }
    } finally { setBusy(false); }
  }

  async function attack() {
    if (!world || busy) return;
    setBusy(true);
    setError('');
    try {
      setWorld(await requestWorldApi<World>('/v1/community/attack', token, {revision: world.revision}));
    } catch (failure) {
      setError(String(failure));
      try { setWorld(await requestWorldApi<World>('/v1/community/world', token)); } catch { /* 재접속 시 상태 복원 */ }
    } finally { setBusy(false); }
  }

  // 응답이 유실돼도 같은 탐사를 다시 조회할 수 있도록 정산 확인까지 요청 ID를 보관한다.
  async function submitWorldExploration(): Promise<void> {
    if (!world || busy) return;
    setBusy(true);
    setError('');
    setReward(null);
    const explorationRequestId = requestId || crypto.randomUUID();
    setRequestId(explorationRequestId);
    try {
      await requestWorldApi('/v1/community/explorations', token, {requestId: explorationRequestId, revision: world.revision});
      const nextWorldState = await requestWorldApi<World>('/v1/community/world', token);
      applyExplorationSnapshot(nextWorldState, world.coins);
    } catch (failure) { setError(String(failure)); }
    finally { setBusy(false); }
  }

  return <main aria-label="커뮤니티 월드">
    <h1>커뮤니티 월드</h1>
    {world ? <section>
      <h2>채널 {world.channel}</h2>
      <p>현재 위치 ({world.position.column}, {world.position.row})</p>
      <div role="group" aria-label="필드 이동">
        {([['북', 0, -1], ['서', -1, 0], ['동', 1, 0], ['남', 0, 1]] as const).map(([label, dx, dy]) => {
          const column = world.position.column + dx;
          const row = world.position.row + dy;
          const blocked = world.map.blocked.some(cell => cell.column === column && cell.row === row);
          return <button key={label} disabled={busy || !!world.pendingExploration || blocked || column < 0 ||
            row < 0 || column >= world.map.columns || row >= world.map.rows} onClick={() => move(column, row)}>{label}쪽 이동</button>;
        })}
      </div>
      <p aria-live="polite">{world.encounter.name} · ({world.encounter.position.column}, {world.encounter.position.row})
        {' · '}{world.encounter.remaining ? `체력 ${world.encounter.remaining}` : '처치 완료'}</p>
      <button disabled={busy || !!world.pendingExploration || !world.encounter.remaining ||
        world.position.column !== world.encounter.position.column || world.position.row !== world.encounter.position.row}
        onClick={attack}>공격</button>
      <p>보유 코인 <strong>{world.coins}</strong></p>
      <button disabled={busy || !!world.pendingExploration} onClick={submitWorldExploration}>탐사하기</button>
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

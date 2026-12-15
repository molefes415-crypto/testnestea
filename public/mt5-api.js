// Browser adapter from the app's saved MT5 handle to the new PHP API.
// A handle is "v2~<MT5 session token>~<gateway account id>"; old gateway tokens are rejected.
(function (root) {
  const BASE = 'https://tradenestea.com/admin/api/mt5';
  function parseHandle(handle) {
    const parts = String(handle || '').split('~');
    if (parts.length !== 3 || parts[0] !== 'v2' || !/^[a-f0-9]{64}$/.test(parts[1]) || !/^[A-Za-z0-9_-]{1,64}$/.test(parts[2])) return null;
    return { session: parts[1], accountId: parts[2] };
  }
  // Maps the app's account-relative paths to the new endpoints.
  function route(path, method, body, accountId) {
    const p = String(path || '');
    const symbol = p.match(/^(quote|ticks)\/(.+)$/);
    if (method === 'GET' && ['account', 'positions', 'history', 'symbols'].includes(p)) return { url: `${BASE}/${p}.php`, method: 'GET' };
    if (method === 'GET' && symbol) return { url: `${BASE}/${symbol[1]}.php?symbol=${encodeURIComponent(decodeURIComponent(symbol[2]))}`, method: 'GET' };
    if (method === 'POST' && ['order', 'modify', 'close', 'close_all'].includes(p)) return { url: `${BASE}/trade.php`, method: 'POST', body: { ...(body || {}), action: p } };
    if (method === 'DELETE' && p === 'me') return { url: `${BASE}/disconnect.php`, method: 'POST', body: { accountId } };
    return null;
  }
  function reply(status, body) {
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  }
  // Returns a Response whose body matches the old gateway payload: the data on success, { detail } on failure.
  async function mt5Fetch(handle, path, init = {}, request = root.fetch.bind(root)) {
    const parsed = parseHandle(handle);
    if (!parsed) return reply(401, { detail: 'This saved MT5 account is from the old system. Add it again on the MetaTrader tab.' });
    const method = String(init.method || 'GET').toUpperCase();
    const body = typeof init.body === 'string' && init.body ? JSON.parse(init.body) : init.body;
    const target = route(path, method, body, parsed.accountId);
    if (!target) return reply(400, { detail: 'Unsupported MT5 request.' });
    const headers = { Accept: 'application/json', Authorization: `Bearer ${parsed.session}`, 'X-MT5-Account': parsed.accountId };
    if (target.body) headers['Content-Type'] = 'application/json';
    const response = await request(target.url, { method: target.method, headers, body: target.body ? JSON.stringify(target.body) : undefined, credentials: 'omit', cache: 'no-store', signal: init.signal });
    const data = await response.json().catch(() => null);
    if (response.ok) return reply(response.status, data && 'data' in data ? data.data : data);
    const inner = data?.data && typeof data.data === 'object' ? data.data : data;
    const reason = inner?.detail;
    let detail = data?.message || `MT5 request failed (${response.status}).`;
    if (typeof reason === 'string') detail = reason;
    else if (typeof reason?.comment === 'string') detail = reason.comment;
    else if (typeof reason?.message === 'string') {
      detail = reason.message;
      const terminal = reason?.mt5_error?.message;
      if (typeof terminal === 'string' && terminal && terminal !== 'Success' && !detail.includes(terminal)) detail += ` (${terminal})`;
    }
    return reply(response.status, { detail, code: data?.code ?? null });
  }
  const api = { BASE, parseHandle, route, fetch: mt5Fetch, makeHandle: (session, accountId) => `v2~${session}~${accountId}` };
  root.TNMT5 = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

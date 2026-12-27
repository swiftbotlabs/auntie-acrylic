// The Sprites API, as far as the scripts here need it.
const API = process.env.SPRITES_API || 'https://api.sprites.dev/v1', token = process.env.SPRITES_TOKEN;
if (!token) { console.error('SPRITES_TOKEN is not set'); process.exit(2); }
export const step = (t) => console.log(new Date().toISOString().slice(11, 19), t);
export async function api(method, p, body, { raw = false, ok = [200, 201, 202, 204] } = {}) {
  const res = await fetch(API + p, { method, headers: { authorization: 'Bearer ' + token, 'sprites-api-version': '2026-12-01', ...(raw ? { 'content-type': 'application/octet-stream' } : { 'content-type': 'application/json' }) }, body: body === undefined ? undefined : raw ? body : JSON.stringify(body), signal: AbortSignal.timeout(120000) }), text = await res.text();
  if (!ok.includes(res.status)) throw Object.assign(new Error(`${method} ${p} answered ${res.status}: ${text.slice(0, 300)}`), { status: res.status });
  const rows = text.trim().split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return { text: l }; } }), bad = rows.find((r) => r.type === 'error'); if (bad) throw new Error(`${method} ${p}: ${JSON.stringify(bad.error).slice(0, 300)}`);
  return rows.length > 1 ? rows : rows[0] || {};
}
export async function exec(name, script, timeout = 60000) { const r = await api('POST', `/sprites/${name}/exec`, { argv: Array.isArray(script) ? script : ['/bin/sh', '-c', script], timeout_ms: timeout, stream: false }), e = [].concat(r).findLast((x) => x.type === 'exec' || 'exit_status' in x) || {}; if (e.exit_status !== 0) throw new Error(`command failed on ${name}: ${(e.stderr || e.stdout || JSON.stringify(e)).slice(0, 400)}`); return (e.stdout || '').trim(); }

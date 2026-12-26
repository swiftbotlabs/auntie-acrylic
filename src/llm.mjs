// Talks to OpenAI-compatible model APIs. On the Sprite every address is a connector gateway, so there is no key here to steal.
import { spend } from './budget.mjs';
export class Closed extends Error {}
export async function ask(provider, system, data, { maxTokens = 1400, timeoutMs = 9000, fetcher = fetch, signal } = {}) {
  if (!spend(provider.name, provider.perDay, provider.perMinute)) throw new Closed('quota ' + provider.name);
  const headers = { 'content-type': 'application/json' };
  if (provider.keyEnv && process.env[provider.keyEnv]) headers.authorization = 'Bearer ' + process.env[provider.keyEnv]; // local development only
  const res = await fetcher(provider.url, { method: 'POST', headers, redirect: 'error', signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]) : AbortSignal.timeout(timeoutMs), body: JSON.stringify({ model: provider.model, temperature: provider.temperature ?? 0.8, max_tokens: maxTokens, response_format: { type: 'json_object' }, ...(provider.extra || {}), messages: [{ role: 'system', content: system }, { role: 'user', content: JSON.stringify(data) }] }) });
  if (!res.ok) { await res.body?.cancel(); throw new Error(`${provider.name} answered ${res.status}`); }
  const text = await res.text(); if (text.length > 60000) throw new Error('answer too long');
  let out; try { out = JSON.parse(JSON.parse(text).choices[0].message.content); } catch { throw new Error('answer was not JSON'); } // the parser's own message would quote the visitor
  if (!out || typeof out !== 'object') throw new Error('no object'); return out;
}
const resting = new Map(); // a model that said "enough for now" is left alone for a while
export const rested = () => resting.clear();
/** Asks the providers in turn, without waiting long: when one is slow, the next one starts as well, and the first good answer wins. Gives up after `within` ms. Skips `not`. */
export async function first(providers, system, data, opts = {}) {
  const now = Date.now(), able = providers.filter((p) => p.name !== opts.not), queue = [...able.filter((p) => !(resting.get(p.name) > now)), ...able.filter((p) => resting.get(p.name) > now)], stop = new AbortController(), late = AbortSignal.timeout(opts.within ?? 8000), signal = AbortSignal.any([stop.signal, late, ...(opts.signal ? [opts.signal] : [])]), wait = opts.hedgeMs ?? 2000; let last;
  const running = new Set(); const start = () => { const p = queue.shift(); const t = ask(p, system, data, { ...opts, signal }).then((out) => ({ out, by: p.name }), (e) => { last = e; if (/answered (429|5\d\d)/.test(e.message)) resting.set(p.name, Date.now() + 600000); if (!stop.signal.aborted) opts.log?.(`${p.name}: ${e.message}`); return null; }).finally(() => running.delete(t)); running.add(t); };
  try {
    while (queue.length || running.size) {
      if (signal.aborted) break; if (!running.size) start();
      let timer; const got = await Promise.race([...running, ...(queue.length ? [new Promise((r) => { timer = setTimeout(r, wait, 'slow'); })] : [])]); clearTimeout(timer);
      if (got && got !== 'slow') return got; if (got === 'slow') start();
    }
  } finally { stop.abort(); }
  throw last instanceof Closed || !last ? new Closed('every model quota is used up') : new Closed(last.message);
}

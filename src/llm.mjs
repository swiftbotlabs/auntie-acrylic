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
/** Tries each provider in turn, skipping the ones in `not`. Returns { out, by }. */
export async function first(providers, system, data, opts = {}) {
  let last; for (const p of providers) { if (opts.not === p.name) continue; if (opts.signal?.aborted) break; try { return { out: await ask(p, system, data, opts), by: p.name }; } catch (e) { last = e; opts.log?.(`${p.name}: ${e.message}`); } }
  throw last instanceof Closed || !last ? new Closed('every model quota is used up') : new Closed(last.message);
}

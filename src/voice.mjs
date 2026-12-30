// Auntie reads her note aloud, through the Deepgram connector. She reads exactly what stands in the note, so a voice cannot add a lie.
// Only notes that she wrote herself are read: each one carries a seal, so that nobody can make her say something else.
import crypto from 'node:crypto'; import { spend } from './budget.mjs';
const key = crypto.randomBytes(32); // new at every start and never written down
export const VOICE = { perDay: 150, perMinute: 12, perVisitorHour: 12, body: 4000, most: 1500, bytes: 3000000, within: 15000 };
export const script = (n) => [`Dear ${n.dear},`, ...n.lines.map((l) => l.text ?? l), 'Every word of this is true.'].join('\n');
export const seal = (text) => crypto.createHmac('sha256', key).update(text).digest('base64url');
/** What a visitor asks her to read. Null unless she wrote it. */
export function readable(raw) {
  let d; try { d = JSON.parse(raw); } catch { return null; } if (!d || typeof d.dear !== 'string' || typeof d.seal !== 'string' || !Array.isArray(d.lines) || !d.lines.every((l) => typeof l === 'string')) return null;
  const text = script(d), a = Buffer.from(seal(text)), b = Buffer.from(d.seal); return text.length <= VOICE.most && a.length === b.length && crypto.timingSafeEqual(a, b) ? text : null;
}
/** Returns an MP3. `voice` is { url, model } from the settings. Deepgram is told not to keep the text. */
export async function speak(text, voice, { fetcher = fetch, signal } = {}) {
  if (!spend('voice', voice.perDay || VOICE.perDay, VOICE.perMinute)) throw new Error('voice quota');
  const res = await fetcher(`${voice.url}?model=${encodeURIComponent(voice.model || 'aura-2-athena-en')}&encoding=mp3&mip_opt_out=true`, { method: 'POST', redirect: 'error', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }), signal: AbortSignal.any([AbortSignal.timeout(VOICE.within), ...(signal ? [signal] : [])]) });
  if (!res.ok || !/^audio\//.test(res.headers.get('content-type') || '')) { await res.body?.cancel(); throw new Error(`voice answered ${res.status}`); }
  const mp3 = Buffer.from(await res.arrayBuffer()); if (mp3.length < 500 || mp3.length > VOICE.bytes) throw new Error('voice answered without sound'); return mp3;
}

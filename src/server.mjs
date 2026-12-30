// The public page. Node only, no packages. Visitors get a note and a sweater; nothing they type is stored or logged.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url';
import { knit } from './agent.mjs'; import { Closed } from './llm.mjs'; import * as budget from './budget.mjs'; import { clean } from './honest.mjs'; import { load } from './morning.mjs'; import { practice, practiceOrder, PRACTICE } from './practice.mjs'; import { readable, script, seal, speak, VOICE } from './voice.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), env = process.env;
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8' };
const HEADERS = { 'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' blob: data:; media-src blob:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'", 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'permissions-policy': 'camera=(), microphone=(), geolocation=()', 'cross-origin-opener-policy': 'same-origin' };
export const LIMITS = { body: 2000, present: 140, giver: 40, truth: 90, truths: 4, perVisitorHour: 15, atOnce: 3, minute: 20, wholeNote: 25000 };

/** Every file we are willing to serve is read once at the start. Nothing else on the disk can be asked for. */
function shelf(site) {
  const out = new Map(), walk = (dir, url) => { for (const f of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, f.name); if (f.isDirectory()) walk(p, `${url}${f.name}/`); else if (TYPES[path.extname(f.name)]) { const body = f.name === 'index.html' ? Buffer.from(fs.readFileSync(p, 'utf8').replaceAll('%SITE%', site)) : fs.readFileSync(p), type = TYPES[path.extname(f.name)]; out.set(url + f.name, { body, type, gz: /text|json|svg/.test(type) ? zlib.gzipSync(body, { level: 9 }) : null }); } } };
  walk(path.join(root, 'public'), '/'); out.set('/', out.get('/index.html')); out.set('/yarn.json', { body: fs.readFileSync(path.join(root, 'src/yarn.json')), type: TYPES['.json'] }); return out;
}
/** Checks and trims what a visitor sent. Returns null when it is not usable. */
export function order(raw) {
  let d; try { d = JSON.parse(raw); } catch { return null; } if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
  const present = clean(typeof d.present === 'string' ? d.present : '', LIMITS.present).replace(/[.!?\s]+$/, ''), giver = clean(typeof d.giver === 'string' ? d.giver : '', LIMITS.giver).replace(/[.!?,\s]+$/, '');
  if (present.length < 3 || !/\p{L}/u.test(present)) return null;
  const truths = (Array.isArray(d.truths) ? d.truths : []).slice(0, LIMITS.truths).filter((t) => typeof t === 'string').map((t) => clean(t, LIMITS.truth)).filter((t) => t.length > 2);
  return { present, giver, truths };
}
const read = (req, most = LIMITS.body) => new Promise((ok, no) => { let n = 0; const parts = []; req.on('data', (c) => { n += c.length; if (n > most) { no(new Error('big')); req.destroy(); } else parts.push(c); }); req.on('end', () => ok(Buffer.concat(parts).toString('utf8'))); req.on('error', no); });

export function server({ config, examples = [], fetcher, log = () => {}, data = '' }) {
  let copy = null, copied = 0; // the copy of her last round, read from the disk at most every 20 seconds
  const morning = () => { if (!config.showSample) return { state: 'off' }; if (!copy || Date.now() - copied > 20000) { copied = Date.now(); copy = load(data) || { state: 'unreadable' }; } return copy; };
  const voice = config.voice?.url ? config.voice : null, sealed = (type, d) => (voice && (type === 'note' || type === 'filed') ? { ...d, seal: seal(script(d)) } : d); let talking = 0;
  const samples = examples.map((x) => ({ ...x, events: x.events.map((e) => sealed(e.type, e)) }));
  const files = shelf(/^https:\/\/[\w.-]+$/.test(config.site || '') ? config.site : ''); let busy = 0;
  const send = (res, code, type, body, extra = {}) => { res.writeHead(code, { ...HEADERS, 'content-type': type, 'content-length': Buffer.byteLength(body), 'cache-control': 'no-store', ...extra }); res.end(body); };
  const say = (res, code, text) => send(res, code, TYPES['.json'], JSON.stringify({ error: text }));
  const s = http.createServer({ maxHeaderSize: 8192, requestTimeout: 10000, headersTimeout: 8000, connectionsCheckingInterval: 5000 }, async (req, res) => {
    try {
      const url = (req.url || '/').split('?')[0];
      if (req.method === 'GET' || req.method === 'HEAD') {
        if (url === '/api/shelf') return send(res, 200, TYPES['.json'], JSON.stringify({ totals: budget.totals(), version: config.version, voice: !!voice, examples: samples, code: /^https:\/\/(?:github|gitlab)\.com\/[\w.\/-]+$/.test(config.code || '') ? config.code : undefined }));
        if (url === '/api/morning') return send(res, 200, TYPES['.json'], JSON.stringify(morning()));
        const f = files.get(url); if (!f) return send(res, 404, TYPES['.txt'], 'Nothing on that hanger, pet.');
        const gz = f.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || ''), body = gz ? f.gz : f.body;
        res.writeHead(200, { ...HEADERS, 'content-type': f.type, 'content-length': body.length, vary: 'accept-encoding', 'cache-control': /woff2/.test(f.type) ? 'public, max-age=604800' : 'public, max-age=60', ...(gz ? { 'content-encoding': 'gzip' } : {}) }); return res.end(req.method === 'HEAD' ? undefined : body);
      }
      const rehearsal = url === '/api/practice', aloud = url === '/api/say' && voice; if (req.method !== 'POST' || (url !== '/api/knit' && !rehearsal && !aloud)) return say(res, 405, 'Auntie does not do that.');
      if (!/^application\/json\b/i.test(req.headers['content-type'] || '')) return say(res, 415, 'JSON, please.');
      const site = req.headers['sec-fetch-site']; if (site && site !== 'same-origin') return say(res, 403, 'Ask her on her own page.');
      const who = config.addressHeader ? req.headers[config.addressHeader] || 'unknown' : req.socket.remoteAddress;
      if (aloud) {
        const text = readable(await read(req, VOICE.body)); if (!text) return say(res, 403, 'She only reads what she wrote herself, and only until she takes a nap. Let her knit it again.');
        if (!budget.welcome(who, VOICE.perVisitorHour, 'voice')) return say(res, 429, 'She is hoarse. Come back in an hour, pet.'); if (talking >= 3) return say(res, 503, 'She is reading to somebody else. Try again in a moment.');
        budget.served(who, 'voice'); talking++; try { return send(res, 200, 'audio/mpeg', await speak(text, voice, { fetcher })); } catch (e) { log('no voice: ' + e.message); return say(res, 503, 'She has lost her voice just now. The note is still true.'); } finally { talking--; }
      }
      const raw = await read(req, rehearsal ? PRACTICE.body : LIMITS.body), o = rehearsal ? practiceOrder(raw) : order(raw), notes = rehearsal ? o?.fresh : 1; if (!o) return say(res, 400, rehearsal ? 'One present per line: who it is from, a colon, and the present.' : 'Tell her what the present was, in a few words.');
      if (notes && !budget.welcome(who, LIMITS.perVisitorHour - notes + 1)) return say(res, 429, 'Her wrists hurt. Come back in an hour, pet.');
      if (notes && budget.used('page') + notes > (config.perDay || 150)) return say(res, 503, 'closed');
      if (busy >= LIMITS.atOnce || !Array.from({ length: notes }).every(() => budget.spend('page', config.perDay || 150, LIMITS.minute))) return say(res, 503, 'busy');
      for (let i = 0; i < notes; i++) budget.served(who); busy++; const gone = new AbortController(); res.on('close', () => gone.abort()); res.writeHead(200, { ...HEADERS, 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' }); res.flushHeaders();
      const emit = (type, data) => { if (!res.destroyed) res.write(JSON.stringify({ type, ...sealed(type, data) }) + '\n'); };
      try { if (rehearsal) { const r = await practice(o, { config, emit, log, fetcher, signal: AbortSignal.any([gone.signal, AbortSignal.timeout(PRACTICE.whole)]) }); if (r.done) budget.total('notes', r.done); return; }
        const r = await knit(o, { ...config, emit, log, fetcher, signal: AbortSignal.any([gone.signal, AbortSignal.timeout(LIMITS.wholeNote)]) }); if (r.note) { budget.total('notes'); budget.total('lies', r.polite.length + r.caught.length); } }
      catch (e) { log(e instanceof Closed ? 'closed: ' + e.message : 'failed: ' + e.name); emit('closed', {}); }
      finally { busy--; res.end(); }
    } catch (e) { log('request: ' + e.message); if (!res.headersSent) say(res, e.message === 'big' ? 413 : 500, 'Dropped a stitch. Try again.'); else res.end(); }
  });
  s.maxConnections = 200; s.keepAliveTimeout = 5000; s.maxRequestsPerSocket = 30; s.setTimeout(30000); /* a client that stops reading is hung up on */ return s;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = env.AUNTIE_CONFIG || path.join(root, 'config.json'), config = JSON.parse(fs.readFileSync(file, 'utf8'));
  const data = env.AUNTIE_DATA || path.join(root, 'data'); budget.open(data);
  let examples = []; try { examples = JSON.parse(fs.readFileSync(path.join(root, 'src/examples.json'), 'utf8')); } catch { /* none saved yet */ }
  server({ config, examples, data, log: (m) => console.log(new Date().toISOString(), m) }).listen(Number(env.PORT || 8080), env.HOST || '0.0.0.0', () => console.log('Auntie is in.'));
}

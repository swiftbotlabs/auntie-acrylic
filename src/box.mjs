// Box, through the Sprites connector. The Sprite never holds a Box token: the gateway adds it on the way out.
// Reading and writing files is all this module can do. It has no delete and no sharing.
export class Box {
  constructor(base, fetcher = fetch, wait = (ms) => new Promise((ok) => setTimeout(ok, ms))) { this.base = base.replace(/\/+$/, ''); this.fetcher = fetcher; this.wait = wait; this.count = { foldersRead: 0, filesDownloaded: 0, filesUploaded: 0 }; }
  async call(path, init = {}, ok = [200, 201]) {
    // Reading may be asked again after any short fault. A write only when Box said that it did not take it, so that nothing is filed twice.
    const reads = !init.method; let res; for (let i = 0; ; i++) {
      try { res = await this.fetcher(`${this.base}/${path}`, { ...init, signal: AbortSignal.timeout(20000) }); } catch (e) { if (!reads || i > 1) throw Object.assign(e, { step: path.split('?')[0].replace(/\/\d+/g, '/n') }); await this.wait(1000 * 4 ** i); continue; }
      if (i < 2 && (res.status === 429 || res.status === 503 || (reads && res.status >= 500))) { await res.body?.cancel(); await this.wait(1000 * 4 ** i); continue; } break; }
    if (!ok.includes(res.status)) { const t = (await res.text().catch(() => '')).slice(0, 200); throw Object.assign(new Error(`Box answered ${res.status} for ${path.split('?')[0]}`), { status: res.status, detail: t, step: path.split('?')[0].replace(/\/\d+/g, '/n') }); }
    return res;
  }
  async list(folder) {
    const out = []; for (let offset = 0; offset < 2000; offset += 200) { const d = await (await this.call(`2.0/folders/${folder}/items?fields=id,name,type,size&limit=200&offset=${offset}`)).json(); out.push(...d.entries); if (!offset) this.count.foldersRead++; if (out.length >= d.total_count || !d.entries.length) break; }
    return out;
  }
  /** Finds a folder by name or makes it. */
  async folder(parent, name) {
    const hit = (await this.list(parent)).find((e) => e.type === 'folder' && e.name.toLowerCase() === name.toLowerCase()); if (hit) return hit.id;
    return (await (await this.call('2.0/folders', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, parent: { id: String(parent) } }) })).json()).id;
  }
  async read(id, max = 100000) { const res = await this.call(`2.0/files/${id}/content`), b = Buffer.from(await res.arrayBuffer()); this.count.filesDownloaded++; if (b.length > max) throw new Error('file too big'); return b.toString('utf8').replace(/^\uFEFF/, ''); }
  /** Writes a file, or a new version of it when the name is taken. */
  async write(folder, name, data, type, known) {
    const id = known === undefined ? (await this.list(folder)).find((e) => e.type === 'file' && e.name.toLowerCase() === name.toLowerCase())?.id : known, form = new FormData();
    form.append('attributes', JSON.stringify(id ? { name } : { name, parent: { id: String(folder) } })); form.append('file', new Blob([data], { type }), name); // Box wants the attributes first
    const d = await (await this.call(id ? `upload/files/${id}/content` : 'upload/files/content', { method: 'POST', body: form })).json(); this.count.filesUploaded++; return d.entries[0].id;
  }
}
/** A name Box accepts as a file or folder name. */
export const fileName = (s, max = 60) => String(s).replace(/[\\/:*?"<>|\p{Cc}\p{Cf}]+/gu, ' ').replace(/\s+/g, ' ').replace(/^[. ]+|[. ]+$/g, '').slice(0, max).trim() || 'Somebody';

// Fake models and a fake Box, close enough to the real answers to test everything without a network.
export const provider = (name) => ({ name, url: `http://gateway/${name}`, model: name, perDay: 1000, perMinute: 1000 });
export const config = { writers: [provider('writer')], checkers: [provider('judge')] };
export function models({ writer, judge, seen = [] }) {
  return async (url, init) => { const body = JSON.parse(init.body), name = url.split('/').pop(), data = JSON.parse(body.messages[1].content); seen.push({ name, body, headers: init.headers }); const a = name === 'writer' ? writer(data) : judge(data); if (a instanceof Response) return a; return Response.json({ choices: [{ message: { content: typeof a === 'string' ? a : JSON.stringify(a) } }] }); };
}
export const writes = (honest, extra = {}) => () => ({ polite: ['I love it!', 'I use it every day.'], honest, emoji: '🐟', label: 'singing fish', ...extra });
export const trusting = (d) => ({ checks: d.pairs.map((p) => ({ n: p.n, extra: '', ok: true })) });
export function fakeBox() {
  let next = 1; const items = new Map([['0', { type: 'folder', name: '', parent: null }]]), calls = [];
  const kids = (id) => [...items].filter(([, i]) => i.parent === id).map(([k, i]) => ({ id: k, name: i.name, type: i.type, size: i.data?.length || 0 }));
  const fetcher = async (url, init = {}) => {
    const u = new URL(url), p = u.pathname.replace('/box/', ''), method = init.method || 'GET'; calls.push(`${method} ${p}`); let m;
    if ((m = p.match(/^2\.0\/folders\/(\d+)\/items$/)) && method === 'GET') { const e = kids(m[1]); return items.has(m[1]) ? Response.json({ total_count: e.length, entries: e }) : new Response('{}', { status: 404 }); }
    if (p === '2.0/folders' && method === 'POST') { const b = JSON.parse(init.body); if (kids(b.parent.id).some((k) => k.name === b.name)) return new Response('{}', { status: 409 }); const id = String(next++); items.set(id, { type: 'folder', name: b.name, parent: b.parent.id }); return Response.json({ id }, { status: 201 }); }
    if ((m = p.match(/^2\.0\/files\/(\d+)\/content$/)) && method === 'GET') return new Response(items.get(m[1]).data);
    if ((m = p.match(/^upload\/files\/(?:(\d+)\/)?content$/)) && method === 'POST') { const parts = [...init.body.entries()]; if (parts[0][0] !== 'attributes') return new Response('{}', { status: 400 }); const a = JSON.parse(parts[0][1]), data = Buffer.from(await parts[1][1].arrayBuffer()); if (!m[1] && kids(a.parent.id).some((k) => k.name === a.name)) return new Response('{}', { status: 409 }); const id = m[1] || String(next++); items.set(id, { type: 'file', name: a.name, parent: m[1] ? items.get(id).parent : a.parent.id, data }); return Response.json({ entries: [{ id }] }, { status: 201 }); }
    return new Response('{}', { status: 403 });
  };
  const put = (parent, name, data) => { const id = String(next++); items.set(id, { type: data === undefined ? 'folder' : 'file', name, parent, data: data === undefined ? undefined : Buffer.from(data) }); return id; };
  const get = (...path) => { let id = '0'; for (const n of path) { id = kids(id).find((k) => k.name === n)?.id; if (!id) return null; } return items.get(id); };
  return { fetcher, put, get, calls, kids, items };
}

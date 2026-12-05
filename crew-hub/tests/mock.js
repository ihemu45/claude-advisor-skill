// In-memory stand-in for the hub's shared data, for tests only.
(() => {
  const cfg = window.__cfg || {};
  const store = new Map(Object.entries(cfg.seed || {}));
  const subs = new Set();
  window.__store = store; window.__sampleCalls = []; window.__xss = 0;
  const colOf = p => p.split('/').slice(0, -1).join('/');
  const idOf = p => p.split('/').pop();
  const snapDoc = (p) => ({ id: idOf(p), exists: store.has(p), data: () => store.get(p), metadata: { fromCache: false, hasPendingWrites: false } });
  function run(q) {
    let docs = [...store.keys()].filter(p => colOf(p) === q.path).sort().map(snapDoc);
    if (q.order) { const [f, dir] = q.order; docs.sort((a, b) => { const x = a.data()[f], y = b.data()[f]; const ux = typeof x !== 'number', uy = typeof y !== 'number'; if (ux || uy) return ux - uy; return dir === 'desc' ? y - x : x - y; }); }
    if (q.lim) docs = docs.slice(0, q.lim);
    return { docs, size: docs.length, empty: !docs.length, docChanges: () => [], metadata: { fromCache: false, hasPendingWrites: false } };
  }
  const notify = () => setTimeout(() => subs.forEach(s => s.next(run(s.q))), 0);
  const fail = code => Promise.reject({ code, message: code });
  let n = 0;
  function docRef(path) {
    if (path.split('/').length % 2) throw new TypeError('doc path parity: ' + path);
    return {
      id: idOf(path), path,
      get: async () => snapDoc(path),
      set: d => { if (cfg.denyWrites) return fail('invalid_argument'); store.set(path, JSON.parse(JSON.stringify(d))); notify(); return Promise.resolve(); },
      update: d => { if (cfg.denyWrites || !store.has(path)) return fail('invalid_argument'); store.set(path, Object.assign({}, store.get(path), JSON.parse(JSON.stringify(d)))); notify(); return Promise.resolve(); },
      delete: () => { if (cfg.denyWrites) return fail('invalid_argument'); store.delete(path); notify(); return Promise.resolve(); },
      collection: sub => colRef(path + '/' + sub),
    };
  }
  function query(q) {
    return {
      path: q.path,
      where: () => query(q), orderBy: (f, dir) => query({ ...q, order: [f, dir || 'asc'] }), limit: k => query({ ...q, lim: k }),
      get: async () => run(q),
      onSnapshot: (next, error) => { const s = { q, next }; subs.add(s); setTimeout(() => subs.has(s) && next(run(q)), 0); window.__subCount = subs.size; return () => { subs.delete(s); window.__subCount = subs.size; }; },
    };
  }
  function colRef(path) {
    if (!(path.split('/').length % 2)) throw new TypeError('collection path parity: ' + path);
    const c = query({ path });
    c.doc = id => docRef(path + '/' + (id || 'auto' + (++n)));
    c.add = async d => { const r = c.doc(); await r.set(d); return r; };
    return c;
  }
  const db = { doc: docRef, collection: colRef };
  const sample = (input, opts) => new Promise((res, rej) => {
    window.__sampleCalls.push(input);
    if (cfg.sampleError) return setTimeout(() => rej({ code: cfg.sampleError, message: 'x' }), 5);
    const text = ('sampleText' in cfg) ? cfg.sampleText : 'Hi, I am the project agent.\n1. What is the deadline?\n- TASK: Write the README\nTASK: <img src=x onerror="window.__xss=1"> ship it';
    const sig = opts && opts.signal;
    const t = setTimeout(() => { opts && opts.onText && opts.onText({ text, delta: text }); res({ text, truncated: !!cfg.truncated, modelTierApplied: 'default' }); }, cfg.sampleDelay || 20);
    if (sig) sig.addEventListener('abort', () => { clearTimeout(t); rej({ code: 'cancelled', message: 'c' }); });
  });
  const caps = { db: cfg.noDb ? null : db, sample: cfg.noSample ? null : sample, user: { can: async () => cfg.can === undefined ? true : cfg.can, id: async () => 'u1' } };
  if (!cfg.noClaude) window.claude = { use: async name => (name in caps ? caps[name] : null) };
})();

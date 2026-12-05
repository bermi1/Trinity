// In-memory stand-in for the parts of supabase-js the app uses, so the
// database flow can be tested without a network.
export function createFakeSupabase({ users = {}, profiles = {} } = {}) {
  const tables = { app_records: new Map(), profiles: new Map(Object.entries(profiles)) };
  const listeners = [];
  const net = { down: false };   // tests: net.down = true makes every save fail like a lost connection
  const limits = { maxRows: 1000 };   // tests can change limits.maxRows (the server's max rows per request)
  const lost = { error: { message: 'TypeError: Failed to fetch', code: '' } };
  let session = null;
  const key = r => r.collection + '|' + r.id;
  const emit = (eventType, row, old) => listeners.forEach(fn => fn({ eventType, new: row || {}, old }));

  function query(table) {
    const filters = [], orders = [];
    let span = null;
    const page = rows => {
      if (orders.length) rows.sort((x, y) => { for (const c of orders) { const u = String(x[c] ?? ''), v = String(y[c] ?? ''); if (u !== v) return u < v ? -1 : 1; } return 0; });
      const [from, to] = span || [0, Infinity];
      return rows.slice(from, Math.min(to + 1, from + limits.maxRows));
    };
    const q = {
      select() { return q; },
      limit() { return q; },
      // Like the server, one request returns at most 1000 rows (Supabase's max rows); range() pages through.
      order(col) { orders.push(col); return q; },
      range(from, to) { span = [from, to]; return q; },
      eq(col, val) { filters.push(r => r[col] === val); return q; },
      async maybeSingle() {
        const rows = [...tables[table].entries()].map(([id, r]) => ({ user_id: id, ...r })).filter(r => filters.every(f => f(r)));
        return { data: rows[0] || null, error: null };
      },
      then(res, rej) { return Promise.resolve({ data: page([...tables[table].values()].filter(r => filters.every(f => f(r)))).map(r => structuredClone(r)), error: null }).then(res, rej); },
      // Like the database (safe_saves migration): an order-only save keeps the stored data, a new record never
      // replaces someone else's record with the same id; op and base are not stored.
      upsert(rows, opts = {}) {
        if (net.down) return { select: async () => lost, then: (a, b) => Promise.resolve(lost).then(a, b) };
        const saved = [];
        for (const r of rows) {
          const k = key(r), had = tables[table].get(k);
          if (opts.ignoreDuplicates && had) continue;
          const { op, base, ...row0 } = structuredClone(r);
          if (!had && op === 'pos') continue;
          if (had && op === 'pos') row0.data = had.data;
          if (had && op === 'new' && JSON.stringify(had.data) !== JSON.stringify(row0.data)) continue;
          tables[table].set(k, row0);
          saved.push({ collection: row0.collection, id: row0.id });
          emit('UPDATE', structuredClone(row0));
        }
        const res = { error: null };
        return { select: async () => ({ data: saved, error: null }), then: (a, b) => Promise.resolve(res).then(a, b) };
      },
      in(col, vals) { filters.push(r => vals.includes(r[col])); return q; },
      delete() {
        return {
          async match(m) {
            const k = key(m);
            const old = tables[table].get(k);
            tables[table].delete(k);
            if (old) emit('DELETE', null, { collection: m.collection, id: m.id });
            return { error: null };
          }
        };
      }
    };
    return q;
  }

  // Account administration, as the database functions behave (admin check included).
  const me = () => session && session.user.id;
  const isAdmin = () => !!(tables.profiles.get(me()) || {}).is_admin;
  const deny = { data: null, error: { message: 'Only an administrator can manage accounts' } };
  const rpcs = {
    admin_list_users: () => ({ data: [...tables.profiles.entries()].map(([id, p]) => ({ user_id: id, email: Object.keys(users).find(e => users[e].id === id), full_name: p.full_name, title: p.title || '', role: p.role, person_key: p.person_key, is_admin: !!p.is_admin, is_demo: !!p.is_demo, last_sign_in_at: null })), error: null }),
    admin_create_user: a => {
      if (users[a.p_email]) return { data: null, error: { message: 'An account with ' + a.p_email + ' already exists' } };
      const id = 'u' + (Object.keys(users).length + 1);
      users[a.p_email] = { id, password: a.p_password, meta: {} };
      tables.profiles.set(id, { role: a.p_role, full_name: a.p_full_name, title: a.p_title, person_key: a.p_person_key.toUpperCase(), is_admin: a.p_is_admin, is_demo: false });
      return { data: id, error: null };
    },
    admin_update_user: a => { Object.assign(tables.profiles.get(a.p_user), { role: a.p_role, is_admin: a.p_is_admin }); return { data: null, error: null }; },
    admin_set_password: a => { const e = Object.keys(users).find(k => users[k].id === a.p_user); users[e].password = a.p_password; return { data: null, error: null }; },
    admin_delete_user: a => { const e = Object.keys(users).find(k => users[k].id === a.p_user); delete users[e]; tables.profiles.delete(a.p_user); return { data: null, error: null }; },
    admin_remove_demo: () => {
      let n = 0;
      for (const [id, p] of [...tables.profiles]) if (p.is_demo && id !== me()) { tables.profiles.delete(id); delete users[Object.keys(users).find(k => users[k].id === id)]; n++; }
      const rows = tables.app_records.size;
      tables.app_records.clear();
      tables.app_records.set('_meta|workspace', { collection: '_meta', id: 'workspace', position: 0, data: { mode: 'live' } });
      return { data: { users_removed: n, records_removed: rows }, error: null };
    }
  };

  return {
    net, limits,
    tables,
    users,
    async rpc(name, args) { return isAdmin() ? rpcs[name](args || {}) : deny; },
    from: query,
    auth: {
      async getSession() { return { data: { session } }; },
      onAuthStateChange() { return { data: { subscription: { unsubscribe() {} } } }; },
      async signInWithPassword({ email, password }) {
        const u = users[email];
        if (!u || u.password !== password) return { data: {}, error: { message: 'Invalid login credentials' } };
        session = { user: { id: u.id, email, user_metadata: u.meta || { pw_set: true } } };
        return { data: { user: session.user, session }, error: null };
      },
      async updateUser({ password, data }) {
        const u = Object.values(users).find(x => x.id === session.user.id);
        if (password === u.password) return { error: { message: 'New password should be different from the old password.' } };
        u.password = password; u.meta = Object.assign({}, u.meta, data); session.user.user_metadata = u.meta;
        return { data: { user: session.user }, error: null };
      },
      async signOut() { session = null; return { error: null }; },
      async resetPasswordForEmail() { return { error: null }; }
    },
    channel() {
      const ch = { on(_t, _f, fn) { ch.fn = fn; return ch; }, subscribe() { listeners.push(ch.fn); return ch; } };
      return ch;
    },
    removeChannel(ch) { const i = listeners.indexOf(ch.fn); if (i >= 0) listeners.splice(i, 1); },
    // Simulates another person's edit arriving through realtime.
    remoteUpsert(row) { tables.app_records.set(key(row), row); emit('UPDATE', structuredClone(row)); }
  };
}

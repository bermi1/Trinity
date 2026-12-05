// Keeps the app's data collections in step with the `app_records` table.
// Each item of a collection is one row (collection, id, position, data), so
// people editing different items never overwrite each other. Collections whose
// items have no stable id, and single values, are stored as one row with id '*'.

export const TABLE = 'app_records';
const WHOLE = '*';

// Field that identifies an item, where it isn't `id`.
const ID_FIELD = { stock: 'sku', staff: 'k', vehicles: 'reg', actions: 'task', faces: 'k' };

// Collections that used to be stored as one whole row and are now stored per item. Once stored per item,
// any leftover whole row is deleted, and per-item rows win over a stale whole row when both exist.
const MIGRATED = new Set(['faces']);

// Drafts and form text stay in the browser; everything else is shared.
export const LOCAL_ONLY = new Set(['reportText', 'fieldReq', 'newUpdate', 'newVisitor', 'roomTitle']);

// Ids numbered in a series (REQ-0063): two phones can pick the same next number.
const NUMBERED = /^[A-Z]{1,5}-\d{3,6}$/;

// A save that gets no answer within this time is given up and sent again. Without it, one request that
// never comes back (the phone slept or switched network mid-save) held every later change on the phone
// until the app was closed and opened again, and the phone stopped refreshing others' changes meanwhile.
// The server returns at most 1000 rows per request (Supabase's max rows), whatever limit is asked for. Reading
// everything in one request silently left records out once there were more than 1000 (requests paid that a phone
// never saw, so its float balance was too high). Every record is read, page by page, in a fixed order.
export const PAGE = 1000;
export async function readAll(db, table) {
  const out = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db.from(table).select('collection,id,position,data').order('collection').order('id').range(from, from + PAGE - 1);
    if (error) return { data: null, error };
    out.push(...(data || []));
    if (!data || data.length < PAGE) return { data: out, error: null };
  }
}

export const SEND_TIMEOUT = 30000;

// The database refused the change (a rule or a bad value): sending it again won't help.
// Anything else (no connection, timeout, server busy, sign-in to refresh) is tried again.
function refused(err) {
  const code = String((err && err.code) || '');
  if (/^PGRST3/.test(code) || /^(08|53|57)/.test(code)) return false;
  return /^PGRST/.test(code) || /^[0-9A-Z]{5}$/.test(code);
}

function idOf(collection, item) {
  const f = ID_FIELD[collection] || 'id';
  return item && typeof item === 'object' && item[f] != null ? String(item[f]) : null;
}

// True when every item has its own unique id, so rows can be stored per item.
function perItem(collection, value) {
  if (!Array.isArray(value)) return false;
  const ids = value.map(it => idOf(collection, it));
  return ids.every(Boolean) && new Set(ids).size === ids.length;
}

// Rows to upsert and ids to delete for one collection that changed from prev to next.
export function diffCollection(collection, prev, next) {
  const migrated = MIGRATED.has(collection) && perItem(collection, next);
  if (!migrated && (!perItem(collection, next) || !perItem(collection, prev || []))) {
    return { upserts: [{ collection, id: WHOLE, position: 0, data: next, op: 'edit', base: prev === undefined ? null : prev }], deletes: [] };
  }
  // A migrated collection whose previous value was still the old whole value: every item is written.
  const base = perItem(collection, prev || []) ? (prev || []) : [];
  const before = new Map(base.map((it, i) => [idOf(collection, it), { it, i }]));
  const upserts = [];
  next.forEach((it, i) => {
    const id = idOf(collection, it), old = before.get(id);
    // op tells the database what kind of save it is (see supabase/migrations/20261203000000_safe_saves.sql):
    // 'new' a record this device added, 'edit' a change (base = what this device saw before), 'pos' only the order moved.
    if (!old) upserts.push({ collection, id, position: i, data: it, op: 'new', base: null });
    else if (old.it !== it) upserts.push({ collection, id, position: i, data: it, op: 'edit', base: old.it });
    // Only the order moved: the database keeps the stored data, so the record itself isn't sent again (small saves on weak internet).
    else if (old.i !== i) upserts.push({ collection, id, position: i, data: {}, op: 'pos', base: null });
    before.delete(id);
  });
  // Deletes run after the upserts, so a leftover whole row goes only once every item has its own row.
  return { upserts, deletes: [...before.keys(), ...(migrated ? [WHOLE] : [])] };
}

// Turns rows from the table back into state values.
export function rowsToState(rows) {
  const groups = {};
  for (const r of rows) (groups[r.collection] ||= []).push(r);
  const out = {};
  for (const [c, list] of Object.entries(groups)) {
    const whole = list.find(r => r.id === WHOLE), items = list.filter(r => r.id !== WHOLE);
    // A migrated collection with per-item rows ignores a stale whole row left from before.
    const useWhole = whole && !(MIGRATED.has(c) && items.length);
    out[c] = useWhole ? whole.data : items.sort((a, b) => a.position - b.position).map(r => r.data);
  }
  return out;
}

// Applies one realtime change to the current value of its collection.
// Returns undefined when nothing changes (for example, our own write echoing back).
export function applyChange(current, { eventType, new: row, old }) {
  if (eventType === 'DELETE') {
    if (!Array.isArray(current) || !old) return undefined;
    const next = current.filter(it => idOf(old.collection, it) !== old.id);
    return next.length === current.length ? undefined : next;
  }
  if (row.id === WHOLE) return JSON.stringify(current) === JSON.stringify(row.data) ? undefined : row.data;
  const list = Array.isArray(current) ? current : [];
  const at = list.findIndex(it => idOf(row.collection, it) === row.id);
  if (at >= 0 && at === row.position && JSON.stringify(list[at]) === JSON.stringify(row.data)) return undefined;
  const next = list.filter((_, i) => i !== at);
  next.splice(Math.min(row.position, next.length), 0, row.data);
  return next;
}

export default class RecordSync {
  constructor(client, keys) {
    this.db = client;
    this.keys = keys.filter(k => !LOCAL_ONLY.has(k));
    this.channel = null;
    this.queue = Promise.resolve();
    this.outbox = [];
    // Migrated collections that were last loaded from their old whole row: their first save writes every item.
    this.legacy = new Set();
  }

  // Loads every collection. Seeds the table with `seed` when it is empty.
  async load(seed) {
    // Through the light view (earlier days' check-in photos left out); the table itself if the view is missing.
    let data = null, error = null;
    try { ({ data, error } = await readAll(this.db, TABLE + '_light')); } catch (e) { error = e; }
    if (error || !data || !data.length) ({ data, error } = await readAll(this.db, TABLE));
    if (error) throw error;
    if (data.length) {
      this.legacy = new Set([...MIGRATED].filter(c => data.some(r => r.collection === c && r.id === WHOLE) && !data.some(r => r.collection === c && r.id !== WHOLE)));
      return rowsToState(data);
    }
    const rows = this.keys.flatMap(k => diffCollection(k, [], seed[k]).upserts);
    const { error: e2 } = await this.db.from(TABLE).upsert(rows, { onConflict: 'collection,id', ignoreDuplicates: true });
    if (e2) throw e2;
    return this.load({});
  }

  // Changes waiting to reach the database are kept on the phone (the outbox) until they are saved, so a weak or
  // lost connection never loses them: they are sent again, in order, as soon as the connection works.
  // Re-sending is safe: each save carries what it changed (op, base), and the database merges it.
  useOutbox(key) {
    this.outboxKey = key;
    try { const saved = JSON.parse(localStorage.getItem(key) || '[]'); if (Array.isArray(saved)) this.outbox = saved.concat(this.outbox || []); } catch (e) { /* none */ }
    this.saveOutbox();
  }
  saveOutbox() {
    if (!this.outboxKey) return;
    try { if (this.outbox.length) localStorage.setItem(this.outboxKey, JSON.stringify(this.outbox)); else localStorage.removeItem(this.outboxKey); } catch (e) { /* storage full or blocked: kept in memory */ }
    if (this.onWaiting) this.onWaiting(this.outbox.length);
  }
  // Number of changes not saved yet.
  waiting() { return (this.outbox || []).length; }
  // Sign-out: changes this person still has waiting stay on this device under their name (sent the next time
  // they sign in here) and are never sent with the next person's sign-in.
  release() {
    clearTimeout(this.retryTimer);
    this.saveOutbox();
    this.outbox = [];
    this.outboxKey = null;
    this.tries = 0;
  }

  // Saves the collections that changed. Writes run one after another, in order.
  // A new record whose number (REQ-0063, INV-0028…) is already taken by someone else's record is not saved:
  // onTaken(collection, item) gets it back so the app can give it the next free number.
  push(prevState, nextState, changedKeys, onError, onTaken) {
    if (onError) this.onError = onError;
    if (onTaken) this.onTaken = onTaken;
    const rows = [], deletes = [];
    for (const k of changedKeys) {
      if (!this.keys.includes(k)) continue;
      const d = diffCollection(k, this.legacy.has(k) ? [] : prevState[k], nextState[k]);
      if (this.legacy.has(k) && perItem(k, nextState[k])) this.legacy.delete(k);
      rows.push(...d.upserts);
      d.deletes.forEach(id => deletes.push([k, id]));
    }
    if (!rows.length && !deletes.length) return this.queue;
    this.outbox.push({ rows, deletes });
    this.saveOutbox();
    return this.flush();
  }

  // Sends what is in the outbox. On a connection problem it stops and tries again later (sooner when the
  // phone says it is back online); a change the database refuses is reported and taken out.
  flush() {
    clearTimeout(this.retryTimer);
    this.queue = this.queue.then(async () => {
      while (this.outbox.length) {
        const batch = this.outbox[0];
        // Taken out by identity: after a sign-out the outbox may already belong to someone else.
        const done = () => { const i = this.outbox.indexOf(batch); if (i >= 0) this.outbox.splice(i, 1); this.saveOutbox(); };
        try { await this.sendWithin(batch); }
        catch (err) {
          if (refused(err)) { done(); if (this.onError) this.onError(err); continue; }
          this.tries = (this.tries || 0) + 1;
          this.retryTimer = setTimeout(() => this.flush(), Math.min(60000, 2000 * 2 ** Math.min(this.tries, 5)));
          if (this.onOffline) this.onOffline(err);
          return;
        }
        this.tries = 0;
        done();
      }
    });
    return this.queue;
  }

  // send(), given up after SEND_TIMEOUT. Sending again is safe: the database merges a repeated save.
  async sendWithin(batch) {
    const ac = typeof AbortController === 'function' ? new AbortController() : null;
    let timer;
    const late = new Promise((_, reject) => {
      timer = setTimeout(() => { try { if (ac) ac.abort(); } catch (e) { /* already done */ } reject(new Error('No answer from the server')); }, this.sendTimeout || SEND_TIMEOUT);
    });
    try { await Promise.race([this.send(batch, ac && ac.signal), late]); }
    finally { clearTimeout(timer); }
  }

  async send({ rows, deletes }, signal) {
    const cut = q => (signal && q && typeof q.abortSignal === 'function' ? q.abortSignal(signal) : q);
    const fresh = rows.filter(r => r.op === 'new' && NUMBERED.test(r.id)), rest = rows.filter(r => !fresh.includes(r));
    if (fresh.length) {
      const { data, error } = await cut(this.db.from(TABLE).upsert(fresh, { onConflict: 'collection,id', ignoreDuplicates: true }).select('collection,id'));
      if (error) throw error;
      const saved = new Set((data || []).map(r => r.collection + '/' + r.id));
      const taken = fresh.filter(r => !saved.has(r.collection + '/' + r.id));
      if (taken.length) {
        // Saved earlier from this device (a retry) is fine; someone else's record with that number is not.
        const { data: there, error: e2 } = await cut(this.db.from(TABLE).select('collection,id,data').in('id', taken.map(r => r.id)));
        if (e2) throw e2;
        taken.forEach(r => {
          const t = (there || []).find(x => x.collection === r.collection && x.id === r.id);
          if (!t || JSON.stringify(t.data) !== JSON.stringify(r.data)) this.onTaken && this.onTaken(r.collection, r.data);
        });
      }
    }
    if (rest.length) {
      const { error } = await cut(this.db.from(TABLE).upsert(rest, { onConflict: 'collection,id' }));
      if (error) throw error;
    }
    for (const [collection, id] of deletes) {
      const { error } = await cut(this.db.from(TABLE).delete().match({ collection, id }));
      if (error) throw error;
    }
  }

  // onStatus('lost') when the live connection drops, onStatus('back') when it returns after a drop:
  // changes made by others meanwhile were missed, so the app reloads.
  subscribe(onChange, onStatus) {
    let lost = false;
    const ch = this.channel = this.db.channel('app_records')
      .on('postgres_changes', { event: '*', schema: 'public', table: TABLE }, p => {
        const c = (p.new && p.new.collection) || (p.old && p.old.collection);
        if (c && this.keys.includes(c)) onChange(c, p);
      })
      .subscribe(status => {
        if (this.channel !== ch) return;   // closed on purpose (sign-out, reload)
        if (status === 'SUBSCRIBED') { if (lost && onStatus) onStatus('back'); lost = false; }
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') { if (!lost && onStatus) onStatus('lost'); lost = true; }
      });
  }

  unsubscribe() {
    const ch = this.channel;
    this.channel = null;
    if (ch) this.db.removeChannel(ch);
  }
}

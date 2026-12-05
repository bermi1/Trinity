import { describe, it, expect } from 'vitest';
import RecordSync, { diffCollection, rowsToState, applyChange } from '../logic/sync';
import { seed } from '../logic/seed';
import { createFakeSupabase } from './fakeSupabase';

describe('diffCollection', () => {
  it('writes only changed or moved items and deletes removed ones', () => {
    const a = { id: 'A', n: 1 }, b = { id: 'B', n: 2 }, c = { id: 'C', n: 3 };
    const b2 = { ...b, n: 20 };
    const d = diffCollection('tasks', [a, b, c], [a, b2]);
    expect(d.upserts.map(r => r.id)).toEqual(['B']);
    expect(d.deletes).toEqual(['C']);
  });

  it('uses the right id field per collection', () => {
    const d = diffCollection('stock', [], [{ sku: 'X1', q: 2 }]);
    expect(d.upserts[0]).toMatchObject({ collection: 'stock', id: 'X1', position: 0 });
  });

  it('stores values without ids as one row', () => {
    expect(diffCollection('activity', [], [{ t: 'a' }, { t: 'b' }]).upserts).toEqual([{ collection: 'activity', id: '*', position: 0, data: [{ t: 'a' }, { t: 'b' }], op: 'edit', base: [] }]);
    expect(diffCollection('reportsSub', 44, 45).upserts[0]).toMatchObject({ id: '*', data: 45 });
  });
});

describe('rows and realtime changes', () => {
  it('rebuilds collections in order', () => {
    const st = rowsToState([
      { collection: 'tasks', id: 'B', position: 1, data: { id: 'B' } },
      { collection: 'tasks', id: 'A', position: 0, data: { id: 'A' } },
      { collection: 'agenda', id: '*', position: 0, data: [true, false] }
    ]);
    expect(st.tasks.map(t => t.id)).toEqual(['A', 'B']);
    expect(st.agenda).toEqual([true, false]);
  });

  it('ignores echoes of our own writes and applies other people’s', () => {
    const cur = [{ id: 'A', n: 1 }];
    expect(applyChange(cur, { eventType: 'UPDATE', new: { collection: 'tasks', id: 'A', position: 0, data: { id: 'A', n: 1 } } })).toBeUndefined();
    expect(applyChange(cur, { eventType: 'UPDATE', new: { collection: 'tasks', id: 'A', position: 0, data: { id: 'A', n: 9 } } })).toEqual([{ id: 'A', n: 9 }]);
    expect(applyChange(cur, { eventType: 'INSERT', new: { collection: 'tasks', id: 'Z', position: 0, data: { id: 'Z' } } }).map(t => t.id)).toEqual(['Z', 'A']);
    expect(applyChange(cur, { eventType: 'DELETE', old: { collection: 'tasks', id: 'A' } })).toEqual([]);
  });
});

describe('RecordSync', () => {
  it('seeds an empty database once and round-trips every collection', async () => {
    const db = createFakeSupabase();
    const sync = new RecordSync(db, Object.keys(seed()));
    const first = await sync.load(seed());
    expect(first.projects).toEqual(seed().projects);
    expect(first.reportsSub).toBe(44);
    expect(first.reportText).toBeUndefined();
    const n = db.tables.app_records.size;
    await sync.load(seed());
    expect(db.tables.app_records.size).toBe(n);
  });

  it('reads every record even when there are more than the server returns in one request (1000)', async () => {
    const db = createFakeSupabase();
    const sync = new RecordSync(db, Object.keys(seed()));
    await sync.load(seed());
    // 1300 notes, then paid requests written last (the rows a one-request read used to leave out).
    for (let i = 0; i < 1300; i++) db.tables.app_records.set('notes|N' + i, { collection: 'notes', id: 'N' + i, position: i, data: { id: 'N' + i } });
    for (let i = 0; i < 5; i++) db.tables.app_records.set('reqs|REQ-9' + i, { collection: 'reqs', id: 'REQ-9' + i, position: 1000 + i, data: { id: 'REQ-9' + i, st: 'paid', amt: 1000000 } });
    expect(db.tables.app_records.size).toBeGreaterThan(1300);
    const st = await sync.load({});
    expect(st.notes.filter(n => /^N\d+$/.test(n.id))).toHaveLength(1300);
    expect(st.reqs.filter(r => /^REQ-9/.test(r.id))).toHaveLength(5);
  });

  it('pushes edits and deletions', async () => {
    const db = createFakeSupabase();
    const sync = new RecordSync(db, Object.keys(seed()));
    const prev = await sync.load(seed());
    const next = { ...prev, tasks: prev.tasks.slice(1).map((t, i) => (i === 0 ? { ...t, st: 'done' } : t)) };
    await sync.push(prev, next, ['tasks'], e => { throw e; });
    const again = await sync.load({});
    expect(again.tasks.length).toBe(prev.tasks.length - 1);
    expect(again.tasks[0].st).toBe('done');
  });
});

describe('faces stored per person', () => {
  const f = (k, n = 1) => ({ k, ds: [[n]] });
  it('writes one row per person and removes the leftover whole row', () => {
    const a = f('AA'), b = f('BB');
    const d = diffCollection('faces', [a], [a, b]);
    expect(d.upserts).toEqual([{ collection: 'faces', id: 'BB', position: 1, data: b, op: 'new', base: null }]);
    expect(d.deletes).toEqual(['*']);
    expect(diffCollection('faces', [a, b], [b]).deletes).toEqual(['AA', '*']);
  });

  it('keeps other collections unchanged', () => {
    expect(diffCollection('tasks', [{ id: 'A' }], [{ id: 'A' }, { id: 'B' }]).deletes).toEqual([]);
    const st = rowsToState([{ collection: 'agenda', id: '*', position: 0, data: [1] }, { collection: 'agenda', id: 'X', position: 0, data: 2 }]);
    expect(st.agenda).toEqual([1]);
  });

  it('prefers per-person rows over a stale whole row, and still reads an old whole row', () => {
    const st = rowsToState([{ collection: 'faces', id: '*', position: 0, data: [f('OLD')] }, { collection: 'faces', id: 'BB', position: 1, data: f('BB') }, { collection: 'faces', id: 'AA', position: 0, data: f('AA') }]);
    expect(st.faces.map(x => x.k)).toEqual(['AA', 'BB']);
    expect(rowsToState([{ collection: 'faces', id: '*', position: 0, data: [f('OLD')] }]).faces.map(x => x.k)).toEqual(['OLD']);
  });

  it('migrates an old whole row without losing anyone, and two people registering do not overwrite each other', async () => {
    const db = createFakeSupabase();
    await db.from('app_records').upsert([{ collection: 'faces', id: '*', position: 0, data: [f('AA'), f('BB')] }], { onConflict: 'collection,id' });
    const one = new RecordSync(db, ['faces']), two = new RecordSync(db, ['faces']);
    const p1 = await one.load({}), p2 = await two.load({});
    expect(p1.faces.map(x => x.k)).toEqual(['AA', 'BB']);
    await one.push(p1, { faces: [...p1.faces, f('CC')] }, ['faces'], e => { throw e; });
    await two.push(p2, { faces: [...p2.faces, f('DD')] }, ['faces'], e => { throw e; });
    const rows = [...db.tables.app_records.values()].filter(r => r.collection === 'faces');
    expect(rows.some(r => r.id === '*')).toBe(false);
    const st = await new RecordSync(db, ['faces']).load({});
    expect(st.faces.map(x => x.k).sort()).toEqual(['AA', 'BB', 'CC', 'DD']);
  });
});

describe('safe saves', () => {
  it('marks new, changed and moved-only records so the database can protect newer data', () => {
    const a = { id: 'A', n: 1 }, b = { id: 'B', n: 2 }, n = { id: 'N' }, b2 = { ...b, n: 3 };
    const d = diffCollection('tasks', [a, b], [n, a, b2]);
    expect(d.upserts).toEqual([
      { collection: 'tasks', id: 'N', position: 0, data: n, op: 'new', base: null },
      { collection: 'tasks', id: 'A', position: 1, data: {}, op: 'pos', base: null },
      { collection: 'tasks', id: 'B', position: 2, data: b2, op: 'edit', base: b }
    ]);
  });

  it('an order-only save from a phone with an old copy does not roll back newer data', async () => {
    const db = createFakeSupabase();
    const fresh = { id: 'REQ-0001', amt: 5, fee: 500 };
    db.tables.app_records.set('reqs|REQ-0001', { collection: 'reqs', id: 'REQ-0001', position: 0, data: fresh });
    const sync = new RecordSync(db, ['reqs']);
    const old = { id: 'REQ-0001', amt: 5 };
    await sync.push({ reqs: [old] }, { reqs: [{ id: 'REQ-0002', amt: 1 }, old] }, ['reqs'], e => { throw e; });
    expect(db.tables.app_records.get('reqs|REQ-0001').data).toEqual(fresh);
  });

  it('a new record whose number is already taken is handed back, not saved over the other one', async () => {
    const db = createFakeSupabase();
    const theirs = { id: 'REQ-0002', who: 'A' };
    db.tables.app_records.set('reqs|REQ-0002', { collection: 'reqs', id: 'REQ-0002', position: 0, data: theirs });
    const sync = new RecordSync(db, ['reqs']), taken = [];
    const mine = { id: 'REQ-0002', who: 'B' };
    await sync.push({ reqs: [] }, { reqs: [mine] }, ['reqs'], e => { throw e; }, (c, it) => taken.push([c, it]));
    expect(db.tables.app_records.get('reqs|REQ-0002').data).toEqual(theirs);
    expect(taken).toEqual([['reqs', mine]]);
  });
});

describe('weak connection', () => {
  it('keeps a change on the phone while the connection is down and saves it when it is back', async () => {
    globalThis.localStorage.clear();
    const db = createFakeSupabase();
    const sync = new RecordSync(db, ['tasks']);
    sync.useOutbox('tm360-outbox-test');
    const offline = [];
    sync.onOffline = () => offline.push(1);
    db.net.down = true;
    await sync.push({ tasks: [] }, { tasks: [{ id: 'T1', n: 1 }] }, ['tasks'], e => { throw e; });
    expect(db.tables.app_records.has('tasks|T1')).toBe(false);
    expect(sync.waiting()).toBe(1);
    expect(offline.length).toBe(1);
    expect(JSON.parse(localStorage.getItem('tm360-outbox-test'))).toHaveLength(1);
    // The app was closed: a new start picks the waiting change up from the phone.
    const again = new RecordSync(db, ['tasks']);
    again.useOutbox('tm360-outbox-test');
    db.net.down = false;
    await again.flush();
    clearTimeout(sync.retryTimer);
    expect(db.tables.app_records.get('tasks|T1').data).toEqual({ id: 'T1', n: 1 });
    expect(again.waiting()).toBe(0);
    expect(localStorage.getItem('tm360-outbox-test')).toBeNull();
  });

  it('a save that never gets an answer does not hold back later changes', async () => {
    globalThis.localStorage.clear();
    const db = createFakeSupabase();
    const orig = db.from.bind(db);
    let hang = true;
    db.from = t => { const q = orig(t); const up = q.upsert.bind(q); q.upsert = (...a) => (hang ? { then: () => new Promise(() => {}) } : up(...a)); return q; };
    const sync = new RecordSync(db, ['tasks']);
    sync.sendTimeout = 30;
    sync.useOutbox('tm360-outbox-hang');
    const offline = [];
    sync.onOffline = () => offline.push(1);
    await sync.push({ tasks: [] }, { tasks: [{ id: 'T1', n: 1 }] }, ['tasks'], e => { throw e; });
    // Given up, kept on the phone, the person told; the queue is free again.
    expect(sync.waiting()).toBe(1);
    expect(offline.length).toBe(1);
    hang = false;
    await sync.push({ tasks: [{ id: 'T1', n: 1 }] }, { tasks: [{ id: 'T1', n: 1 }, { id: 'T2', n: 2 }] }, ['tasks'], e => { throw e; });
    clearTimeout(sync.retryTimer);
    expect(sync.waiting()).toBe(0);
    expect(db.tables.app_records.get('tasks|T1').data).toEqual({ id: 'T1', n: 1 });
    expect(db.tables.app_records.get('tasks|T2').data).toEqual({ id: 'T2', n: 2 });
  });

  it('after a sign-out, changes still waiting are not sent with the next person\'s sign-in', async () => {
    globalThis.localStorage.clear();
    const db = createFakeSupabase();
    const sync = new RecordSync(db, ['tasks']);
    sync.useOutbox('tm360-outbox-livia');
    db.net.down = true;
    await sync.push({ tasks: [] }, { tasks: [{ id: 'T1', n: 1 }] }, ['tasks'], e => { throw e; });
    clearTimeout(sync.retryTimer);
    sync.release();
    sync.useOutbox('tm360-outbox-ernest');
    db.net.down = false;
    await sync.flush();
    expect(sync.waiting()).toBe(0);
    expect(db.tables.app_records.has('tasks|T1')).toBe(false);
    // Kept for Livia: sent when she signs in on this device again.
    expect(JSON.parse(localStorage.getItem('tm360-outbox-livia'))).toHaveLength(1);
    const back = new RecordSync(db, ['tasks']);
    back.useOutbox('tm360-outbox-livia');
    await back.flush();
    expect(db.tables.app_records.get('tasks|T1').data).toEqual({ id: 'T1', n: 1 });
  });

  it('a change the database refuses is reported once, not retried for ever', async () => {
    const db = createFakeSupabase();
    const orig = db.from.bind(db);
    db.from = t => { const q = orig(t); q.upsert = () => ({ then: (a, b) => Promise.resolve({ error: { code: '23514', message: 'refused' } }).then(a, b) }); return q; };
    const sync = new RecordSync(db, ['tasks']), errs = [];
    await sync.push({ tasks: [] }, { tasks: [{ id: 'T1' }] }, ['tasks'], e => errs.push(e.message));
    expect(errs).toEqual(['refused']);
    expect(sync.waiting()).toBe(0);
  });
});

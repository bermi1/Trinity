// Trinity Mark 360 application logic, ported from the Claude Design file.
// State lives here; the view modules turn it into the flat values the
// components render (see src/logic/view).
import Logic from './Logic';
import { IC, PPL, ROLES, TABS, ST, STAGES, OLD_STAGE, CHAIN, CH, REQ_TYPES, PARKED, INTERNAL_CATS } from './constants';
import { seed, dayKey } from './seed';
import { renderVals } from './view/shell';
import { pageVals } from './view/workflow';
import { pageVals2 } from './view/modules';
import { overlayVals } from './view/overlays';
import { supabase } from '../lib/supabase';
import RecordSync, { applyChange } from './sync';
import { printDocument } from '../lib/print';
import { rowTotal } from '../lib/reqItems';
import { storeMethods } from './store';
import { adminMethods, emptyLike } from './admin';
import { pinFor, savePin, checkPin, clearPin, clearUnlocked, isUnlocked, isValidPin, markUnlocked, LOCK_AFTER_MS } from './pin';
import { storeVals } from './view/storeops';
import { todoMethods, todayVals } from './todos';
import { deptMethods, deptVals } from './depts';
import { crmMethods, crmVals, SOURCES } from './crm';
import { projectMethods, projectVals, reqFlowMethods } from './projectview';
import { financeMethods, financeVals, reportMethods, reportVals, parseFee, tzDay, tzTime } from './finance';
import { floatMethods, floatVals, payVals, METHODS } from './float';
import { homeVals } from './home';
import { targetVals, targetMethods } from './targets';
import { teamVals, teamMethods } from './team';
import { attendanceVals, attendanceMethods, myCheckinVals } from './attendance';
import { memoVals, memoMethods } from './memos';
import { officeMethods, officeVals } from './office';
import { flowMethods, FLOW } from './flow';
import { reportChannel, reportingVals } from './reports';
import { pettyMethods, pettyVals } from './petty';
import { staffAskMethods, staffAskVals } from './staffAsks';
import { printJobMethods, printJobVals } from './printJobs';
import { jobCardMethods, jobCardVals } from './jobCards';
import { briefingMethods, briefingVals } from './briefing';
import { payrollMethods, payrollVals } from './payroll';

// Password of the demo accounts, so they open with one tap (see .env). Leave it out to require passwords.
// The "+ New client" choice in the New project form.
const NEW_CLIENT = '__new_client__';

const demoPassword = () => import.meta.env.VITE_DEMO_PASSWORD || '';
const OFFLINE = 'Could not reach the server. Check your connection and try again.';
// Supabase retries network failures indefinitely; give up after a while so people get an answer.
// The last loaded workspace, kept on this device so the next opening is instant (removed on sign-out).
const readWorkspace = k => { try { const t = localStorage.getItem(k); return t ? JSON.parse(t) : null; } catch (e) { return null; } };
const saveWorkspace = (k, d) => { try { localStorage.setItem(k, JSON.stringify(d)); } catch (e) { try { localStorage.removeItem(k); } catch (e2) { /* storage full or blocked */ } } };
const forgetWorkspaces = () => { try { Object.keys(localStorage).filter(k => k.startsWith('tm360-ws-')).forEach(k => localStorage.removeItem(k)); } catch (e) { /* blocked */ } };
/* global __APP_VERSION__ */
const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';
// A change not on the server after this long stops the app until it is (see onWaiting).
const HOLD_MS = 12000;
const withTimeout = (promise, ms = 15000) => Promise.race([promise, new Promise((_, rej) => setTimeout(() => rej(new Error(OFFLINE)), ms))]);

export default class TrinityApp extends Logic {
  IC = IC;
  PPL = PPL;
  ROLES = ROLES;
  TABS = TABS;
  ST = ST;
  STAGES = STAGES;
  CHAIN = CHAIN;
  REQ_TYPES = REQ_TYPES;
  CH = CH;
  seed() { return seed(); }

  constructor() {
    super();
    // With a database, the account decides who is signed in, not the browser.
    if (supabase) Object.assign(this.state, {db:true, booting:true, auth:false, email:'', pw:''});
    // "Remember me" off: the sign-in lasts until the browser closes.
    if (!supabase && this.forgetOnClose()) this.state.auth = false;
    if (!supabase && this.state.auth && pinFor(this.state.pinUser) && !isUnlocked()) this.state.pin = 'lock';
  }
  forgetOnClose() {
    try { return localStorage.getItem('tm360-forget') === '1' && !sessionStorage.getItem('tm360-live'); } catch (e) { return false; }
  }
  rememberChoice() {
    try {
      sessionStorage.setItem('tm360-live', '1');
      if (this.state.remember) localStorage.removeItem('tm360-forget'); else localStorage.setItem('tm360-forget', '1');
    } catch (e) {}
  }

  state = (() => { let sv = {}, saved = {}; try { sv = JSON.parse(localStorage.getItem('tm360') || '{}'); saved = JSON.parse(localStorage.getItem('tm360data') || '{}'); } catch (e) {}
    let emb = false, er = null; try { const qp = new URLSearchParams(location.search); emb = qp.get('embed') === '1'; er = qp.get('role'); } catch (e) {}
    if (emb) { const rr = this.ROLES[er] ? er : 'ceo'; sv = {auth:true, role:rr, page:this.ROLES[rr].home, projectId:'PRJ-0231'}; }
    const data = this.seed(); Object.keys(data).forEach(k => { if (saved && saved[k] !== undefined) data[k] = saved[k]; });
    return Object.assign({embed:emb,more:false,navMore:!!sv.navMore,colSel:{tasks:1,proc:0,crm:0},mobileRole:sv.role||'ceo',docType:'all',docQ:'',propFilter:'all',prefs:sv.prefs||{push:true,email:true,sms:false,digest:true},auth:!!sv.auth,pinUser:sv.pinUser||'',remember:sv.remember !== false,online:typeof navigator === 'undefined' ? true : navigator.onLine !== false,navDir:'tab',role:sv.role||'ceo',loginRole:sv.role||'ceo',mTab:'home',page:this.allowedPage(sv.role || 'ceo', sv.page),projectId:sv.projectId||'PRJ-0231',jobId:sv.jobId||'JOB-0313',email:'',pw:'',loginErr:'',range:'12W',tip:-1,menu:false,drawer:false,w:typeof window!=='undefined'?window.innerWidth:1440,reqSel:'REQ-0418',reqFilter:'me',taskFilter:'all',projFilter:'all',stockQ:'',leadQ:'',modal:null,form:{},modalErr:'',cmd:false,cmdQ:'',ai:false,aiQ:'',aiBusy:false,aiMsgs:[{r:'ai',t:'Habari. Ask me about projects, money, stock or staff — I read the live Trinity Mark 360 data.'}],toasts:[],fieldTab:'home',newAct:{d:'',a:'',o:'SK',dl:''}}, data); })();

  componentDidMount() {
    this._key = e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); this.setState(s => ({cmd:!s.cmd,cmdQ:''})); }
      if (e.key === 'Escape') { if (this.state.floatSheet && this._floatDirty && !this.confirm('Discard this expense? What you typed is not saved.')) return; this._floatDirty = false; this.setState({cmd:false,ai:false,modal:null,menu:false,drawer:false,floatSheet:null,paySheet:null}); }
    };
    this._rs = () => this.setState({w:window.innerWidth});
    window.addEventListener('keydown', this._key); window.addEventListener('resize', this._rs);
    this._prevData = {}; this.dataKeys().forEach(k => { this._prevData[k] = this.state[k]; });
    if (this.state.db) this.startDb();
    // Back to the app after a minute or more away (phone asleep, other app): reload, as changes may have been missed.
    this._vis = () => { if (document.hidden) this._hiddenAt = Date.now(); else { const away = this._hiddenAt && Date.now() - this._hiddenAt > 10000; this.pinLockIfIdle(this._hiddenAt); this._hiddenAt = 0; if (this.sync && this.sync.waiting()) this.sync.flush(); this.reportDevice(); if (away) this.reloadQuietly(); this.checkVersion(!!away); } };
    this._verT = setInterval(() => this.checkVersion(false), 5 * 60000);
    // Money and approvals must never show an old copy: while the app is open, the shared data is re-read from the server every 2 minutes.
    this._freshT = setInterval(() => { try { if (!document.hidden) this.reloadQuietly(); } catch (e) { /* not in a browser */ } }, 2 * 60000);
    document.addEventListener('visibilitychange', this._vis);
    this._pop = e => this.onPopState(e);
    this._net = () => { this.setState({online:navigator.onLine}); if (navigator.onLine && this.sync) this.sync.flush(); };
    window.addEventListener('popstate', this._pop); window.addEventListener('online', this._net); window.addEventListener('offline', this._net);
    if (!this.state.embed) { try { history.replaceState({tm:1, depth:0, page:this.state.page, projectId:this.state.projectId}, ''); } catch (e) {} }
    try {
      const target = new URLSearchParams(location.search).get('go');
      if (target) {
        history.replaceState(history.state, '', location.pathname);
        if (target === 'newreq') this._afterAuth = () => this.openModal('req');
        else this._afterAuth = () => this.goTarget(target);
        if (this.state.auth) { this._afterAuth(); this._afterAuth = null; }
      }
    } catch (e) {}
    try { this._bc = new BroadcastChannel('tm360'); this._bc.onmessage = e => { if (!e.data || typeof e.data !== 'object') return; this._remote = true; this.setState(e.data, () => { this._remote = false; Object.keys(e.data).forEach(k => { if (this._prevData) this._prevData[k] = this.state[k]; }); }); }; } catch (e) {}
  }
  componentWillUnmount() { clearInterval(this._verT); clearInterval(this._freshT); clearTimeout(this._updT); document.removeEventListener('visibilitychange', this._vis); window.removeEventListener('popstate', this._pop); window.removeEventListener('online', this._net); window.removeEventListener('offline', this._net); if (this.sync) this.sync.unsubscribe(); if (this._authSub) this._authSub.unsubscribe(); window.removeEventListener('keydown', this._key); window.removeEventListener('resize', this._rs); try { this._bc && this._bc.close(); } catch (e) {} }
  componentDidUpdate(pp, ps) {
    const s = this.state;
    const was = !!this._overlayWas, now = this.overlayOpen(s);
    if (now !== was && s.w < 700 && !s.embed) {
      if (now) this.pushHistory({page:s.page, projectId:s.projectId, overlay:true});
      else if (this._closingByBack) this._closingByBack = false;
      else if (history.state && history.state.overlay) { this._ignorePop = true; this._depth = Math.max(0, (this._depth || 1) - 1); history.back(); }
    }
    this._overlayWas = now;
    // Advances not accounted for after 3 days: a reminder once a day (see accountReminders).
    if (s.auth && !s.booting && !s.embed && !this._stale && (s.reqs || []).length && this._remDay !== this.fToday()) { this._remDay = this.fToday(); setTimeout(() => { try { this.accountReminders(); } catch (e) { /* not ready */ } }, 0); }
    if (s.auth && this._afterAuth && !this._afterAuthRunning) { this._afterAuthRunning = true; const f = this._afterAuth; this._afterAuth = null; setTimeout(() => { this._afterAuthRunning = false; f(); }, 0); }
    if (!s.embed) { try { localStorage.setItem('tm360', JSON.stringify({auth:s.auth,role:s.role,page:s.page,projectId:s.projectId,jobId:s.jobId,pinUser:s.pinUser,prefs:s.prefs,remember:s.remember,navMore:!!s.navMore})); } catch (e) {} }
    const dk = this.dataKeys(), prev = this._prevData || {}, diff = {}; let n = 0;
    dk.forEach(k => { if (s[k] !== prev[k]) { diff[k] = s[k]; n++; } });
    this._prevData = {}; dk.forEach(k => { this._prevData[k] = s[k]; });
    if (!n || this._remote) return;
    if (this.sync && s.auth) {
      this.sync.push(prev, s, Object.keys(diff), err => this.dbError(err), (c, item) => this.renumber(c, item));
      // The copy on this phone follows every change, so the app reopens with it even before it reaches the database.
      if (this._wsKey) { clearTimeout(this._wsT); this._wsT = setTimeout(() => { const o = {workspaceLive:this.state.workspaceLive}; dk.forEach(k => { o[k] = this.state[k]; }); saveWorkspace(this._wsKey, o); }, 2000); }
    }
    try { this._bc && this._bc.postMessage(diff); } catch (e) {}
    if (s.db) return;
    clearTimeout(this._sv); this._sv = setTimeout(() => { try { const o = {}; dk.forEach(k => { o[k] = this.state[k]; }); localStorage.setItem('tm360data', JSON.stringify(o)); } catch (e) {} }, 300);
  }
  // ---- People and records
  me() { return this.ROLES[this.state.role || 'ceo']; }
  // Field app user: management previews it as the field supervisor; everyone else uses their own.
  fieldKey() { const r = this.state.role || 'ceo'; return r === 'ceo' ? 'JM' : this.ROLES[r].k; }
  // Company-wide alerts plus the ones addressed to the signed-in person.
  myNotes(s) { const k = this.me().k; return s.notes.filter(n => !n.to || n.to === k); }
  remind(to, t, go, ic, sub) { this.notify({to, ic:ic || 'clock', t, s:sub || 'From ' + this.me().n, go}); }
  // Next number in a series such as REQ-0435, based on the highest number in use.
  nextId(prefix, list, field) {
    const f = field || 'id', re = new RegExp('^' + prefix + '-(\\d+)$');
    const max = list.reduce((m, x) => { const r = re.exec(String(x[f] || '')); return r ? Math.max(m, +r[1]) : m; }, 0);
    return prefix + '-' + String(max + 1).padStart(4, '0');
  }
  fmtSize(b) { return b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
  submitReport(k, text, clear) {
    const a = this.av(k);
    this.setState(x => Object.assign({reportsToday:Object.assign({}, x.reportsToday, {[k]:true}), reportsSub:(x.reportsToday || {})[k] ? x.reportsSub : Math.min(48, x.reportsSub + 1), staff:x.staff.map(p => p.k === k ? Object.assign({}, p, {rep:true}) : p)}, clear || {}));
    this.toast('Daily report submitted');
    this.log('fileText','purple',a.n + ' submitted daily report', String(text || '').slice(0,60));
  }
  // Asks before a decision that notifies people or discards work.
  confirm(message) { try { return window.confirm(message); } catch (e) { return true; } }
  printDoc(doc) { if (!printDocument(doc)) this.toast('Allow pop-ups for this site to open the document'); }
  // Opens a stored document: a signed link from the database, or the file kept in this browser.
  // A link the browser can show inline (signed link for stored files, blob link for local ones).
  async docUrl(d) {
    let url = d.url;
    if (d.path) { const { data, error } = await supabase.storage.from('documents').createSignedUrl(d.path, 3600); if (error) throw error; url = data.signedUrl; }
    if (url && url.startsWith('data:')) url = URL.createObjectURL(await (await fetch(url)).blob());
    return url || '';
  }
  async openDoc(d) {
    if (!d.url && !d.path) { this.toast(d.n + ' has no file attached yet · upload it from Documents'); return; }
    const name = (d.n || d.path || '') + '', mime = d.mime || '';
    const kind = /pdf/i.test(mime) || /\.pdf$/i.test(name) || /\.pdf$/i.test(d.path || '') ? 'pdf' : /^image\//i.test(mime) || /\.(png|jpe?g|gif|webp|svg)$/i.test(name) ? 'img' : '';
    // PDFs and pictures open inside the site; other files (PowerPoint, Excel) open in their own app.
    const w = kind ? null : window.open('', '_blank');
    try {
      let url = d.url;
      if (d.path) { const { data, error } = await supabase.storage.from('documents').createSignedUrl(d.path, 3600); if (error) throw error; url = data.signedUrl; }
      // Browsers refuse to open data: links in a new tab, so hand over a blob link instead.
      if (url.startsWith('data:')) url = URL.createObjectURL(await (await fetch(url)).blob());
      if (kind) { this.setState({docView:{n:d.n || 'Document', url, kind}}); return; }
      if (w) w.location.href = url; else window.location.href = url;
    } catch (err) { if (w) w.close(); console.error(err); this.toast('Could not open ' + d.n); }
  }
  // Field photo: opens the camera on phones (file picker elsewhere) and files the picture under Documents.
  takePhoto(k) {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = 'image/*'; input.setAttribute('capture', 'environment');
    input.onchange = async () => {
      const file = input.files && input.files[0];
      if (!file) return;
      const task = this.state.tasks.find(t => t.who === k && t.st !== 'done');
      this.setState({form:{n:'', _file:null}});
      await this.attachFile(file);
      const info = this.state.form._file;
      if (!info) { this.toast(this.state.modalErr || 'Photo could not be saved'); return; }
      const n = 'Site photo · ' + this.av(k).first + ' · ' + this.now() + ' · ' + file.name;
      this.setState(x => ({form:{}, docs:[{id:Date.now(), n, type:'Report', p:task ? task.p : '', by:k, d:'Today', sz:this.fmtSize(info.size), url:info.url || '', path:info.path || '', mime:info.mime || ''}, ...x.docs]}));
      this.toast('Photo saved to Documents');
      this.log('camera','blue',this.av(k).first + ' added a site photo', task ? this.proj(task.p).client : 'Field');
    };
    input.click();
  }
  // Reads a picked file: uploads it to Supabase Storage, or keeps small files in the browser in demo mode.
  async attachFile(file) {
    if (!file) return;
    const name = file.name, base = {_file:null, _uploading:true};
    this.setState(x => ({form:Object.assign({}, x.form, base, x.form.n ? {} : {n:name}), modalErr:''}));
    try {
      let info;
      if (this.state.db) {
        const path = (crypto.randomUUID ? crypto.randomUUID() : Date.now()) + '/' + name.replace(/[^\w.\- ]+/g, '_');
        const { error } = await supabase.storage.from('documents').upload(path, file, {contentType:file.type || undefined});
        if (error) throw error;
        info = {name, path, size:file.size, mime:file.type};
      } else {
        if (file.size > 2 * 1048576) throw new Error('In the demo, files must be under 2 MB');
        const url = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(file); });
        info = {name, url, size:file.size, mime:file.type};
      }
      this.setState(x => ({form:Object.assign({}, x.form, {_file:info, _uploading:false})}));
    } catch (err) {
      console.error(err);
      this.setState(x => ({form:Object.assign({}, x.form, {_file:null, _uploading:false}), modalErr:'Upload failed · ' + (err.message || err)}));
    }
  }

  // ---- Sign-in and data, in demo mode (browser only) or against Supabase.
  signIn() {
    const s = this.state;
    if (!s.email.trim() || s.pw.length < 4) { this.setState({loginErr:'Enter your first name (or email) and your password.'}); return; }
    this.rememberChoice();
    if (!s.db) { const who = s.email.trim().toLowerCase(); this.setState({auth:true,role:s.loginRole,page:this.ROLES[s.loginRole].home,taskFilter:s.loginRole === 'staff' ? 'mine' : 'all',pinUser:who,pin:this.afterPasswordPin(who)}); return; }
    if (s.signingIn) return;
    this.setState({signingIn:true, loginErr:'Signing in…'});
    this.passwordSignIn(this.signInEmail(s.email), s.pw, s.loginRole, false);
  }
  // Staff sign in with just their first name: "faith" means faith@trinitymark.co.tz.
  signInEmail(typed) { const t = String(typed || '').trim().toLowerCase(); return t.includes('@') ? t : t.replace(/[^a-z]/g, '') + '@trinitymark.co.tz'; }
  passwordSignIn(email, pw, role, quick) {
    withTimeout(supabase.auth.signInWithPassword({email, password:pw})).then(({data, error}) => {
      if (error) { this.setState({signingIn:false, loginErr:error.message === 'Invalid login credentials' ? (quick ? 'This demo account is not available any more.' : 'Wrong name or password. First time? Use the starting password your manager gave you.') : /fetch|network/i.test(error.message) || !error.status ? OFFLINE : error.message}); return; }
      return this.enter(data.user, role, true, quick);
    }).catch(err => { console.error(err); this.setState({signingIn:false, loginErr:OFFLINE}); });
  }
  // Demo accounts: one tap, no password and no PIN prompt.
  quickSignIn(role) {
    const s = this.state, R = this.ROLES[role];
    this.rememberChoice();
    if (!s.db) { const who = R.email.toLowerCase(); this.setState({auth:true,role,loginRole:role,email:R.email,page:R.home,taskFilter:role === 'staff' ? 'mine' : 'all',pinUser:who,pin:null}); return; }
    if (s.signingIn) return;
    if (!demoPassword()) { this.setState({loginRole:role, email:R.email, loginErr:'Enter the password for ' + R.email + '.'}); return; }
    this.setState({signingIn:true, loginRole:role, loginErr:'Signing in…'});
    this.passwordSignIn(R.email, demoPassword(), role, true);
  }
  forgotPassword() {
    const s = this.state;
    if (!s.db) { this.setState({loginErr:'A reset link has been sent to ' + s.email + ' (demo).'}); return; }
    if (!s.email.trim()) { this.setState({loginErr:'Enter your email first, then click "Forgot password?".'}); return; }
    supabase.auth.resetPasswordForEmail(s.email.trim(), {redirectTo:location.origin}).then(({error}) => {
      this.setState({loginErr:error ? error.message : 'A reset link has been sent to ' + s.email.trim() + '.'});
    });
  }
  signOut() {
    clearUnlocked();
    forgetWorkspaces();
    if (!this.state.db) { this.setState({auth:false,menu:false,pin:null}); return; }
    if (this.sync) { this.sync.unsubscribe(); this.sync.release(); }
    clearTimeout(this._devT); this._devUser = null;
    clearTimeout(this._holdT); this._holdT = 0;
    this.account = null;
    this.people = {};
    this.ROLES = ROLES;
    // Then the app starts again clean on the sign-in screen, so the next person gets a fresh copy of the data and
    // nothing from the previous session (screens, timers, connections) is left behind.
    supabase.auth.signOut().finally(() => { this.setState({auth:false, menu:false, pw:'', signingIn:false, pin:null, users:null, held:false, unsaved:0}); if (import.meta.env.MODE !== 'test') { try { setTimeout(() => location.reload(), 50); } catch (e) { /* not in a browser */ } } });
  }
  resetDemo() {
    if (this.state.db) { this.setState({menu:false}); this.toast('Reset is only available in the demo, not on the live database'); return; }
    if (!this.confirm('Reset all demo data to the starting figures? Your changes in this browser will be lost.')) { this.setState({menu:false}); return; }
    this.setState(Object.assign({menu:false,page:'dashboard'}, this.seed())); this.toast('Demo data reset');
  }
  async startDb() {
    this.sync = new RecordSync(supabase, this.dataKeys());
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' && this.state.auth) this.setState({auth:false});
      if (event === 'PASSWORD_RECOVERY') setTimeout(() => this.choosePassword(), 0);
      if (event === 'SIGNED_IN' && session && !this.state.auth && !this.state.signingIn && !this.state.booting) this.enter(session.user);
    });
    this._authSub = data.subscription;
    try {
      if (this.forgetOnClose()) await withTimeout(supabase.auth.signOut());
      const { data: { session } } = await withTimeout(supabase.auth.getSession());
      if (session) await this.enter(session.user); else this.setState({booting:false});
    } catch (err) { console.error(err); this.setState({booting:false, loginErr:OFFLINE}); }
  }
  // Changes the sign-in email of the person signed in (they keep their password).
  async changeMyEmail(typed) {
    const em = String(typed || '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) return 'Enter a valid email address';
    if (this.state.db) {
      const { error } = await supabase.rpc('change_my_email', { p_email: em });
      if (error) return String(error.message || error).replace(/^.*?ERROR:\s*/, '');
      try { await supabase.auth.refreshSession(); } catch (e) { /* the new email shows after the next sign-in */ }
    }
    const r = this.state.role || 'ceo';
    this.ROLES = Object.assign({}, this.ROLES, { [r]: Object.assign({}, this.ROLES[r], { email: em }) });
    this.setState({ email: em, pinUser: em });
    this.toast('Sign-in email changed · ' + em);
    return '';
  }
  async setOwnPassword(pw) {
    const { error } = await supabase.auth.updateUser({password:pw, data:{pw_set:true}});
    if (error) return /same|different/i.test(error.message) ? 'Choose a password different from the one you were given.' : error.message;
    this.setState({mustSetPw:false, pin:this.afterPasswordPin(this.state.pinUser)});
    this.toast('Password saved');
    return null;
  }
  async choosePassword() {
    const pw = window.prompt('Choose a new password (at least 8 characters):');
    if (!pw) return;
    const { error } = await supabase.auth.updateUser({password:pw});
    this.toast(error ? error.message : 'Password updated');
  }
  // Loads the signed-in person's profile and all shared data, then opens their portal.
  async enter(user, wanted, fresh, quick) {
    let loaded = false;
    try {
      const { data: prof, error } = await withTimeout(supabase.from('profiles').select('role,full_name,title,person_key,is_admin,is_demo').eq('user_id', user.id).maybeSingle());
      if (error) throw error;
      const acc = prof || {role:'staff'};
      const role = ROLES[acc.role] ? acc.role : 'staff';
      this.account = {role, isAdmin:!!acc.is_admin, isDemo:!!acc.is_demo};
      this._devKey = acc.person_key ? String(acc.person_key).toUpperCase() : '';
      const { data: everyone } = await withTimeout(supabase.from('profiles').select('full_name,person_key,role,title,is_demo,phone'));
      this.phones = Object.fromEntries((everyone || []).filter(p => p.person_key && p.phone).map(p => [p.person_key.toUpperCase(), p.phone]));
      this.setPeople(everyone);
      // Who holds each portal: alerts for "the GM", "Finance", "Reception" or a department head reach the real person.
      const holders = {};
      (everyone || []).filter(p => p.person_key).sort((a, b) => (a.is_demo ? 1 : 0) - (b.is_demo ? 1 : 0)).forEach(p => { if (ROLES[p.role] && !holders[p.role]) holders[p.role] = p; });
      this.roleHolder = Object.fromEntries(Object.keys(holders).map(r => [r, holders[r].person_key.toUpperCase()]));
      const fromAccounts = {};
      Object.keys(holders).forEach(r => { const h = holders[r]; fromAccounts[r] = Object.assign({}, ROLES[r], {k:h.person_key.toUpperCase(), n:h.full_name || ROLES[r].n}, h.title ? {t:h.title} : {}); });
      this.ROLES = Object.assign({}, ROLES, fromAccounts, {[role]:Object.assign({}, ROLES[role], fromAccounts[role] || {}, {email:user.email}, acc.full_name ? {n:acc.full_name} : {}, acc.title ? {t:acc.title} : {}, acc.person_key ? {k:acc.person_key.toUpperCase()} : {})});
      // The workspace opens at once from the copy saved on this device (if any) while the fresh data loads behind it;
      // the first sign-in on a device waits for the download (up to 90 s on a slow connection).
      const ck = 'tm360-ws-' + user.id;
      this._wsKey = ck;
      // Changes not yet saved (weak or no connection) wait on this phone and are sent when the connection works.
      this.sync.onError = err => this.dbError(err);
      this.sync.onTaken = (c, item) => this.renumber(c, item);
      // (The count shows only once a save has failed, so normal quick saves don't flash a banner.)
      // Strict saving: a change must reach the server. One still not saved after HOLD_MS (or that failed to send)
      // stops the app with a notice (SaveGuard) until it is on the server, so nothing is left only on a phone.
      this.sync.onWaiting = n => {
        this.reportDevice();
        if (!n) { clearTimeout(this._holdT); this._holdT = 0; this._offTold = false; if (this.state.held) this.toast('Saved to the server'); if (this.state.unsaved || this.state.held) this.setState({unsaved:0, held:false}); return; }
        if (this.state.held) { if (this.state.unsaved !== n) this.setState({unsaved:n}); return; }
        if (!this._holdT) this._holdT = setTimeout(() => { this._holdT = 0; const w = this.sync ? this.sync.waiting() : 0; if (w) this.setState({unsaved:w, held:true}); }, navigator.onLine === false ? 0 : HOLD_MS);
      };
      this.sync.onOffline = () => { this._offTold = true; clearTimeout(this._holdT); this._holdT = 0; this.setState({unsaved:this.sync.waiting(), held:true}); };
      this.sync.useOutbox('tm360-outbox-' + user.id);
      this._devUser = user.id;
      this.reportDevice();
      const prep = shared => {
        const live = !!shared._meta;
        delete shared._meta;
        // After "Remove demo", collections with no rows start empty instead of showing demo data.
        if (live) { const seed = this.seed(); Object.keys(seed).forEach(k => { if (!(k in shared)) shared[k] = emptyLike(seed[k]); }); }
        return Object.assign(shared, {workspaceLive:live});
      };
      const fresh0 = withTimeout(this.sync.load(this.seed()), 90000).then(sh => { const d = prep(sh); saveWorkspace(ck, d); return d; });
      const cached = readWorkspace(ck);
      if (cached) {
        // Until the fresh copy is in, automatic jobs (reminders) wait: they would act on old data.
        this._stale = true;
        this.applyRemote(cached);
        fresh0.then(d => { this._stale = false; this.applyRemote(d); this.setState({syncedAt:Date.now()}); }).catch(e => { console.error(e); this.toast('Showing the data saved on this phone · could not refresh it (' + (e.message || e) + ')'); });
      } else { this.applyRemote(await fresh0); this.setState({syncedAt:Date.now()}); }
      loaded = true;
      this.sync.unsubscribe();
      // A dropped live connection misses others' changes: reload once it is back.
      this.sync.subscribe((c, change) => { const next = applyChange(this.state[c], change); if (next !== undefined) this.applyRemote({[c]:next}); }, st => { if (st === 'back') { this.sync.flush(); this.reloadQuietly(); } });
      this.sync.flush();
      const s = this.state;
      // Only an administrator may open other portals; everyone else gets their own.
      // A fresh sign-in opens the person's own portal; an administrator keeps the portal they switched to on reload.
      const r = !fresh && acc.is_admin && ROLES[s.role] ? s.role : role;
      const keepPage = !fresh && r === s.role && s.page;
      const who = user.email.toLowerCase();
      const mustSetPw = !acc.is_demo && !(user.user_metadata && user.user_metadata.pw_set);
      this.setState({mustSetPw, pinUser:who, pin:mustSetPw ? null : quick ? null : fresh ? this.afterPasswordPin(who) : pinFor(who) && !isUnlocked() ? 'lock' : null, auth:true, booting:false, signingIn:false, loginErr:'', pw:'', email:user.email, role:r, loginRole:r, page:keepPage ? s.page : this.ROLES[r].home, taskFilter:r === 'staff' ? 'mine' : 'all'});
    } catch (err) {
      console.error(err);
      const missing = err && (err.code === '42P01' || err.code === 'PGRST205' || /does not exist|schema cache/i.test(err.message || ''));
      // Once the data is in, a later problem must not throw the person out: they stay in and see what went wrong.
      if (loaded) { this.setState({booting:false, signingIn:false, auth:true}); this.toast('Something went wrong while opening: ' + (err.message || err)); return; }
      // A slow or failed download keeps the sign-in (no sign-out), so trying again does not need the password.
      if (missing) await supabase.auth.signOut().catch(() => {});
      this.setState({booting:false, signingIn:false, auth:false, loginErr:missing ? 'The database is not set up yet. Run supabase/migrations in the Supabase SQL Editor.' : 'Could not load your workspace: ' + (err.message || err) + ' · tap Sign in to try again'});
    }
  }
  // ---- PIN unlock
  // After a password sign-in: ask to set a PIN unless one exists or they said "not now" on this device.
  afterPasswordPin(who) {
    if (pinFor(who)) { markUnlocked(); return null; }
    try { if (localStorage.getItem('tm360-pin-skip') === who) return null; } catch (e) {}
    return 'setup';
  }
  async setPin(pin, again) {
    if (!isValidPin(pin)) return 'Use 4 to 6 digits, not all the same or in a row.';
    if (pin !== again) return 'The two PINs don’t match.';
    await savePin(this.state.pinUser, pin);
    this.setState({pin:null});
    this.toast('PIN set · use it to unlock next time');
    return null;
  }
  async unlock(pin) {
    const r = await checkPin(this.state.pinUser, pin);
    if (r.result === 'ok') { this.setState({pin:null}); return null; }
    if (r.result === 'wrong') return 'Wrong PIN · ' + r.left + (r.left === 1 ? ' try' : ' tries') + ' left';
    this.signOut();
    this.setState({loginErr:'Too many wrong PINs. Sign in with your password.'});
    return null;
  }
  skipPin() { try { localStorage.setItem('tm360-pin-skip', this.state.pinUser); } catch (e) {} this.setState({pin:null}); }
  pinLockIfIdle(hiddenAt) { if (hiddenAt && Date.now() - hiddenAt > LOCK_AFTER_MS && this.state.auth && pinFor(this.state.pinUser)) { clearUnlocked(); this.setState({pin:'lock'}); } }
  turnOffPin() { clearPin(); try { localStorage.setItem('tm360-pin-skip', this.state.pinUser); } catch (e) {} this.setState({menu:false}); this.toast('PIN turned off on this device'); }

  // Applies changes that came from the database or another tab without saving them back.
  applyRemote(patch) {
    this._remote = true;
    this.setState(patch, () => { this._remote = false; Object.keys(patch).forEach(k => { if (this._prevData) this._prevData[k] = this.state[k]; }); });
  }
  // A newer release of the app is out: the app switches to it only when the person comes back to it after
  // being away a minute or more (and nothing is open or waiting to be saved), never while it is in use.
  // Opening the app fresh always loads the newest release.
  checkVersion(resume) {
    if (APP_VERSION === 'dev' || this.state.embed) return;
    fetch('/version.json', {cache:'no-store'}).then(r => (r.ok ? r.json() : null)).then(j => { if (j && j.v && j.v !== APP_VERSION) { this._newVersion = true; if (resume) this.updateIfSafe(); } }).catch(() => {});
  }
  updateIfSafe() {
    if (!this._newVersion) return;
    const s = this.state, el = document.activeElement;
    const typing = el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && el.value;
    if (this.overlayOpen(s) || s.floatSheet || s.paySheet || this._floatDirty || typing || (this.sync && this.sync.waiting())) return; // tried again next time the person comes back
    location.reload();
  }
  // Tells the server what this phone holds that is not saved yet (device_status): how many changes and a copy
  // of them, so the office can see every phone's state and nothing is known only to one phone. Never blocks.
  reportDevice() {
    if (!this.state.db || !this.sync || !this._devUser) return;
    clearTimeout(this._devT);
    this._devT = setTimeout(() => {
      try {
        let device = '';
        try { device = localStorage.getItem('tm360-device') || ''; if (!device) { device = Date.now().toString(36) + Math.random().toString(36).slice(2, 8); localStorage.setItem('tm360-device', device); } } catch (e) { device = 'unknown'; }
        const me = this._devKey;
        const held = (this.sync.outbox || []).map(b => ({ rows: (b.rows || []).map(r => ({ collection: r.collection, id: r.id, op: r.op, data: r.data })), deletes: b.deletes || [] }));
        Promise.resolve(supabase.from('device_status').upsert({ user_id: this._devUser, device, person_key: me || this.me().k, waiting: held.length, held, version: APP_VERSION, seen_at: new Date().toISOString() }, { onConflict: 'user_id,device' }))
          .catch(() => {});
      } catch (e) { /* reporting is best effort */ }
    }, 1500);
  }
  // SaveGuard's "Send now": tries the waiting changes again at once.
  async sendNow() {
    if (!this.sync || this.state.sending) return;
    this.setState({sending:true});
    try { await this.sync.flush(); } catch (e) { /* stays waiting */ }
    this.setState({sending:false});
    if (this.sync.waiting()) this.toast('Still not saved · check the internet and try again');
  }
  // Reloads the shared data without a message (after the phone slept or the connection dropped).
  async reloadQuietly() {
    if (!this.sync || !this.state.auth || this._reloading) return;
    this._reloading = true;
    try { await this.sync.queue; if (this.sync.waiting()) { this.sync.flush(); await this.sync.queue; } if (this.sync.waiting()) throw new Error('changes still waiting to be saved'); const d = await withTimeout(this.sync.load(this.seed()), 30000); delete d._meta; this._stale = false; this.applyRemote(d); this.setState({syncedAt:Date.now()}); } catch (e) { console.warn('Reload failed', e); }
    this._reloading = false;
  }
  // A new record's number (REQ-0063) was already used by someone else's record (two phones picked the same next number).
  // That record stays; this one takes the next free number and is saved again. Alerts just sent about it follow the new number.
  async renumber(c, item) {
    const m = /^([A-Z]{1,5})-\d+$/.exec(String(item && item.id || ''));
    if (!m) return;
    let there;
    try { there = (await this.sync.load(this.seed()))[c] || []; } catch (e) { this.toast('Could not save ' + item.id + ' · check your connection'); return; }
    const old = item.id, id = this.nextId(m[1], [...there, ...(this.state[c] || [])]);
    const swap = x => JSON.parse(JSON.stringify(x).split('"' + old + '"').join('"' + id + '"').split(':' + old + '"').join(':' + id + '"').split(' ' + old).join(' ' + id));
    const recent = n => Number(n.id) > Date.now() - 600000 && JSON.stringify(n).includes(old);
    // The list as stored (with the other person's record), then this record under its new number.
    // (Two steps: the stored list is not saved back; the renumbered record then is.)
    this._remote = true;
    this.setState({[c]:there}, () => {
      this._remote = false;
      if (this._prevData) this._prevData[c] = this.state[c];
      this.setState(x => ({[c]:[swap(item), ...x[c].filter(r => r.id !== id)], notes:(x.notes || []).map(n => recent(n) ? swap(n) : n)}));
      this.toast(old + ' was already used on another phone · yours is saved as ' + id);
    });
  }
  dbError(err) {
    console.error('Save failed', err);
    this.toast('Could not save your last change · ' + ((err && err.message) || 'check your connection'));
  }
  dataKeys() { return this._dk || (this._dk = Object.keys(this.seed())); }
  navGroups(role) {
    const s = this.state, R = this.ROLES[role];
    const unread = this.myNotes(s).filter(n => !n.read).length, vreqs = this.visibleReqs(s), myReq = vreqs.filter(q => q.st === 'pending' && this.awaitingMe(q)).length, openTasks = s.tasks.filter(t => t.st !== 'done').length;
    const srqN = s.requisitions.filter(q => q.st === 'pending' || q.st === 'partial').length;
    const rptN = (s.reports || []).filter(r => r.by !== this.me().k && this.reportVisibleTo(r, this.me().k) && !(r.readBy || {})[this.me().k]).length;
    const recN = vreqs.filter(q => q.st === 'paid' && q.rec && q.rec.st === 'submitted').length;
    const lowN = s.stock.filter(i => i.q < i.min).length, finQ = vreqs.filter(q => q.st === 'pending' && q.step === 3).length, myOpen = s.tasks.filter(t => t.who === this.me().k && t.st !== 'done' && t.kind !== 'brief').length;
    // Each portal shows only what that person uses every day; everything else waits under "More".
    const mob = ['ceomobile','Mobile app','phone',0,{mobileRole:role}];
    const company = [['briefing','Monday Briefing','presentation'],['calendar','Calendar','calendar'],['projects','Projects','folder'],['documents','Documents','paperclip'],['notifications','Notifications','bell',unread],mob,['settings','Settings','settings']];
    const N = {
      ceo:[['Every day',[['dashboard','Dashboard','grid'],['today','My work','checkSquare',myOpen],['briefing','Monday Briefing','presentation'],['meetings','Calendar','calendar'],['reporting','Reports','fileText',rptN],['requests','Approvals','banknote',myReq],['projects','Projects','folder'],['clients','Clients & leads','users'],['finance','Finance & Invoices','chart'],['payroll','Payroll','user']]],
        // Used now and then: under More, so the everyday menu stays short.
        ['More',[['team','Team & departments','users'],['attendance','Staff attendance','clock'],['event','Event registration','clipboard'],['calendar','Calendar','calendar'],['notifications','Notifications','bell',unread],['proposals','Sales & Proposals','clipboard'],['production','Production','printer'],['procurement','Procurement','cart'],['store','Store & Inventory','package'],['requisitions','Store requisitions','clipboard',srqN],['movements','Stock ledger','receipt'],['logistics','Logistics','truck'],['staff','Staff & Reports','user'],['rooms','Meeting rooms','calendar'],['documents','Documents','paperclip'],['ceomobile','Mobile apps','phone',0,{mobileRole:'ceo'}],['field','Field capture app','camera'],...(this.canSetup() ? [['company','Company setup','settings']] : []),...(this.canManageStaff() ? [['users','Users & access','shield']] : []),['settings','Settings','settings']], true]],
      staff:[['My work',[['staffportal','My Day','home'],['meetings','Calendar','calendar'],['reporting','Reports','fileText',rptN],['payslips','My payslips','wallet'],['today','My work','checkSquare',myOpen],['requests','My requests','banknote'],['field','Field capture','camera']]],
        ['More',[['briefing','Monday Briefing','presentation'],['calendar','Calendar','calendar'],['projects','Projects','folder'],['rooms','Meeting rooms','calendar'],['documents','Documents','paperclip'],['notifications','Notifications','bell',unread],mob,['settings','Settings','settings']], true]],
      // Finance every day: the Float, paying and approving, and checking receipts. Invoices, the Finance
      // overview and the company cash book wait under More.
      // Finance: the same pages, in ordered groups — money first, then invoices and accounts, then her day.
      // Finance: three money items, each one page with tabs inside (see FIN_TABS): Float; Pay & approve
      // (My queue · Requests · Receipts); Invoices & finance (Overview · Invoices · Company cash book · Finance reports).
      finance:[['Money',[['float','Float','wallet'],['requests','Pay & approve','banknote',finQ + recN],['finance','Invoices & finance','chart']]],
        ['My day',[['today','My work','checkSquare',myOpen],['meetings','Calendar','calendar'],['reporting','Reports','fileText',rptN],['briefing','Monday Briefing','presentation']]],
        ['More',[['proposals','Proposals','clipboard'],['procurement','Procurement','cart'],...company.filter(i => i[0] !== 'briefing')], true]],
      reception:[['Front office',[['reception','Front desk','message'],['attendance','Staff check-in','clock'],['event','Event registration','clipboard'],['meetings','Calendar','calendar'],['reporting','Reports','fileText',rptN],['payslips','My payslips','wallet'],['requests','My requests','banknote'],['today','My work','checkSquare',myOpen],['rooms','Meeting rooms','calendar'],['calendar','Calendar','calendar'],['clients','Client enquiries','users']]],
        ['More',[['staff','Staff directory','user'],['briefing','Monday Briefing','presentation'],['documents','Documents','paperclip'],['notifications','Notifications','bell',unread],mob,['settings','Settings','settings']], true]],
      store:[['Store',[['storekeeper','My store','home',lowN],['requests','My requests','banknote'],['today','My work','checkSquare',myOpen],['requisitions','Requisitions','clipboard',srqN],['store','Inventory','package'],['movements','Stock ledger','receipt'],['procurement','Procurement','cart']]],
        ['More',[['production','Production','printer'],['logistics','Logistics','truck'],...company], true]]
    };
    const slips = ['payslips','My payslips','wallet'];
    // The Personal Assistant runs Management's diary and records purchase orders; no money.
    N.pa = [['Office',[['dashboard','Management overview','grid'],['attendance','Staff attendance','clock'],['meetings','Calendar','calendar'],['requests','Approvals','banknote'],['briefing','Monday Briefing','presentation'],['reception','Front desk','message'],['event','Event registration','clipboard'],['projects','Projects','folder'],['clients','Clients & leads','users'],['today','My work','checkSquare',myOpen],['reporting','Reports','fileText',rptN],slips]]];
    // Department portals: their dashboard first, then what that department works with.
    const myReqs = ['requests','My requests','banknote'], deptMore = [['payslips','My payslips','wallet'],['meetings','Calendar','calendar'],['reporting','Reports','fileText',rptN],['briefing','Monday Briefing','presentation'],['calendar','Calendar','calendar'],['rooms','Meeting rooms','calendar'],['settings','Settings','settings']];
    N.clientservice = [['Client Service',[['dept','Client Service','home'],['event','Event registration','clipboard'],['today','My work','checkSquare',myOpen],['clients','Clients & leads','users'],['proposals','Proposals','clipboard'],['projects','Projects','folder'],myReqs]],['More',deptMore,true]];
    N.creative = [['Creative',[['dept','Creative','home'],['today','My work','checkSquare',myOpen],['projects','Projects','folder'],myReqs]],['More',deptMore,true]];
    N.operations = [['Operations',[['dept','Operations','home'],['today','My work','checkSquare',myOpen],['projects','Projects','folder'],myReqs]],['More',[['field','Field capture app','camera'], ...deptMore],true]];
    // Printing is an ordinary department for now: its home, My work, Projects and requests.
    N.production = [['Printing',[['dept','Printing','home'],['today','My work','checkSquare',myOpen],['projects','Projects','folder'],myReqs]],['More',deptMore,true]];
    // The General Manager sees what Management sees, without company setup and accounts.
    N.gm = N.ceo.map(([t, items, more]) => [t, items.filter(i => !['company','field','ceomobile'].includes(i[0])).map(i => (i[0] === 'requests' ? ['requests','Approvals','banknote',myReq] : i[0] === 'finance' ? ['finance','Invoices','fileText'] : i)), more]);
    let G = N[role] || N.ceo;
    // Client Service team members on the staff portal also get their own clients & leads (targets show on My work).
    if (role === 'staff' && this.isCsStaff && this.isCsStaff()) G = G.map(([t, items, more], gi) => [t, gi === 0 ? [...items.slice(0, 1), ['clients', 'My clients & leads', 'users'], ...items.slice(1)] : items, more]);
    // Printing desk: Printing's own job board (first for Printing); Creative, Client Service and Management can send jobs in.
    const pjK = this.deptOf(this.me().k), pjIn = role === 'production' || pjK === 'production';
    if (pjIn || ['ceo','gm','pa','creative','clientservice'].includes(role) || (role === 'staff' && ['creative','clientservice'].includes(pjK))) G = G.map(([t, items, more], gi) => [t, gi === 0 && !items.some(i => i[0] === 'printjobs') ? (pjIn ? [['printjobs', 'Printing desk', 'printer', (s.printJobs || []).filter(j => j.who === this.me().k && j.st === 'new').length], ...items] : [...items.slice(0, 2), ['printjobs', 'Printing desk', 'printer'], ...items.slice(2)]) : items, more]);
    // Job cards: after a project or an invoice, the card the client signs before payment. Next to Invoices / Projects.
    if (this.canJobCards() && !G.some(g => g[1].some(i => i[0] === 'jobcards'))) {
      // Finance keeps its three money items: job cards sit in her day, after My work.
      const keys = role === 'finance' ? ['today'] : ['finance', 'invoices', 'projects'];
      const hit = g => keys.map(k => g[1].findIndex(i => i[0] === k)).find(x => x >= 0);
      const gi = [G.findIndex(g => !g[2] && hit(g) != null), G.findIndex(g => hit(g) != null)].find(x => x >= 0);
      const jcN = (s.jobCards || []).filter(j => j.st === 'signed').length;
      if (gi != null) G = G.map((g, k) => { if (k !== gi) return g; const at = hit(g); return [g[0], [...g[1].slice(0, at + 1), ['jobcards', 'Job cards', 'receipt', jcN], ...g[1].slice(at + 1)], g[2]]; });
    }
    // Memos sit with each person's everyday pages, with a count of the ones waiting on them.
    const meK = this.me().k, memoN = (s.memos || []).filter(m => m.st !== 'done' && (m.who === meK || (!m.who && (m.to === meK || this.isManagerOf(m.dept))))).length;
    const dayGroup = role === 'finance' ? Math.max(0, G.findIndex(g => g[0] === 'My day')) : 0;
    if (role !== 'store') G = G.map(([t, items, more], gi) => [t, gi === dayGroup && !items.some(i => i[0] === 'memos') ? [...items.slice(0, 2), ['memos', 'Memos', 'send', memoN], ...items.slice(2)] : items, more]);
    // My check-in: everyone checks themselves in and out with their own face, right after their home page.
    if (role !== 'store') G = G.map(([t, items, more], gi) => [t, gi === dayGroup && !items.some(i => i[0] === 'checkin') ? [...items.slice(0, 1), ['checkin', 'My check-in', 'mapPin'], ...items.slice(1)] : items, more]);
    // Sections the administrator switched off are hidden everywhere.
    // Notifications open from the bell (and the Alerts tab on phones), not from the side menu.
    G = G.map(([t, items, more]) => [t, items.filter(i => !this.isOff(i[0]) && i[0] !== 'notifications' && i[0] !== 'settings' && !(i[0] === 'briefing' && !this.canBriefing()) && !(s.embed && i[0] === 'ceomobile')), more]).filter(g => g[1].length);
    return G;
  }
  navFor(role) { const out = []; this.navGroups(role).forEach(g => g[1].forEach(i => out.push(i))); return out; }
  colView(cols, key) {
    const s = this.state, cs = s.colSel || {}, phone = s.w < 700;
    const i0 = Math.max(0, Math.min(cs[key] || 0, cols.length - 1));
    return {view:phone ? [cols[i0]] : cols, tabs:cols.map((c, i) => { const on = i === i0; return {l:c.l + ' · ' + c.n, on:() => this.setState(x => ({colSel:Object.assign({}, x.colSel, {[key]:i})})), bg:on ? '#2B1459' : '#fff', c:on ? '#fff' : '#17152A', bd:on ? '#2B1459' : '#E8E4EF'}; })};
  }

  fmtT(n) { return 'TZS ' + Math.round(n).toLocaleString('en-US'); }
  // Short money for tiles and lists: TZS 134.1M, TZS 1.35B (full figures stay in tables and documents).
  fmtM(v) { return this.fmtC((+v || 0) * 1e6); }
  fmtC(n) { const a = Math.abs(+n || 0), s = n < 0 ? '−' : ''; if (a >= 1e9) return 'TZS ' + s + (a / 1e9).toFixed(2).replace(/\.?0+$/, '') + 'B'; if (a >= 1e6) return 'TZS ' + s + (a / 1e6).toFixed(1) + 'M'; return 'TZS ' + s + Math.round(a).toLocaleString('en-US'); }
  now() { return new Date().toTimeString().slice(0,5); }
  av(k) { const p = (this.people && this.people[k]) || this.PPL[k] || [String(k || '—'),'#6E6A7C']; return {i:k,n:p[0],c:p[1],first:p[0].split(' ')[0],ph:((this.state && this.state.photos) || {})[k] || ''}; }
  // A profile picture: shrunk to 160×160 in the browser before it is saved.
  async setPhoto(k, file) {
    if (!k) return 'No person';
    if (k !== this.me().k && !this.isAdmin() && this.state.db) return 'Only the person or an administrator can change this photo';
    if (!file || !/^image\//.test(file.type)) return 'Choose a photo (JPG or PNG)';
    try {
      const url = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
      const c = document.createElement('canvas'), n = 160, sz = Math.min(img.width, img.height); c.width = c.height = n;
      c.getContext('2d').drawImage(img, (img.width - sz) / 2, (img.height - sz) / 2, sz, sz, 0, 0, n, n);
      const small = c.toDataURL('image/jpeg', 0.82);
      this.setState(x => ({ photos: Object.assign({}, x.photos || {}, { [k]: small }) }));
      this.toast('Photo saved · ' + this.av(k).n);
      return '';
    } catch (e) { return 'Could not read that photo'; }
  }
  proj(id) { return this.state.projects.find(p => p.id === id) || {id:'',name:'General',client:'Company'}; }
  tone(t) { return ({amber:['#FBF1DD','#8A6414'],purple:['#EFE8FA','#5A2FA8'],green:['#E6F4EC','#1F7549'],blue:['#E9EFFA','#3559A8'],dark:['#EDE8F6','#2B1459'],red:['#FBEDEE','#B23A46']})[t] || ['#F4F1FA','#2B1459']; }
  // Pages a portal may open: parked sections and (outside Management, the GM and Finance) the company dashboard send people to their own home.
  allowedPage(role, page) {
    const home = (this.ROLES[role] || ROLES.ceo).home;
    // The old Petty cash page is the Float page now.
    if (page === 'petty') page = 'float';
    if (!page || PARKED.includes(page) || (this.state && this.isOff(page))) return home;
    if (page === 'dashboard' && !['ceo','gm','finance','pa'].includes(role)) return home;
    if (page === 'crm') return 'clients';
    // Tasks and the daily to-do are one page: My work.
    if (page === 'tasks') return 'today';
    if (page === 'payroll' && !['ceo','gm'].includes(role)) return 'payslips';
    if (page === 'team' && !['ceo','gm'].includes(role)) return home;
    if (page === 'attendance' && !['ceo','gm','pa','reception'].includes(role)) return home;
    // My check-in is open to every role.
    if (page === 'checkin') return page;
    if (page === 'briefing' && this.state && !this.canBriefing()) return home;
    // Finance tools: Float for Management and Finance; the rest also for the GM.
    if (page === 'finance' && !['ceo','gm','finance'].includes(role)) return home;
    // Separate finance pages belong to the Finance portal; Management and the GM use the tabs on Finance.
    if (['invoices','cashbook','freports','float','petty','receipts'].includes(page) && role !== 'finance') return ['ceo','gm'].includes(role) ? 'finance' : home;
    return page;
  }
  // Opens a finance tool: its own page in the Finance portal, a tab on Finance for Management and the GM.
  finGo(tab, extra) {
    if ((this.state.role || 'ceo') === 'finance') this.go({ invoices: 'invoices', cash: 'cashbook', reports: 'freports', float: 'float', petty: 'float' }[tab] || 'finance', extra);
    else this.go('finance', Object.assign({ finTab: tab }, extra || {}));
  }
  go(page, extra) {
    page = this.allowedPage(this.state.role || 'ceo', page);
    const s = this.state, x = extra || {}, same = page === s.page && (!x.projectId || x.projectId === s.projectId);
    this.setState(Object.assign({page,menu:false,drawer:false,cmd:false,more:false,tip:-1,navDir:this.isTab(page) ? 'tab' : 'push'}, x));
    if (!same || (x.jobId && x.jobId !== s.jobId)) this.pushHistory({page, projectId:x.projectId || s.projectId, jobId:x.jobId || s.jobId});
    try { window.scrollTo(0,0); } catch (e) {}
  }
  // ---- Native-style navigation: browser/phone back moves through screens and closes sheets.
  isTab(page) { const r = this.state.role || 'ceo'; return page === this.ROLES[r].home || (this.TABS[r] || []).some(t => t[0] === page); }
  pushHistory(entry) {
    if (this.state.embed || typeof history === 'undefined') return;
    this._depth = (this._depth || 0) + 1;
    try { history.pushState(Object.assign({tm:1, depth:this._depth}, entry), ''); } catch (e) {}
  }
  // Sheets count as overlays too: on a phone the back button closes them instead of leaving the page.
  overlayOpen(s) { return !!(s.modal || s.more || s.menu || s.ai || s.cmd || s.floatSheet || s.paySheet); }
  onPopState(e) {
    if (this._ignorePop) { this._ignorePop = false; return; }
    const s = this.state, st = e.state || {};
    this._depth = st.depth || 0;
    if (this.overlayOpen(s)) {
      // A half-filled expense is not thrown away without asking; if they keep it, the sheet stays open.
      if (s.floatSheet && this._floatDirty && !this.confirm('Discard this expense? What you typed is not saved.')) { this.pushHistory({page:s.page, projectId:s.projectId, overlay:true}); return; }
      this._floatDirty = false;
      this._closingByBack = true; this.setState({modal:null, more:false, menu:false, ai:false, cmd:false, floatSheet:null, paySheet:null}); return;
    }
    if (st.page && s.auth) {
      this.setState({page:st.page, projectId:st.projectId || s.projectId, jobId:st.jobId || s.jobId, navDir:'back', tip:-1});
      try { window.scrollTo(0,0); } catch (err) {}
    }
  }
  goBack() {
    if (!this.state.embed && (this._depth || 0) > 0) { try { history.back(); return; } catch (e) {} }
    this.setState({navDir:'back'});
    this.go(this.ROLES[this.state.role || 'ceo'].home);
    this.setState({navDir:'back'});
  }
  // Pull to refresh: reloads shared data from the database (demo data is already current).
  async refresh() {
    if (!this.sync || !this.state.auth) { await new Promise(r => setTimeout(r, 600)); this.toast('Up to date'); return; }
    this.sync.flush();
    await this.sync.queue;
    const n = this.sync.waiting();
    if (n) { this.toast('No connection · ' + n + (n === 1 ? ' change is' : ' changes are') + ' kept on this phone and will be saved automatically'); return; }
    try { this.applyRemote(await withTimeout(this.sync.load(this.seed()), 20000)); this.toast('Up to date'); } catch (err) { console.error(err); this.toast(OFFLINE); }
  }
  haptic(ms) { try { if (this.state.w < 700 && navigator.vibrate) navigator.vibrate(ms || 8); } catch (e) {} }
  asRole(r, page, extra) { return () => { if (this.state.db && this.account && !this.account.isAdmin && r !== this.account.role) { this.setState({menu:false, more:false}); this.toast('Your account uses the ' + this.ROLES[this.account.role].label + ' portal'); return; } this.setState(Object.assign({role:r, menu:false, drawer:false, more:false, page:page || this.ROLES[r].home, tip:-1, taskFilter:r === 'staff' ? 'mine' : 'all'}, extra || {})); try { window.scrollTo(0,0); } catch (e) {} }; }
  // 'request:REQ-0001' opens that request on the Requests page, selected and scrolled into view.
  goTarget(g) { if (g && g.indexOf('request:') === 0) this.openReq(g.slice(8)); else if (g && g.indexOf('project:') === 0) this.go('project',{projectId:g.slice(8)}); else if (g && g.indexOf('memo:') === 0) this.openMemo(g.slice(5)); else this.go(g || 'dashboard'); }
  openReq(id) { this.go('requests', {reqSel:id, reqFilter:'all', reqFocus:id}); }
  toast(t) { this.haptic(10); const id = Date.now() + Math.random(); this.setState(s => ({toasts:[...s.toasts,{id,t}]})); setTimeout(() => this.setState(s => ({toasts:s.toasts.filter(x => x.id !== id)})), 3200); }
  notify(n) {
    // The PA sees everything that reaches Management (except salaries), to follow it up.
    const mg = this.ROLES.ceo && this.ROLES.ceo.k, pa = this.ROLES.pa && this.ROLES.pa.k;
    const copy = n.to && n.to === mg && pa && pa !== mg && pa !== this.me().k && n.go !== 'payroll' ? Object.assign({}, n, { to: pa, t: 'Management · ' + n.t }) : null;
    this.setState(s => ({notes:[Object.assign({id:Date.now()+Math.random(),read:false,time:this.now()}, n), ...(copy ? [Object.assign({id:Date.now()+Math.random()+1,read:false,time:this.now()}, copy)] : []), ...s.notes]}));
    this.queueOutside(n);
    this.pushTo(n); if (copy) this.pushTo(copy);
  }
  // A phone pop-up for the person the alert is for (live system only; push-send looks up their subscribed phones).
  pushTo(n) {
    if (!this.state.db || !supabase || !supabase.functions || !n.to || n.to === this.me().k) return;
    supabase.functions.invoke('push-send', { body: { to: n.to, title: n.t, body: n.s || '', url: '/office?go=' + encodeURIComponent(n.go || 'dashboard') } }).catch(() => {});
  }
  // Alerts that should reach people outside the system (WhatsApp, SMS, email) go to an outbox.
  // A server function sends them once the gateway keys are set; until then each one can be sent by hand.
  alertKind(n) { const g = n.go || ''; return g === 'clients' ? 'clients' : g === 'requests' || g.indexOf('request:') === 0 ? 'approvals' : g === 'finance' ? 'payments' : /design/i.test(n.t || '') ? 'designs' : g === 'today' || g === 'tasks' ? 'tasks' : 'other'; }
  queueOutside(n) {
    const c = this.state.company || {}, N = Object.assign({ wa: true, sms: false, email: false, events: { clients: true, approvals: true, designs: true, payments: true, tasks: false } }, c.notify || {});
    const phone = (c.phones || {})[n.to], kind = this.alertKind(n);
    if (!n.to || !phone || !(N.events || {})[kind] || !(N.wa || N.sms)) return;
    const msg = { id: 'OB' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), to: n.to, phone, ch: N.wa ? 'whatsapp' : 'sms', kind, text: 'Trinity Mark 360 · ' + n.t + (n.s ? '\n' + n.s : ''), st: 'queued', at: dayKey(0) + ' ' + this.now() };
    this.setState(s => ({ outbox: [msg, ...(s.outbox || [])].slice(0, 200) }));
  }
  // `req` ties an entry to a money request, so it only shows to people who may see that request.
  log(ic, tone, t, sub, req) { this.setState(s => ({activity:[Object.assign({time:this.now(),ic,tone,t,s:sub}, req ? {req} : {}), ...s.activity].slice(0,7)})); }
  visibleActivity(s) { const S = s || this.state, reqs = S.reqs || []; return (S.activity || []).filter(e => !e.req || this.canSeeReq(reqs.find(r => r.id === e.req))); }
  smooth(pts) { let d = 'M' + pts[0][0] + ' ' + pts[0][1]; for (let i = 0; i < pts.length - 1; i++) { const p0 = pts[i-1] || pts[i], p1 = pts[i], p2 = pts[i+1], p3 = pts[i+2] || p2; d += ' C' + (p1[0]+(p2[0]-p0[0])/6).toFixed(1) + ' ' + (p1[1]+(p2[1]-p0[1])/6).toFixed(1) + ' ' + (p2[0]-(p3[0]-p1[0])/6).toFixed(1) + ' ' + (p2[1]-(p3[1]-p1[1])/6).toFixed(1) + ' ' + p2[0].toFixed(1) + ' ' + p2[1].toFixed(1); } return d; }
  spark(vals) { const mn = Math.min(...vals), mx = Math.max(...vals), r = mx - mn || 1; const pts = vals.map((v,i) => [3 + i*(84/(vals.length-1)), 27 - (v-mn)/r*22]); const l = this.smooth(pts); return {l, f:l + ' L87 30 L3 30 Z'}; }

  openModal(act, preset) {
    // Invoices open the full invoice editor (works on the phone too).
    // Request money opens the project request straight away; a small switch at the top changes the kind.
    if (act === 'req') { act = 'reqProject'; preset = Object.assign({}, preset || {}); delete preset.type; }
    if (act === 'invoice') { if (!this.canInvoice()) { this.toast('Invoices are created by Management, the GM and Finance'); return; } this.finGo('invoices', {invEdit:'new'}); return; }
    const PO = this.state.projects.filter(p => p.st !== 'done').map(p => ({v:p.id,l:p.client + ' · ' + p.name}));
    const PP = Object.keys(this.PPL).map(k => ({v:k,l:this.PPL[k][0]}));
    const O = a => a.map(x => ({v:x,l:x}));
    // Details of a new client, shown when “+ New client” is chosen.
    const NC = [{k:'nc_n',l:'New client · company name',ph:'e.g. Azam Media Ltd',req:1},{k:'nc_contact',l:'Contact person',ph:'Name'},{k:'nc_phone',l:'Phone',ph:'+255 7xx xxx xxx'},{k:'nc_email',l:'Email',ph:'name@company.co.tz'},{k:'nc_tin',l:'TIN',ph:'100-000-000'},{k:'nc_vrn',l:'VRN',ph:'10-000000-X'},{k:'nc_box',l:'P.O. Box',ph:'e.g. P.O. Box 268'},{k:'nc_city',l:'City',ph:'Dar es Salaam'}].map(x => Object.assign(x, {when:fm => fm.client === NEW_CLIENT}));
    const CLIENTS = [{v:NEW_CLIENT,l:'+ New client'}, ...(this.state.customers || []).map(c => ({v:c.n,l:c.n}))];
    const defs = {
      past:{title:'Add past job',sub:'For a job that is already finished. It is saved as Completed, and Finance can invoice it straight away.',submit:'Save past job',fields:[{k:'client',l:'Client',opts:CLIENTS,req:1,kind:'pick'}, ...NC, {k:'name',l:'Job name',ph:'e.g. Branch opening, Nyanzaga',req:1},{k:'doneOn',l:'Date the job was done',type:'date',req:1},{k:'venue',l:'Venue',ph:'e.g. Mlimani City Hall'},{k:'poNo',l:'PO number',ph:'e.g. 4500076716'},{k:'poDate',l:'PO date',type:'date'},{k:'vendor',l:'Vendor number',ph:'Our number at the client'},{k:'file',l:'PO file (PDF or photo)',type:'file',accept:'.pdf,image/*'},{k:'val',l:'Agreed value (TZS)',type:'number'}]},
      task:{title:'New task',sub:'Every task is linked to a project, an owner and a deadline. The person is notified.',submit:'Create task',fields:[{k:'t',l:'Task',ph:'e.g. Print 500 flyers',req:1},{k:'p',l:'Project',opts:PO},{k:'who',l:'Assign to',opts:this.assignable().map(k => ({v:k, l:this.av(k).n}))},{k:'due',l:'Deadline',ph:'e.g. Fri 25'},{k:'pri',l:'Priority',opts:[{v:'high',l:'High'},{v:'med',l:'Medium'},{v:'low',l:'Low'}]}]},
      req:{title:'Request money',sub:'Choose the kind of request.',submit:'Continue',fields:[{k:'type',l:'Type of request',opts:[{v:'project',l:'Project request'},{v:'internal',l:'Internal office request'},{v:'emergency',l:'Emergency request'},...((this.state.role || 'ceo') === 'ceo' ? [{v:'management',l:'Management request'}] : [])]}]},
      work:{title:'New work',sub:'Record work that came in and choose who in Client Service follows it up. They are notified.',submit:'Create lead',fields:[{k:'c',l:'Client',ph:'Company name',req:1},{k:'t',l:'What do they need?',ph:'e.g. Roadshow in 6 regions',req:1},{k:'owner',l:'Follow-up by',opts:(this.isTop() || this.isManagerOf('clientservice') ? this.teamOf('clientservice') : [this.me().k]).map(k => ({v:k,l:this.av(k).n}))},{k:'src',l:'Came in by',opts:O(SOURCES)},{k:'v',l:'Estimated value (TZS M)',type:'number',ph:'e.g. 80'},{k:'venue',l:'Venue',ph:'e.g. Serena Hotel, Dar es Salaam'},{k:'setupDate',l:'Setup date',type:'date'},{k:'pax',l:'Pax (number of guests)',im:'numeric',ph:'e.g. 250'},{k:'contact',l:'Contact person',ph:'Name and phone'},{k:'note',l:'Notes',ph:'What was asked, deadlines, budget'}]},
      customer:{title:'Add client',sub:'Everything an invoice needs about the client. The PO number, PO date and vendor number come later, per project.',submit:'Add client',wide:true,fields:[{k:'n',l:'Company name',ph:'e.g. CRDB Bank PLC',req:1},{k:'contact',l:'Contact person',ph:'Name'},{k:'title',l:'Contact title',ph:'e.g. Head of Marketing'},{k:'phone',l:'Phone',ph:'+255 7xx xxx xxx'},{k:'email',l:'Email',ph:'name@company.co.tz'},{k:'tin',l:'TIN',ph:'100-000-000'},{k:'vrn',l:'VRN',ph:'10-000000-X'},{k:'address',l:'Physical address',ph:'Street, building, area'},{k:'box',l:'P.O. Box',ph:'e.g. P.O. Box 268'},{k:'city',l:'City',ph:'Dar es Salaam'},{k:'owner',l:'Account owner',opts:this.teamOf('clientservice').map(k => ({v:k,l:this.av(k).n}))}]},
      leadEdit:{title:'Edit lead',sub:'Fix the client name, what they need, the estimated value, the event details or the contact. The change is noted on the lead.',submit:'Save changes',fields:[{k:'c',l:'Client',ph:'Company name',req:1},{k:'t',l:'What do they need?',ph:'e.g. Roadshow in 6 regions',req:1},{k:'v',l:'Estimated value (TZS M)',ph:'e.g. 80'},{k:'venue',l:'Venue',ph:'e.g. Serena Hotel, Dar es Salaam'},{k:'setupDate',l:'Setup date',type:'date'},{k:'pax',l:'Pax (number of guests)',im:'numeric',ph:'e.g. 250'},{k:'contact',l:'Contact person',ph:'Name and phone'},{k:'src',l:'Came in by',opts:O(SOURCES)}]},
      brief:{title:'Send brief to Creative',sub:'The Creative lead receives it and assigns a designer. You are told when artwork goes to the client.',submit:'Send brief',fields:[{k:'t',l:'What is needed',ph:'e.g. Stage backdrop and 3 roll-up banners',req:1},{k:'p',l:'Project',opts:PO},{k:'place',l:'For',opts:O(['Indoor event','Outdoor event','Print','Digital'])},{k:'note',l:'Brief memo',ph:'Theme, sizes, client wishes, deadlines'},{k:'due',l:'Needed by',ph:'e.g. Fri 21'}]},
      reqProject:{title:'Project request',sub:'Goes to GM → Finance → Management → Finance pays.',submit:'Submit request',fields:[{k:'items',l:'Items',type:'items',ph:'300000',req:1},{k:'cat',l:'Category',opts:O(['Team','Operations','Supplies'])},{k:'p',l:'Project',opts:PO},{k:'purpose',l:'Purpose',ph:'What is the money for?',req:1},{k:'need',l:'Needed by',ph:'e.g. Friday'},...this.payFields()]},
      reqInternal:{title:'Internal office request',sub:'Goes to GM → Finance → Management → Finance pays.',submit:'Submit request',fields:[{k:'cat',l:'Category',opts:O(INTERNAL_CATS),req:1},{k:'title',l:'Title',ph:'e.g. Office internet, May',req:1},{k:'items',l:'Items',type:'items',ph:'150000',req:1},{k:'purpose',l:'Purpose',ph:'What is it for and why?',req:1},{k:'need',l:'Needed by',ph:'e.g. Friday'},...(this.fl().allocs.some(a => a.to.indexOf('office:') === 0) ? [{k:'alloc',l:'From the office float',opts:this.fl().allocs.filter(a => a.to.indexOf('office:') === 0).map(a => ({v:a.to,l:a.to.slice(7) + ' · ' + this.fmtT(this.allocUse(a).left) + ' left'}))}] : []),...this.payFields()]},
      reqEmergency:{title:'Emergency request',sub:'Goes to GM → Management → Finance pays. Use only when it cannot wait.',submit:'Submit emergency',fields:[{k:'title',l:'Title',ph:'e.g. Generator repair on site',req:1},{k:'items',l:'Items',type:'items',ph:'250000',req:1},{k:'p',l:'Project',opts:[{v:'',l:'Not for a project'}, ...PO]},{k:'purpose',l:'What happened, and what is it for?',ph:'Explain the emergency',req:1},...this.payFields()]},
      reqMgmt:{title:'Management request',sub:'Finance checks, then pays.',submit:'Submit request',fields:[{k:'title',l:'Title',ph:'e.g. Client meeting expenses',req:1},{k:'items',l:'Items',type:'items',ph:'500000',req:1},{k:'purpose',l:'Purpose',ph:'What is it for?',req:1},...this.payFields()]},
      lead:{title:'New lead',sub:'Leads move Lead → Qualified → Proposal → Negotiation → Won.',submit:'Add lead',fields:[{k:'c',l:'Client',ph:'Company name',req:1},{k:'t',l:'Opportunity',ph:'e.g. Product launch event',req:1},{k:'v',l:'Estimated value (TZS M)',type:'number',ph:'80'},{k:'src',l:'Source',opts:O(['Website','Referral','Tender','Existing client','Walk-in'])}]},
      project:{title:'New project',sub:'Starts at the brief. Operations sets the Project Manager, budget and value later. A new client? Choose “+ New client” and add their details here.',submit:'Create project',fields:[{k:'client',l:'Client',opts:[{v:NEW_CLIENT,l:'+ New client'}, ...(this.state.customers || []).map(c => ({v:c.n,l:c.n}))],req:1,kind:'pick'},
        ...NC,{k:'name',l:'Project name',ph:'e.g. Brand activation',req:1},{k:'due',l:'Deadline',ph:'e.g. 30 Oct'},{k:'venue',l:'Venue',ph:'e.g. Mlimani City Hall'},{k:'setupDate',l:'Setup date',type:'date'},{k:'pax',l:'Pax (number of people)',type:'number',ph:'e.g. 250'}]},
      issue:{title:'Issue stock',sub:'',submit:'Issue from store',fields:[{k:'q',l:'Quantity',type:'number',ph:'1',req:1},{k:'p',l:'For project',opts:PO},{k:'who',l:'Collected by',opts:PP}]},
      receive:{title:'Receive stock',sub:'',submit:'Receive into store',fields:[{k:'q',l:'Quantity received',type:'number',ph:'10',req:1},{k:'sup',l:'Supplier',ph:'e.g. Chapa Supplies'}]},
      invoice:{title:'New invoice',sub:'Saved as a draft until you send it.',submit:'Create invoice',fields:[{k:'p',l:'Project',opts:PO},{k:'v',l:'Amount (TZS M)',type:'number',ph:'25',req:1},{k:'due',l:'Due date',ph:'e.g. 15 Oct'}]},
      proposal:{title:'New proposal',sub:'Starts as a draft, then goes to internal review.',submit:'Create draft',fields:[{k:'c',l:'Client',ph:'Client name',req:1},{k:'t',l:'Service / scope',ph:'e.g. Product launch activation',req:1},{k:'v',l:'Value (TZS M)',type:'number',ph:'80'},{k:'valid',l:'Valid until',ph:'e.g. 30 Oct'},{k:'own',l:'Owner',opts:PP}]},
      job:{title:'New production job',sub:'Moves Brief → Design → Approval → Production → QC → Packaging → Delivery.',submit:'Create job',fields:[{k:'t',l:'Job',ph:'e.g. Roll-up banners × 10',req:1},{k:'p',l:'Project',opts:PO},{k:'mat',l:'Materials',ph:'e.g. PET film, roll-up stands'},{k:'qty',l:'Quantity',type:'number',ph:'10'},{k:'due',l:'Deadline',ph:'e.g. Fri 25'},{k:'who',l:'Assigned to',opts:PP}]},
      trip:{title:'Schedule trip',sub:'Every trip is linked to a project.',submit:'Schedule trip',fields:[{k:'what',l:'Load',ph:'e.g. 4 gazebo tents',req:1},{k:'p',l:'Project',opts:PO},{k:'to',l:'Destination',ph:'e.g. Arusha',req:1},{k:'veh',l:'Vehicle',opts:O(['T 482 DXY','T 119 DKL','T 733 DGH'])},{k:'drv',l:'Driver',opts:O(['Amani Juma','Hassan Rajab'])},{k:'date',l:'Date & time',ph:'e.g. Fri 25 · 06:00'}]},
      doc:{title:'Upload document',sub:'Stored against a project, with permissions.',submit:'Upload',fields:[{k:'file',l:'File',type:'file'},{k:'n',l:'File name',ph:'e.g. Signed contract.pdf',req:1},{k:'type',l:'Type',opts:O(['Contract','Proposal','Quotation','Invoice','Receipt','Design','Brief','Report','Client approval','Purchase'])},{k:'p',l:'Project',opts:PO}]},
      item:{title:'New stock item',sub:'Adds the item to the store. The opening quantity is recorded in the stock ledger.',submit:'Add item',fields:[{k:'n',l:'Item name',ph:'e.g. Vinyl 1.37m gloss',req:1},{k:'sku',l:'Code (SKU)',ph:'e.g. VNL-137G',req:1},{k:'cat',l:'Category',opts:O(['Print media','Consumables','Apparel','Display','Boards','Equipment','Stationery','Other'])},{k:'u',l:'Unit',ph:'e.g. rolls, pcs, L',req:1},{k:'q0',l:'Opening quantity',type:'number',ph:'0'},{k:'min',l:'Reorder at (minimum)',type:'number',ph:'5'},{k:'cost',l:'Unit cost (TZS)',type:'number',ph:'185000'},{k:'loc',l:'Bin / location',ph:'e.g. A-02'}]},
      srq:{title:'Request from store',sub:'The storekeeper issues it and charges it to the project.',submit:'Send to store',fields:[{k:'sku',l:'Item',opts:this.state.stock.map(i => ({v:i.sku,l:i.n + ' · ' + i.q + ' ' + i.u + ' in store'}))},{k:'q',l:'Quantity',type:'number',ph:'1',req:1},{k:'p',l:'For project',opts:[{v:'',l:'General use'}].concat(PO)},{k:'purpose',l:'Purpose',ph:'e.g. Sample prints for client'}]},
      meet:{title:'Schedule meeting',sub:'Participants get a reminder. Actions become tasks.',submit:'Schedule',fields:[{k:'n',l:'Title',ph:'e.g. Production review',req:1},{k:'d',l:'Day',opts:O(['Mon 21','Tue 22','Wed 23','Thu 24','Fri 25','Sat 26'])},{k:'t',l:'Time',ph:'e.g. 10:00'},{k:'k',l:'Type',opts:[{v:'meet',l:'Internal meeting'},{v:'client',l:'Client meeting'},{v:'proj',l:'Project'}]}]},
      proc:{title:'Purchase request',sub:'Request → Approved → Delivered. The store then receives it.',submit:'Submit purchase request',fields:[{k:'t',l:'Item',ph:'e.g. Vinyl rolls × 10',req:1},{k:'p',l:'Project',opts:PO},{k:'v',l:'Estimated cost (TZS M)',type:'number',ph:'1.5'}]}
    };
    const m = Object.assign({act}, defs[act], preset && preset._meta ? preset._meta : {});
    const isReq = /^req(Project|Internal|Emergency|Mgmt)$/.test(act);
    if (isReq) m.typeSwitch = [{v:'reqProject',l:'Project'},{v:'reqInternal',l:'Office'},{v:'reqEmergency',l:'Emergency'},...((this.state.role || 'ceo') === 'ceo' ? [{v:'reqMgmt',l:'Management'}] : [])];
    const form = {}; m.fields.forEach(f => { form[f.k] = f.type === 'items' ? [{d:'', qty:'1', price:''}] : f.opts ? f.opts[0].v : ''; });
    // Money requests: the project is searched and chosen on purpose (no silent first project).
    if (isReq && 'p' in form) form.p = '';
    // Paid to the person asking unless they change it: their name (and phone, when known), by M-Pesa.
    if (isReq) { const me = this.me(), ph = ((this.state.company || {}).phones || {})[me.k] || ((this.state.staff || []).find(p => p.k === me.k) || {}).phone || ''; Object.assign(form, {payBy:'M-Pesa', payName:me.n, payNo:ph}); }
    Object.assign(form, preset || {}); delete form._meta;
    // New project: the client is chosen on purpose (no silent default); with no clients yet it starts on "+ New client".
    if ((act === 'project' || act === 'past') && !(preset && preset.client)) form.client = (this.state.customers || []).length ? '' : NEW_CLIENT;
    this.setState({modal:m, form, modalErr:'', cmd:false, menu:false});
  }
  // Changes the kind of money request without losing what was typed (items, purpose, payment details…).
  switchReqType(act) {
    const s = this.state; if (!s.modal || s.modal.act === act) return;
    const keep = {}; ['items','purpose','title','need','p','who','payBy','payName','payNo','payBank'].forEach(k => { if (s.form && s.form[k] !== undefined) keep[k] = s.form[k]; });
    if (act === 'reqMgmt' || act === 'reqInternal') delete keep.p;
    this.openModal(act, keep);
  }
  submitModal() {
    const s = this.state, m = s.modal, f = s.form;
    for (const fd of m.fields) {
      if (fd.type === 'file' || (fd.when && !fd.when(f))) continue;
      if (fd.type === 'items') { const e = this.reqItems(f[fd.k], f.purpose).error; if (e) { this.setState({modalErr:e}); return; } continue; }
      const val = String(f[fd.k] == null ? '' : f[fd.k]).trim();
      if (fd.req && !val) { this.setState({modalErr:fd.l + ' is required.'}); return; }
      if (fd.type === 'number' && val && !(+val > 0)) { this.setState({modalErr:fd.l + ' must be a number above 0.'}); return; }
    }
    if (m.act === 'issue') { const item = s.stock.find(i => i.sku === f.sku); if (item && +f.q > item.q) { this.setState({modalErr:'Only ' + item.q + ' ' + item.u + ' in store.'}); return; } }
    if ((m.act === 'doc' || m.act === 'past') && f._uploading) { this.setState({modalErr:'Please wait for the file to finish uploading.'}); return; }
    const P = this.proj(f.p);
    if (m.act === 'task') this.createTask(f);
    if (m.act === 'brief') this.createBrief(f);
    if (m.act === 'work') { const id = this.newWork(f); if (typeof id !== 'string' || id[0] !== 'L') { this.setState({modalErr:id}); return; } }
    if (m.act === 'customer' && f.id) { const e = this.updateCustomer(f); if (e) { this.setState({modalErr:e}); return; } }
    else if (m.act === 'customer') this.addCustomer(f);
    if (m.act === 'leadEdit') { const e = this.updateLead(f); if (e) { this.setState({modalErr:e}); return; } }
    if (m.act === 'req') { const next = {project:'reqProject', internal:'reqInternal', emergency:'reqEmergency', management:'reqMgmt'}[f.type] || 'reqProject'; const keep = Object.assign({who:f.who}, f.p ? {p:f.p} : {}); this.setState({modal:null}); setTimeout(() => this.openModal(next, keep), 0); return; }
    if (/^req(Project|Internal|Emergency|Mgmt)$/.test(m.act)) { const pi = this.payInfo(f); if (pi.error) { this.setState({modalErr:pi.error}); return; } }
    if (/^req(Project|Internal|Emergency|Mgmt)$/.test(m.act)) this.createRequest(Object.assign({}, f, {type:{reqProject:'project', reqInternal:'internal', reqEmergency:'emergency', reqMgmt:'management'}[m.act]}));
    if (m.act === 'lead') { this.setState(x => ({leads:[{id:'L'+Date.now(),c:f.c,t:f.t,v:+f.v||0,s:0,src:f.src}, ...x.leads]})); this.toast('Lead added · ' + f.c); this.log('users','blue','New lead · ' + f.c, f.t); }
    // A past job: checked and saved first, so a mistake never leaves a new client behind on its own.
    if (m.act === 'past') {
      const isNew = f.client === NEW_CLIENT, n = String(isNew ? f.nc_n || '' : f.client || '').trim(), have = (s.customers || []).find(c => c.n.toLowerCase() === n.toLowerCase());
      const r = this.addPastJob(Object.assign({}, f, {client: have ? have.n : n}), f._file || null);
      if (r.error) { this.setState({modalErr:r.error}); return; }
      if (isNew && !have) this.addCustomer({ n, contact:f.nc_contact, phone:f.nc_phone, email:f.nc_email, tin:f.nc_tin, vrn:f.nc_vrn, box:f.nc_box, city:f.nc_city, owner:this.me().k });
      this.setState({modal:null, projFilter:'done'}); return;
    }
    // A new client typed in the New project form is added to the clients first (or reused if the name exists).
    if (m.act === 'project' && f.client === NEW_CLIENT) {
      const n = String(f.nc_n || '').trim(), have = (s.customers || []).find(c => c.n.toLowerCase() === n.toLowerCase());
      if (!have) this.addCustomer({ n, contact:f.nc_contact, phone:f.nc_phone, email:f.nc_email, tin:f.nc_tin, vrn:f.nc_vrn, box:f.nc_box, city:f.nc_city, owner:this.me().k });
      const id = this.newProject(Object.assign({}, f, { client: have ? have.n : n }));
      if (typeof id === 'string' && id.indexOf('PRJ') === 0) { this.setState({modal:null}); setTimeout(() => this.go('project',{projectId:id}), 50); return; }
      this.setState({modalErr:id}); return;
    }
    if (m.act === 'project') { const id = this.newProject(f); if (typeof id === 'string' && id.indexOf('PRJ') === 0) setTimeout(() => this.go('project',{projectId:id}), 50); }
    if (m.act === 'issue') { const q = Math.max(0, +f.q || 0); this.setState(this.stockChange([{sku:f.sku, qty:-q, type:'issue'}], 'Direct issue · ' + this.av(f.who).n, f.p, '')); this.toast('Issued ' + q + ' ' + f.u + ' of ' + f.n + ' to ' + P.client); this.log('package','dark','Store issued ' + q + ' ' + f.u + ' · ' + f.n, P.name + ' · ' + this.av(f.who).first); }
    if (m.act === 'receive') { const q = Math.max(0, +f.q || 0); this.setState(this.stockChange([{sku:f.sku, qty:q, type:'receipt'}], 'Received' + (f.sup ? ' · ' + f.sup : ''), '', '')); this.toast('Received ' + q + ' ' + f.u + ' · ' + f.n); this.log('package','green','Stock received · ' + f.n, q + ' ' + f.u + (f.sup ? ' from ' + f.sup : '')); }
    if (m.act === 'invoice') { const id = this.nextId('INV', s.invoices); this.setState(x => ({invoices:[{id,c:P.client,p:f.p,v:+f.v||0,st:'draft',due:f.due||'—'}, ...x.invoices]})); this.toast('Invoice ' + id + ' saved as draft'); }
    if (m.act === 'proc') { const id = this.nextId('PR', s.proc); this.setState(x => ({proc:[{id,t:f.t,p:f.p,v:+f.v||0,s:0,sup:'—'}, ...x.proc]})); this.toast('Purchase request ' + id + ' submitted'); }
    if (m.act === 'proposal') { const id = this.nextId('PRO', s.proposals); this.setState(x => ({proposals:[{id,c:f.c,t:f.t,v:+f.v||0,s:0,own:f.own,valid:f.valid||'30 days'}, ...x.proposals]})); this.toast('Proposal ' + id + ' saved as draft'); this.log('clipboard','purple','Proposal drafted · ' + f.c, f.t); }
    if (m.act === 'job') { const id = this.nextId('JOB', s.jobs); this.setState(x => ({jobs:[{id,t:f.t,p:f.p,mat:f.mat||'—',qty:+f.qty||1,s:0,due:f.due||'TBC',who:f.who,cost:0,waste:0}, ...x.jobs]})); this.toast('Production job ' + id + ' created'); this.log('printer','purple','Production job created · ' + f.t, P.client); }
    if (m.act === 'trip') { const id = this.nextId('TRP', s.trips); this.setState(x => ({trips:[{id,what:f.what,p:f.p,to:f.to,veh:f.veh,drv:f.drv,s:0,date:f.date||'TBC'}, ...x.trips]})); this.toast('Trip ' + id + ' scheduled · ' + f.to); this.log('truck','dark','Trip scheduled to ' + f.to, f.what + ' · ' + f.veh); }
    if (m.act === 'doc') { const fl = f._file || {}; this.setState(x => ({docs:[{id:Date.now(),n:f.n,type:f.type,p:f.p,by:this.me().k,d:'Today',sz:fl.size ? this.fmtSize(fl.size) : '—',url:fl.url || '',path:fl.path || '',mime:fl.mime || ''}, ...x.docs]})); this.toast('Uploaded · ' + f.n); this.log('paperclip','blue','Document uploaded · ' + f.type, f.n); }
    if (m.act === 'item') {
      const sku = String(f.sku).trim().toUpperCase();
      if (s.stock.some(i => i.sku === sku)) { this.setState({modalErr:'An item with code ' + sku + ' already exists.'}); return; }
      const q0 = Math.max(0, Math.round(+f.q0 || 0));
      this.setState(x => ({stock:[...x.stock, {sku, n:String(f.n).trim(), cat:f.cat, q:0, min:Math.max(0, Math.round(+f.min || 0)), u:String(f.u).trim(), loc:String(f.loc || '').trim() || '—', cost:Math.max(0, +f.cost || 0)}]}));
      if (q0) this.setState(this.stockChange([{sku, qty:q0, type:'receipt'}], 'Opening stock', '', ''));
      this.toast(String(f.n).trim() + ' added to the store');
      this.setState({modal:null}); return;
    }
    if (m.act === 'srq') { this.newRequisition(f); this.setState({modal:null}); return; }
    if (m.act === 'meet') { this.setState(x => ({events:[...x.events, {id:Date.now(),d:f.d,t:f.t||'09:00',n:f.n,k:f.k}]})); this.toast('Meeting scheduled · ' + f.d + ' ' + (f.t || '09:00')); this.notify({ic:'calendar',t:'Meeting scheduled · ' + f.n,s:f.d + ' ' + (f.t || '09:00'),go:'calendar'}); }
    this.setState({modal:null});
  }
  // Who approves a request at each step of the chain (index = step).
  // Who acts at each step: the requester, the project manager, the GM, Finance (verify), Management, Finance (pay).
  // Uses whoever holds each role on the live system (the demo's named people only in the demo).
  roleKey(role, demo) { return (this.ROLES[role] && this.ROLES[role].k) || demo; }
  approverAt(r, step) { const fin = this.roleKey('finance', 'RT'); return [r.who, this.proj(r.p).pm || (this.state.workspaceLive ? this.roleKey('operations', 'MM') : 'SK'), this.roleKey('gm', 'GN'), fin, this.roleKey('ceo', 'DK'), fin][step]; }
  // A text message to a member of staff, on the live system (sent by the staff-sms function through Textify).
  smsTo(k, text) {
    if (!this.state.db || !supabase || !supabase.functions || !k || k === this.me().k) return;
    supabase.functions.invoke('staff-sms', { body: { to: k, text: 'Trinity Mark 360: ' + text } }).catch(() => {});
  }
  // Management can act at any step; Finance verifies at step 3; the PM and Operations at their own step.
  // Management can act at any position; the GM, Finance and (older requests) the Project Manager at their own.
  canAct(r) {
    if (r.st !== 'pending') return false;
    const role = this.state.role || 'ceo';
    if (role === 'pa') return false; // the PA sees every request but never approves
    return role === 'ceo' || (role === 'gm' && r.step === 2) || (role === 'finance' && r.step === 3) || (r.step === 1 && this.me().k === this.approverAt(r, 1));
  }

  canPay() { const role = this.state.role || 'ceo'; return role === 'ceo' || role === 'finance'; }
  // Privacy of money requests. Management, the GM, the PA (who follows Management's approvals) and Finance
  // see every request. Everyone else sees only their own requests (asked by them or for them) and the ones
  // waiting for their approval right now. Seeing is not acting: Finance acts only at its own steps
  // (verify at the Finance step, pay approved requests, check receipts), see canAct and canPay.
  seesAllReqs() { return ['ceo', 'gm', 'pa', 'finance'].includes(this.state.role || 'ceo'); }
  // Why this person cannot act on a request they can see ('' when they can, or it is their own).
  reqViewOnly(r) {
    if (!r || (this.state.role || 'ceo') !== 'finance') return '';
    const me = this.me().k;
    if (r.st === 'pending' && this.canAct(r)) return '';
    if (r.st === 'approved' && this.canPay()) return '';
    if (r.st === 'paid' || ((r.who === me || r.by === me) && r.st !== 'rejected')) return '';
    if (r.st === 'rejected') return 'Rejected · you can view only';
    if (r.st === 'approved') return 'Approved · waiting for Finance to pay · you can view only';
    const step = { 1: 'the Project Manager', 2: 'the GM', 3: 'Finance', 4: 'Management' }[r.step] || this.CHAIN[r.step] || 'approval';
    return 'Waiting for ' + step + ' · you can view only';
  }
  // Finance (and Management) can nudge whoever a pending request is waiting on: an in-app reminder that
  // opens the request, optionally WhatsApp too; noted on the request so everyone sees it was chased.
  reqWaitingFor(r) { return r && r.st === 'pending' ? this.approverAt(r, r.step) : null; }
  canRemindReq(r) { const k = this.reqWaitingFor(r); return !!k && k !== this.me().k && ['finance', 'ceo', 'gm', 'pa'].includes(this.state.role || 'ceo') && !this.canAct(r); }
  remindReq(id, viaWa) {
    const r = (this.state.reqs || []).find(x => x.id === id); if (!r || !this.canRemindReq(r)) return 'Nothing to remind';
    const k = this.reqWaitingFor(r), a = this.av(k), what = r.id + ' · ' + this.fmtT(r.amt) + ' · ' + this.av(r.who).n + ' · ' + this.reqWhat(r);
    this.notify({ to: k, ic: 'clock', t: 'Reminder: ' + r.id + ' is waiting for you', s: what + ' · from ' + this.me().n, go: 'request:' + r.id });
    const at = this.fToday() + ' ' + this.now();
    this.setState(x => ({ reqs: x.reqs.map(q => (q.id === id ? Object.assign({}, q, { reminders: [...(q.reminders || []), { by: this.me().k, to: k, at }] }) : q)) }));
    if (viaWa) this.waOpen(k, 'Habari ' + a.first + ', a reminder: request ' + r.id + ' (' + this.fmtT(r.amt) + ', ' + this.av(r.who).n + ') is waiting for your approval in Trinity Mark 360.');
    this.toast('Reminder sent to ' + a.first);
    return '';
  }
  // "Awaiting me": Management sees what waits at its own step, or is addressed to it (notified), at any step.
  awaitingMe(r) { return !!r && r.st === 'pending' && this.canAct(r) && ((this.state.role || 'ceo') !== 'ceo' || r.step === 4 || this.approverAt(r, r.step) === this.me().k); }
  reqWaitingOnMe(r) { return !!r && r.st === 'pending' && (this.canAct(r) || this.approverAt(r, r.step) === this.me().k); }
  canSeeReq(r) {
    if (!r) return false;
    if (this.seesAllReqs()) return true;
    const me = this.me().k;
    if (r.who === me || r.by === me || this.reqWaitingOnMe(r)) return true;
    return false;
  }
  visibleReqs(s) { return ((s || this.state).reqs || []).filter(r => this.canSeeReq(r)); }
  // Requests up to this amount need only the Project Manager and Finance (0 = every request takes all steps).
  // Project stage 1–5 (older projects stored 1–15).
  stageOf(p) { return FLOW.indexOf(this.flowOf(p)) + 1; }
  smallLimit() { const c = this.state.company || {}; return c.smallLimit == null ? 200000 : +c.smallLimit || 0; }
  isSmall(r) { const lim = this.smallLimit(); return lim > 0 && r.amt <= lim; }
  // Positions this request does not go through: by its type, and Management for small project or office requests.
  skipsFor(r) {
    const t = REQ_TYPES[r.type || 'project'] || REQ_TYPES.project, skip = t.skip.slice();
    // Management (position 4) is never skipped: nothing is approved without Management.
    return skip.filter(i => i !== 4);
  }
  // The next position after `step` that this request goes through (5 = approved, ready to pay).
  nextStep(r, step) { const skip = this.skipsFor(r); let n = step + 1; while (n < 5 && skip.includes(n)) n++; return n; }
  // Every new money request goes through here: it starts at its first approver, who is notified.
  // How the money should reach the requester: asked on every money request, shown to Finance when paying.
  payFields() { return [{k:'payBy',l:'Pay by',opts:['M-Pesa','Tigo Pesa','Airtel Money','HaloPesa','Bank','Cash'].map(x => ({v:x,l:x})),req:1},{k:'payName',l:'Name on the account / recipient',ph:'e.g. Faith Moris Daffa',req:1},{k:'payNo',l:'Phone or account number',ph:'e.g. 0754 123 456 or 0150 1234 5678'},{k:'payBank',l:'Bank (for bank transfers)',ph:'e.g. CRDB, NMB'}]; }
  payInfo(f) {
    const by = f.payBy || '', name = (f.payName || '').trim(), no = (f.payNo || '').trim(), bank = (f.payBank || '').trim();
    if (!by) return { error: 'Choose how the money should be paid' };
    if (!name) return { error: 'Enter the name on the account or of the person receiving it' };
    if (by !== 'Cash' && no.replace(/\D/g, '').length < 6) return { error: by === 'Bank' ? 'Enter the bank account number' : 'Enter the mobile money number' };
    if (by === 'Bank' && !bank) return { error: 'Enter the bank name' };
    return { pay: { by, name, no: by === 'Cash' ? '' : no, bank: by === 'Bank' ? bank : '' } };
  }
  // The items of a money request: rows of {d, qty, price} (what for, how many, price of one). Blank rows are
  // left out; with a single row the description may stay blank (it takes the purpose). The quantity is a whole
  // number from 1 (blank = 1) and the unit price whole shillings above 0. Each item is stored as
  // {d, qty, price, amt} with amt = qty × price, so everything that reads amt keeps working.
  // Rows from before quantities ({d, amt}) count as 1 × amt.
  reqItems(rows, purpose) {
    const clean = v => String(v == null ? '' : v).replace(/[,\s]/g, '');
    const list = (Array.isArray(rows) ? rows : []).map(x => {
      const price = clean(x && x.price != null && x.price !== '' ? x.price : x && x.amt);
      return {d:String((x && x.d) || '').trim(), q:clean(x && x.qty) || '1', a:price};
    }).filter(x => x.d || x.a);
    if (!list.length) return {error:'Add at least one item with an amount.'};
    for (let i = 0; i < list.length; i++) {
      const x = list[i], name = x.d ? '“' + x.d + '”' : 'item ' + (i + 1);
      if (!/^\d+$/.test(x.q) || !(+x.q >= 1)) return {error:'The quantity for ' + name + ' must be a whole number, 1 or more.'};
      if (!x.a) return {error:'Enter the unit price for ' + name + '.'};
      if (!/^\d+$/.test(x.a) || !(+x.a > 0)) return {error:'The unit price for ' + name + ' must be a whole number above 0.'};
      if (!x.d && list.length > 1) return {error:'Describe item ' + (i + 1) + ': what is the ' + this.fmtT(+x.q * +x.a) + ' for?'};
    }
    const items = list.map(x => ({d:x.d || String(purpose || '').trim(), qty:+x.q, price:+x.a, amt:+x.q * +x.a}));
    return {items, amt:items.reduce((t, x) => t + x.amt, 0)};
  }
  // The live line total of a form row (quantity × unit price).
  reqRowTotal(x) { return rowTotal(x); }
  // One stored item in the current shape (old items without a quantity are 1 × amt).
  reqItemNorm(x) {
    const amt = Math.round(+(x && x.amt) || 0), qty = Math.max(1, Math.round(+(x && x.qty) || 1));
    return {d:String((x && x.d) || ''), qty, price:x && +x.price > 0 ? Math.round(+x.price) : Math.round(amt / qty), amt};
  }
  // "24 × 1,000 = 24,000" for an item.
  reqItemCalc(x) {
    const it = this.reqItemNorm(x), n = v => Math.round(v).toLocaleString('en-US');
    return it.qty + ' × ' + n(it.price) + ' = ' + n(it.amt);
  }
  // An item in one line of text (lists, notes): "Bottled water 24 × 1,000 = TZS 24,000"; a single one: "Fuel TZS 70,000".
  reqItemText(x) {
    const it = this.reqItemNorm(x);
    return it.d + ' ' + (it.qty > 1 ? it.qty + ' × ' + Math.round(it.price).toLocaleString('en-US') + ' = ' : '') + this.fmtT(it.amt);
  }
  // The items to show on a request ([] for old requests, or one item of 1 that only repeats the purpose).
  reqItemsView(r) {
    const it = (Array.isArray(r && r.items) ? r.items : []).map(x => this.reqItemNorm(x));
    if (!it.length || (it.length === 1 && it[0].qty === 1 && (!it[0].d || it[0].d === r.purpose))) return [];
    return it.map(x => ({d:x.d, qty:x.qty, price:this.fmtT(x.price), amt:this.fmtT(x.amt), calc:this.reqItemCalc(x), text:this.reqItemText(x)}));
  }
  // The rows the requester edits before the first approval (a lone item that repeats the purpose shows blank).
  reqEditItems(r) {
    const it = (Array.isArray(r.items) && r.items.length ? r.items : [{d:'', amt:r.amt}]).map(x => this.reqItemNorm(x));
    return it.map(x => ({d:it.length === 1 && x.d === r.purpose ? '' : x.d || '', qty:String(x.qty), price:String(x.price || '')}));
  }
  createRequest(f) {
    const s = this.state, type = REQ_TYPES[f.type] ? f.type : 'project', who = f.who || this.me().k;
    const it = Array.isArray(f.items) ? this.reqItems(f.items, f.purpose) : null;
    if (it && it.error) return it.error;
    const amt = it ? it.amt : +f.amt || 0;
    const id = this.nextId('REQ', s.reqs), draft = {type, amt};
    const step = this.nextStep(draft, 0), log = [this.now()];
    for (let i = 1; i < step; i++) log.push('Not needed');
    const r = {id, type, who, at:tzDay(this.nowDate()), ...(who !== this.me().k ? {by:this.me().k} : {}), amt, ...(it ? {items:it.items} : {}), pay:(this.payInfo(f).pay || null), cat:type === 'project' ? (f.cat || 'Operations') : type === 'internal' && f.cat ? f.cat : REQ_TYPES[type].l.replace(' request', ''), title:(f.title || '').trim(), purpose:(f.purpose || '').trim(), p:f.p || '', alloc:f.alloc || '', need:f.need || (type === 'emergency' ? 'Today' : 'This week'), step, st:step >= 5 ? 'approved' : 'pending', log};
    this.setState(x => ({reqs:[r, ...x.reqs], reqSel:id}));
    if (type === 'project' && r.p) this.autoStart(r.p, 'money request ' + id);
    const to = step >= 5 ? this.roleKey('finance', 'RT') : this.approverAt(r, step);
    this.remind(to, step >= 5 ? id + ' is ready to pay' : id + ' needs your approval', 'request:' + id, 'banknote', this.av(who).n + ' · ' + this.fmtT(amt));
    this.smsTo(to, (step >= 5 ? id + ' is ready to pay. ' : id + ' needs your approval. ') + this.av(who).n + ' requests ' + this.fmtT(amt) + ' - ' + this.reqWhat(r) + '. Open the system to act.');
    this.toast(id + ' submitted · waiting for ' + (step >= 5 ? 'payment' : this.CHAIN[step]));
    this.log('banknote','amber',this.av(who).first + ' requested ' + this.fmtT(amt), this.reqWhat(r) + ' · ' + id, id);
    return id;
  }
  // What a request is for, in a few words.
  reqWhat(r) { const t = r.type || 'project'; return t === 'project' ? (r.cat || 'Project') + ' · ' + (this.proj(r.p).name || 'Project') : (t === 'internal' && r.cat && r.cat !== 'Internal office' ? 'Internal · ' + r.cat : REQ_TYPES[t].l.replace(' request', '')) + ' · ' + (r.title || r.purpose || ''); }
  // `reason` (optional) is kept on a rejected request so the person sees what to fix (Finance's "Send back").
  decide(r, ok, reason) {
    // Only the person whose step it is may approve, verify or reject (Management may act at any step).
    const cur = r && (this.state.reqs || []).find(q => q.id === r.id);
    if (!cur || !this.canAct(cur)) { const m = cur && cur.st === 'pending' ? cur.id + ' is waiting for ' + this.CHAIN[cur.step] + ' · you can view only' : (cur ? cur.id : 'This request') + ' is not waiting for approval'; this.toast(m); return m; }
    r = cur;
    const t = this.now(), skip = [];
    const n = this.nextStep(r, r.step);
    for (let i = r.step + 1; i < n; i++) skip.push(i);
    const last = n >= 5;
    const patch = ok ? (last ? {step:5, st:'approved'} : {step:n}) : Object.assign({st:'rejected'}, reason ? {reason:String(reason).trim()} : {});
    this.setState(x => ({reqs:x.reqs.map(q => q.id === r.id ? Object.assign({}, q, patch, {log:[...q.log, t, ...(ok ? skip.map(() => 'Not needed') : [])]}) : q)}));
    const next = ok ? (last ? this.roleKey('finance', 'RT') : this.approverAt(r, n)) : r.who;
    if (ok) this.remind(next, last ? r.id + ' is approved · ready to pay' : r.id + ' needs your approval', 'request:' + r.id, 'banknote', this.av(r.who).n + ' · ' + this.fmtT(r.amt));
    else this.remind(r.who, r.id + (reason ? ' was sent back' : ' was not approved'), 'request:' + r.id, 'x', (reason ? reason + ' · ' : 'Rejected by ') + this.me().n);
    this.toast(ok ? r.id + (last ? ' approved · sent to Finance for payment' : (r.step === 3 ? ' verified' : ' approved') + ' · sent to ' + this.CHAIN[n]) : r.id + ' rejected · ' + this.av(r.who).first + ' notified');
    this.log(ok ? 'check' : 'x', ok ? 'green' : 'red', this.me().n + (ok ? ' approved ' : ' rejected ') + this.fmtT(r.amt), this.reqWhat(r) + ' · ' + r.id, r.id);
  }
  // Finance records what was actually paid (the full amount unless they enter less), how it was paid
  // (pre-filled from how the person asked to be paid), the day (today, or up to 7 days back) and the
  // transaction charges of sending it (bank or mobile money fee). Charges are a company cost: they go in
  // the cash book as "Transaction charges" and are not added to the person's float. The money comes out
  // of the float; a payment that takes it below zero is still recorded, and Management is told.
  payReq(r, paid, charges, opts) {
    const o = opts || {}, amt = paid == null || String(paid).trim() === '' ? r.amt : Math.round(+String(paid).replace(/[^0-9.]/g, '') || 0);
    if (!(amt > 0)) { this.toast('Enter the amount paid'); return 'Enter the amount paid'; }
    if (amt > r.amt) { this.toast('More than was requested (' + this.fmtT(r.amt) + ')'); return 'More than was requested'; }
    // Only Finance and Management pay; approved requests only (Management may settle a pending one from the book).
    const cur = (this.state.reqs || []).find(q => q.id === r.id) || r;
    if (!this.canPay()) { this.toast('Only Finance pays requests · you can view only'); return 'Only Finance pays requests'; }
    if (cur.st !== 'approved' && !(cur.st === 'pending' && (this.state.role || 'ceo') === 'ceo')) { const m = cur.st === 'paid' ? r.id + ' is already paid' : r.id + ' is not approved yet · it can be paid once approved'; this.toast(m); return m; }
    const fee = parseFee(charges);
    if (fee < 0) { this.toast('Transaction charges must be a number'); return 'Transaction charges must be a number'; }
    // Already recorded in the cash book (paid before, written there as an expense): the request is marked
    // paid and accounted for, and its amount is NOT taken from the float again (no double entry). Any past day.
    const out = !!o.outside;
    if (out && !this.manualOk(cur)) { const m = 'Only requests of 27 – 28 Nov can be marked recorded manually · link the cash book record instead'; this.toast(m); return m; }
    const d = out ? (!/^\d{4}-\d{2}-\d{2}$/.test(o.date || '') ? { at: this.fToday() } : o.date > this.fToday() ? { error: 'The date cannot be in the future' } : { at: o.date }) : this.floatDate(o.date);
    if (d.error) { this.toast(d.error); return d.error; }
    const via = METHODS.includes(o.method) ? o.method : (r.pay && r.pay.by) || '';
    // Paying less than was asked (e.g. 1.2M of 2M): the reason Finance gives is kept on the request and sent to the requester.
    const why = amt < r.amt ? String(o.why || '').trim().slice(0, 200) : '';
    const t = tzTime(this.nowDate());
    // Paid means accounted for: the request already says what the money is for, so nobody has to "account for"
    // it afterwards (Finance can still record change returned or adjust it later).
    const inBook = out ? { paidOutside: true, rec: { st: 'ok', spent: amt, back: 0, at: d.at, okAt: this.fToday(), okTime: t, by: this.me().k, inBook: true, note: 'Already recorded in the cash book' } }
      : { rec: { st: 'ok', spent: amt, back: 0, at: d.at, okAt: this.fToday(), okTime: t, by: this.me().k, auto: true, note: 'Accounted for when paid' } };
    this.setState(x => ({reqs:x.reqs.map(q => q.id === r.id ? Object.assign({}, q, {step:6,st:'paid',paidOn:d.at,paidAt:t,paidAmt:amt,paidBy:this.me().k,log:[...q.log,this.now()]}, via ? {paidVia:via} : {}, why ? {payShort:why} : {}, fee ? {payFee:fee} : {}, inBook) : q), staff:x.staff}));
    if (out) {
      this.toast(r.id + ' marked paid · already in the cash book, so the float is not reduced again');
      this.remind(r.who, r.id + ' marked paid · ' + this.fmtT(amt), 'request:' + r.id, 'wallet', 'Already recorded in the cash book');
      this.log('wallet', 'green', 'Marked paid · already in the cash book · ' + this.fmtT(amt), this.av(r.who).n, r.id);
      return '';
    }
    const warn = this.fl().grants.length ? this.floatCheckBelowZero('Paid ' + r.id + ' · ' + this.fmtT(amt)) : '';
    if (d.at !== this.fToday()) this.floatRevised(d.at, r.id + ' paid ' + this.fmtT(amt));
    this.toast('Paid ' + this.fmtT(amt) + ' to ' + this.av(r.who).first + (fee ? ' · charges ' + this.fmtT(fee) : '') + warn);
    this.remind(r.who, r.id + ' paid · ' + this.fmtT(amt), 'request:' + r.id, 'wallet', amt < r.amt ? 'Part of ' + this.fmtT(r.amt) + (why ? ' · ' + why : '') : 'Paid in full');
    this.log('wallet','green','Paid · ' + this.fmtT(amt) + (amt < r.amt ? ' of ' + this.fmtT(r.amt) + (why ? ' · ' + why : '') : ''), this.av(r.who).n, r.id);
    return '';
  }
  answer(q) {
    const s = this.state; q = q.toLowerCase();
    const list = a => a.join('\n• ');
    if (/budget|\bover\b|margin|profit/.test(q)) { const sp = p => this.projSpentM(p), o = s.projects.filter(p => p.st !== 'done' && p.bud > 0 && sp(p) > p.bud * 0.6).sort((a,b) => sp(b)/b.bud - sp(a)/a.bud).slice(0,4); return 'Budget usage, highest first:\n• ' + list(o.map(p => p.client + ' · ' + p.name + ' — ' + Math.round(sp(p)/p.bud*100) + '% of ' + this.fmtM(p.bud))) + '\n\nPwani Beverages is over budget; I recommend a cost review before the Wednesday deadline.'; }
    // Only requests this person may see and that are waiting for them (see canSeeReq).
    const role = s.role || 'ceo', waiting = this.visibleReqs(s).filter(x => x.st === 'pending' && this.awaitingMe(x));
    if (/approv|pending|request|money/.test(q)) { const r = waiting; const tot = r.reduce((a,b) => a + b.amt, 0); return r.length ? r.length + ' requests are waiting for you (' + this.fmtT(tot) + '):\n• ' + list(r.map(x => this.av(x.who).first + ' — ' + this.fmtT(x.amt) + ' · ' + x.cat + ' · needed ' + x.need)) : 'Nothing is waiting for your approval.'; }
    if (/stock|inventory|material|low|vinyl|ink/.test(q)) { const l = s.stock.filter(i => i.q < i.min); return l.length + ' items are below minimum:\n• ' + list(l.map(i => i.n + ' — ' + i.q + ' ' + i.u + ' (min ' + i.min + ')')); }
    // Floats of other people are for Management, the GM, the PA and Finance; everyone else hears about their own.
    if (/float/.test(q)) { const allF = ['ceo', 'gm', 'pa', 'finance'].includes(role), f = s.staff.filter(p => p.fl > 0 && (allF || p.k === this.me().k)); if (!f.length) return 'No staff money to account for.'; return 'Staff still to account for ' + this.fmtT(f.reduce((a,b) => a + b.fl, 0)) + ':\n• ' + list(f.map(p => this.av(p.k).n + ' — ' + this.fmtT(p.fl))) + (allF ? '\n\nPeter Laizer\u2019s advance is 12 days old with no receipts.' : ''); }
    if (/report|staff|missing|who/.test(q)) { const m = s.staff.filter(p => !p.rep); return m.length ? m.length + ' staff have not submitted yesterday\u2019s report:\n• ' + list(m.map(p => this.av(p.k).n + ' · ' + p.role)) : 'Everyone has submitted their report.'; }
    if (/risk|late|delay/.test(q)) { const r = s.projects.filter(p => p.st === 'risk' || p.st === 'late'); return r.length + ' projects need attention:\n• ' + list(r.map(p => p.client + ' · ' + p.name + ' — ' + this.ST[p.st].l + ', due ' + p.due)); }
    if (/invoice|receiv|owe|overdue|cash/.test(q)) { const o = s.invoices.filter(i => i.st === 'overdue'); return 'Overdue invoices total ' + this.fmtM(o.reduce((a,b) => a + b.v, 0)) + ':\n• ' + list(o.map(i => i.c + ' — ' + this.fmtM(i.v) + ' · ' + i.due)); }
    const act = s.projects.filter(p => p.st !== 'done').length, pend = waiting.length;
    return 'Today at a glance: ' + act + ' active projects, ' + pend + ' approvals waiting for you, ' + s.stock.filter(i => i.q < i.min).length + ' stock items below minimum, and ' + s.staff.filter(p => !p.rep).length + ' missing staff reports. Try asking about budgets, money to account for, stock or overdue invoices.';
  }
  askAI(q) {
    q = (q || this.state.aiQ).trim(); if (!q) return;
    this.setState(s => ({aiMsgs:[...s.aiMsgs,{r:'me',t:q}], aiQ:'', aiBusy:true}));
    setTimeout(() => this.setState(s => ({aiMsgs:[...s.aiMsgs,{r:'ai',t:this.answer(q)}], aiBusy:false})), 650);
  }
  tst(k) { return ({todo:['To do','#F1EEF6','#6E6A7C','#A9A3B8'],prog:['In progress','#EFE8FA','#5A2FA8','#6D3CC2'],review:['Submitted','#FBF1DD','#8A6414','#D89B2B'],done:['Done','#E6F4EC','#1F7549','#2E9B63']})[k]; }
  rst(r) { if (r.st === 'rejected') return ['Rejected','#FBEDEE','#B23A46']; if (r.st === 'paid') return r.rec && r.rec.st === 'ok' ? ['Paid · accounted for','#E6F4EC','#1F7549'] : ['Paid · to account for','#E6F4EC','#1F7549']; if (r.st === 'approved') return ['Awaiting payment','#E9EFFA','#3559A8']; if (this.state && this.awaitingMe(r)) return ['Awaiting you','#FBF1DD','#8A6414']; return ['At ' + this.CHAIN[r.step],'#F1EEF6','#5A2FA8']; }
}

Object.assign(TrinityApp.prototype, { renderVals, pageVals, pageVals2, overlayVals, storeVals, todayVals, deptVals, crmVals, projectVals, financeVals, reportVals, homeVals, targetVals, teamVals, attendanceVals, myCheckinVals, memoVals, officeVals, reportingVals, pettyVals, floatVals, payVals, briefingVals, payrollVals, staffAskVals, printJobVals, jobCardVals }, staffAskMethods, printJobMethods, jobCardMethods, storeMethods, floatMethods, adminMethods, todoMethods, deptMethods, crmMethods, projectMethods, financeMethods, reportMethods, officeMethods, reqFlowMethods, flowMethods, reportChannel, pettyMethods, briefingMethods, payrollMethods, targetMethods, teamMethods, attendanceMethods, memoMethods);

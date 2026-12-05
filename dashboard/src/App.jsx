import { useEffect, useState, useCallback } from 'react';
import { api, setToken, getToken, connectSocket } from './api.js';

/* ───────────────────────── Auth screen ───────────────────────── */
function AuthScreen({ onAuthed }) {
  const [cfg, setCfg] = useState({ registrationOpen: true, firstUser: false });
  const [mode, setMode] = useState('login');
  const [f, setF] = useState({ login: '', username: '', email: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api('/auth/config').then((c) => { setCfg(c); if (c.firstUser) setMode('register'); }).catch(() => {});
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setErr(''); setBusy(true);
    try {
      const body = mode === 'login'
        ? { login: f.login, password: f.password }
        : { username: f.username, email: f.email, password: f.password };
      const { token, user } = await api(`/auth/${mode}`, { method: 'POST', body });
      setToken(token);
      onAuthed(user);
    } catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  return (
    <div className="center">
      <form className="card auth" onSubmit={submit}>
        <h1>🖤 Dark Thila <span className="accent">X MD</span> <small>v3</small></h1>
        <p className="muted">{mode === 'login' ? 'Sign in to manage your bots' : cfg.firstUser ? 'Create the admin account' : 'Create your account'}</p>
        {mode === 'login' ? (
          <input placeholder="Username or email" value={f.login} onChange={set('login')} autoFocus required />
        ) : (
          <>
            <input placeholder="Username" value={f.username} onChange={set('username')} required />
            <input type="email" placeholder="Email" value={f.email} onChange={set('email')} required />
          </>
        )}
        <input type="password" placeholder="Password (8+ chars)" value={f.password} onChange={set('password')} required />
        {err && <div className="error">{err}</div>}
        <button className="btn primary" disabled={busy}>{busy ? '...' : mode === 'login' ? 'Sign in' : 'Register'}</button>
        {cfg.registrationOpen && (
          <button type="button" className="link" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setErr(''); }}>
            {mode === 'login' ? 'No account? Register' : 'Have an account? Sign in'}
          </button>
        )}
      </form>
    </div>
  );
}

/* ───────────────────────── New session modal ───────────────────────── */
function NewSession({ onClose, onCreated }) {
  const [method, setMethod] = useState('pairing');
  const [phone, setPhone] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const go = async () => {
    setErr(''); setBusy(true);
    try { const { session } = await api('/sessions', { method: 'POST', body: { method, phone } }); onCreated(session); onClose(); }
    catch (e) { setErr(e.message); setBusy(false); }
  };
  return (
    <div className="overlay" onClick={onClose}>
      <div className="card modal" onClick={(e) => e.stopPropagation()}>
        <h2>New bot session</h2>
        <div className="tabs">
          <button className={method === 'pairing' ? 'on' : ''} onClick={() => setMethod('pairing')}>Pairing code</button>
          <button className={method === 'qr' ? 'on' : ''} onClick={() => setMethod('qr')}>QR code</button>
        </div>
        {method === 'pairing' && (
          <input placeholder="WhatsApp number with country code, e.g. 94771234567" value={phone}
                 onChange={(e) => setPhone(e.target.value)} inputMode="numeric" autoFocus />
        )}
        {err && <div className="error">{err}</div>}
        <div className="row end">
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" onClick={go} disabled={busy}>{busy ? 'Starting...' : 'Create'}</button>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── Settings drawer ───────────────────────── */
function SettingsModal({ session, onClose }) {
  const s = session.settings;
  const [f, setF] = useState({
    prefix: s.prefix, mode: s.mode, botName: s.botName, footer: s.footer,
    owners: (s.owners || []).join(', '), autoReadMessages: s.autoReadMessages, callBlock: s.callBlock, antiViewOnce: s.antiViewOnce,
  });
  const [msg, setMsg] = useState('');
  const save = async () => {
    try {
      await api(`/sessions/${session.id}/settings`, {
        method: 'PATCH',
        body: { ...f, owners: f.owners.split(/[,\s]+/).filter(Boolean) },
      });
      setMsg('Saved ✓');
      setTimeout(onClose, 600);
    } catch (e) { setMsg(e.message); }
  };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  return (
    <div className="overlay" onClick={onClose}>
      <div className="card modal" onClick={(e) => e.stopPropagation()}>
        <h2>Settings <span className="muted">· {session.phone || session.id}</span></h2>
        <label>Prefix<input value={f.prefix} onChange={set('prefix')} maxLength={3} /></label>
        <label>Mode
          <select value={f.mode} onChange={set('mode')}>
            <option value="all">all - everyone</option>
            <option value="private">private - DMs only</option>
            <option value="group">group - groups only</option>
            <option value="owner">owner - only me</option>
          </select>
        </label>
        <label>Bot name<input value={f.botName} onChange={set('botName')} maxLength={40} /></label>
        <label>Footer<input value={f.footer} onChange={set('footer')} maxLength={80} /></label>
        <label>Extra owners (numbers, comma separated)<input value={f.owners} onChange={set('owners')} /></label>
        <label className="check"><input type="checkbox" checked={!!f.autoReadMessages} onChange={set('autoReadMessages')} /> Auto-read messages</label>
        <label className="check"><input type="checkbox" checked={!!f.callBlock} onChange={set('callBlock')} /> Auto-reject calls</label>
        <label className="check"><input type="checkbox" checked={!!f.antiViewOnce} onChange={set('antiViewOnce')} /> Anti view-once (send to my owners only)</label>
        {msg && <div className="muted">{msg}</div>}
        <div className="row end">
          <button className="btn" onClick={onClose}>Close</button>
          <button className="btn primary" onClick={save}>Save</button>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── Session card ───────────────────────── */
const LABEL = {
  idle: 'Idle', connecting: 'Connecting', qr: 'Scan QR', pairing: 'Enter code on phone', connected: 'Online',
  reconnecting: 'Reconnecting', logged_out: 'Logged out', stopped: 'Stopped',
};

function SessionCard({ s, onSettings, onChanged }) {
  const act = async (fn) => { try { await fn(); } catch (e) { alert(e.message); } };
  const restart = () => act(() => api(`/sessions/${s.id}/restart`, { method: 'POST' }));
  const remove = () => confirm('Delete this session and unlink the device?') &&
    act(async () => { await api(`/sessions/${s.id}`, { method: 'DELETE' }); onChanged(); });

  return (
    <div className="card session">
      <div className="row between">
        <div>
          <div className="title">{s.settings.botName}</div>
          <div className="muted">{s.phone ? `+${s.phone}` : 'not paired yet'} · {s.id}</div>
        </div>
        <span className={`pill ${s.status}`}>{LABEL[s.status] || s.status}</span>
      </div>

      {s.status === 'qr' && s.qr && <img className="qr" src={s.qr} alt="WhatsApp QR code" />}
      {s.status === 'pairing' && s.pairingCode && (
        <div className="code">
          <div className="muted">WhatsApp → Linked devices → Link with phone number</div>
          <div className="big">{s.pairingCode}</div>
        </div>
      )}
      {s.status === 'logged_out' && <div className="error">Device was unlinked. Delete this session and create a new one.</div>}

      <div className="row gap">
        <button className="btn" onClick={() => onSettings(s)}>⚙ Settings</button>
        <button className="btn" onClick={restart}>↻ Restart</button>
        <button className="btn danger" onClick={remove}>🗑 Delete</button>
      </div>
    </div>
  );
}

/* ───────────────────────── Commands list ───────────────────────── */
function Commands() {
  const [cmds, setCmds] = useState([]);
  const [q, setQ] = useState('');
  useEffect(() => { api('/plugins').then((d) => setCmds(d.commands)); }, []);
  const groups = {};
  cmds.filter((c) => (c.name + c.desc).toLowerCase().includes(q.toLowerCase()))
      .forEach((c) => (groups[c.category] ||= []).push(c));
  return (
    <>
      <input className="search" placeholder="Search commands..." value={q} onChange={(e) => setQ(e.target.value)} />
      {Object.entries(groups).map(([cat, list]) => (
        <div key={cat} className="card">
          <h3>{cat} <span className="muted">({list.length})</span></h3>
          {list.map((c) => (
            <div key={c.name} className="cmd">
              <code>{c.name}</code>
              <span>{c.desc}</span>
              {c.ownerOnly && <em>owner</em>}{c.adminOnly && <em>admin</em>}{c.groupOnly && <em>group</em>}
            </div>
          ))}
        </div>
      ))}
    </>
  );
}

/* ───────────────────────── App shell ───────────────────────── */
export default function App() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState('sessions');
  const [sessions, setSessions] = useState([]);
  const [showNew, setShowNew] = useState(false);
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    if (!getToken()) return setReady(true);
    api('/auth/me').then((d) => setUser(d.user)).catch(() => setToken(null)).finally(() => setReady(true));
  }, []);

  const load = useCallback(() => api('/sessions').then((d) => setSessions(d.sessions)).catch(() => {}), []);

  useEffect(() => {
    if (!user) return;
    load();
    const sock = connectSocket();
    sock.on('session:update', (u) =>
      setSessions((list) => (list.some((x) => x.id === u.id) ? list.map((x) => (x.id === u.id ? u : x)) : [...list, u])));
    return () => sock.disconnect();
  }, [user, load]);

  if (!ready) return <div className="center muted">Loading...</div>;
  if (!user) return <AuthScreen onAuthed={setUser} />;

  const logout = () => { setToken(null); location.reload(); };
  return (
    <>
      <header>
        <div className="brand">🖤 Dark Thila <span className="accent">X MD</span> <small>v3</small></div>
        <nav>
          <button className={tab === 'sessions' ? 'on' : ''} onClick={() => setTab('sessions')}>Sessions</button>
          <button className={tab === 'commands' ? 'on' : ''} onClick={() => setTab('commands')}>Commands</button>
        </nav>
        <div className="row gap"><span className="muted">{user.username}{user.role === 'admin' ? ' · admin' : ''}</span>
          <button className="btn" onClick={logout}>Logout</button></div>
      </header>
      <main>
        {tab === 'sessions' ? (
          <>
            <div className="row between">
              <h2>Your bots</h2>
              <button className="btn primary" onClick={() => setShowNew(true)}>＋ New session</button>
            </div>
            {sessions.length === 0 && <div className="card muted empty">No sessions yet. Create one and pair your WhatsApp.</div>}
            <div className="grid">
              {sessions.map((s) => <SessionCard key={s.id} s={s} onSettings={setEditing} onChanged={load} />)}
            </div>
          </>
        ) : <Commands />}
      </main>
      {showNew && <NewSession onClose={() => setShowNew(false)} onCreated={(s) => setSessions((l) => [...l.filter((x) => x.id !== s.id), s])} />}
      {editing && <SettingsModal session={editing} onClose={() => { setEditing(null); load(); }} />}
    </>
  );
}

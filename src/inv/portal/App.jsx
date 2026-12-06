// CRDB event portal (/crdb): CRDB staff sign in with the username and password TMS gave them and follow the
// invitations, confirmations and check-ins live. Read-only: nothing here changes the guest list.
import { useState } from 'react';
import { portalSession, portalLogout } from '../api';
import Login from './Login';
import Dashboard from './Dashboard';
import './portal.css';

export default function App() {
  const [session, setSession] = useState(() => portalSession());
  const [note, setNote] = useState('');

  const signOut = async () => { await portalLogout(); setNote(''); setSession(null); };
  // The server ended the session (expired, or the account was reset by TMS): back to sign-in with a plain note.
  const ended = () => { setNote('Your session has ended · please sign in again'); setSession(null); };

  if (!session) return <Login note={note} onIn={s => { setNote(''); setSession(s); }} />;
  return <Dashboard session={session} onSignOut={signOut} onSignedOut={ended} />;
}

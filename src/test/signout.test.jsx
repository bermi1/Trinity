import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { createFakeSupabase } from './fakeSupabase';
import ErrorBoundary from '../components/ErrorBoundary';

let db;
vi.mock('../lib/supabase', () => ({ get supabase() { return db; } }));
const { default: App } = await import('../App');

describe('sign out', () => {
  for (const w of [1440, 390]) it('returns to the sign-in screen with no error screen (width ' + w + ')', async () => {
    db = createFakeSupabase({ users: { 'livia@tm.co.tz': { id: 'u1', password: 'secret123' } }, profiles: { u1: { role: 'finance', full_name: 'Livia', person_key: 'LL', is_demo: false } } });
    window.innerWidth = w; localStorage.clear(); sessionStorage.clear();
    render(<ErrorBoundary><App /></ErrorBoundary>);
    await screen.findByText(w < 700 ? /^Sign in$/ : /SIGN IN/);
    const inputs = document.querySelectorAll('input');
    fireEvent.change(inputs[0], { target: { value: 'livia@tm.co.tz' } });
    fireEvent.change(inputs[1], { target: { value: 'secret123' } });
    if (w < 700) fireEvent.submit(document.querySelector('form')); else fireEvent.click(screen.getByText(/SIGN IN/));
    fireEvent.click(await screen.findByText('Not now'));
    const a = document.querySelector('.m-avatar');
    if (a) fireEvent.click(a); else fireEvent.click(screen.getAllByText('Livia')[0]);
    fireEvent.click(screen.getAllByText(/Sign out/)[0]);
    expect(await screen.findByText(w < 700 ? /^Sign in$/ : /SIGN IN/)).toBeTruthy();
    expect(screen.queryByText(/went wrong|Reset demo data/i)).toBeNull();
  });
});

describe('a screen that fails to show', () => {
  it('refreshes by itself and never offers to wipe data', () => {
    sessionStorage.clear();
    localStorage.setItem('tm360', JSON.stringify({ auth: true, page: 'broken' }));
    const Boom = () => { throw new Error('boom'); };
    const err = console.error; console.error = () => {};
    render(<ErrorBoundary><Boom /></ErrorBoundary>);
    console.error = err;
    expect(screen.getByText('Refreshing…')).toBeTruthy();
    expect(screen.queryByText(/Reset demo data/)).toBeNull();
    expect(JSON.parse(localStorage.getItem('tm360')).auth).toBe(true); // still signed in
  });
});

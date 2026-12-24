import { describe, it, expect, vi, beforeAll } from 'vitest';
import { useState } from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

// The face reader and fingerprint are the phone's; here they are stand-ins that always see the same face.
vi.mock('../logic/face', () => ({
  preloadFace: () => {}, readFace: async () => ({ d: [0.1, 0.2], score: 0.9 }), bestMatch: () => ({ k: 'X', v: 0.1 }),
  pack: d => d, runLiveness: async () => ({ ok: true }), makeChallenge: () => ['left']
}));
vi.mock('../logic/finger', () => ({ fingerAvailable: async () => false, setupFinger: async () => ({ error: 'none' }), checkFinger: async () => ({ error: 'none' }) }));
vi.mock('../logic/attendance', () => ({ getLocation: async () => ({ error: 'no location in tests' }) }));
vi.mock('./../pages/custom/AttendancePage', () => ({ LiveBox: () => null }));

import CheckInPage from '../pages/custom/CheckInPage';

beforeAll(() => {
  Object.defineProperty(HTMLVideoElement.prototype, 'videoWidth', { configurable: true, get: () => 480 });
  Object.defineProperty(HTMLVideoElement.prototype, 'videoHeight', { configurable: true, get: () => 360 });
  HTMLMediaElement.prototype.play = () => Promise.resolve();
  HTMLCanvasElement.prototype.getContext = () => ({ drawImage() {} });
  HTMLCanvasElement.prototype.toDataURL = () => 'data:image/jpeg;base64,';
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) } });
});

function Harness({ clockMe, status = 'out' }) {
  const [ds, setDs] = useState([]);
  const C = { me: { k: 'X', n: 'Test Person', first: 'Test', i: 'TP', c: '#333' }, hasFace: ds.length > 0, myFace: ds.length ? { k: 'X', ds } : null,
    fingers: [], status, in: '', out: '', late: false, sites: [], liveOn: false, mayAway: false, duties: { ok: true }, email: '',
    saveMyFace: d => { setDs(d); return ''; }, removeMyFace: () => '', saveFinger: () => '', removeFinger: () => '', learn: () => {}, fail: () => {},
    where: () => ({}), openWork: () => {}, clockMe, clockFinger: () => ({ error: 'none' }) };
  return <CheckInPage v={{ CHK: C }} />;
}

describe('check-in without a registered face', () => {
  it('asks the person to register, then checks them in straight after', async () => {
    const clockMe = vi.fn(() => ({ kind: 'in', time: '08:10', name: 'Test Person' }));
    render(<Harness clockMe={clockMe} />);
    expect(screen.getByText('Register your face to check in')).toBeTruthy();
    expect(screen.getByText(/haven't registered your face yet/)).toBeTruthy();
    expect(screen.queryByText('Check in with my face')).toBeNull();
    fireEvent.click(screen.getByText('Turn on the camera'));
    await screen.findByLabelText('Your camera');
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Register my face' }));
    await waitFor(() => expect(clockMe).toHaveBeenCalledTimes(1), { timeout: 6000 });
    await screen.findByText(/Karibu, Test!/);
  }, 10000);

  it('someone who already checked out is not checked in again after registering', async () => {
    const clockMe = vi.fn(() => ({ kind: 'in', time: '08:10' }));
    render(<Harness clockMe={clockMe} status="left" />);
    expect(screen.queryByText(/haven't registered your face yet/)).toBeNull();
    fireEvent.click(screen.getByText('Turn on the camera'));
    await screen.findByLabelText('Your camera');
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Register my face' }));
    await screen.findByText('Saved. You can now check in with your face.', {}, { timeout: 6000 });
    expect(clockMe).not.toHaveBeenCalled();
  }, 10000);
});

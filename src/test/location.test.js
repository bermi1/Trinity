import { describe, it, expect, afterEach, vi } from 'vitest';
import { getLocation, whereIs, MAX_ACC } from '../logic/attendance';

const office = { name: 'Office', lat: -6.85, lng: 39.25, r: 150 };
const north = m => ({ lat: office.lat + m / 111195, lng: office.lng });
const pos = acc => ({ coords: { latitude: -6.85, longitude: 39.25, accuracy: acc } });
const setGeo = fn => Object.defineProperty(globalThis, 'navigator', { value: { geolocation: { getCurrentPosition: fn } }, configurable: true });

describe('getLocation', () => {
  afterEach(() => vi.restoreAllMocks());
  it('returns the high-accuracy fix with a 15 s timeout and 30 s max age', async () => {
    const fn = vi.fn((ok) => ok(pos(25))); setGeo(fn);
    expect(await getLocation()).toEqual({ lat: -6.85, lng: 39.25, acc: 25 });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn.mock.calls[0][2]).toEqual({ enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
  });
  it('retries once with low accuracy after a timeout', async () => {
    const fn = vi.fn((ok, bad, o) => (o.enableHighAccuracy ? bad({ code: 3 }) : ok(pos(120)))); setGeo(fn);
    expect(await getLocation()).toMatchObject({ acc: 120 });
    expect(fn).toHaveBeenCalledTimes(2);
    expect(fn.mock.calls[1][2].enableHighAccuracy).toBe(false);
  });
  it('does not retry when permission is denied, and says what to do', async () => {
    const fn = vi.fn((ok, bad) => bad({ code: 1 })); setGeo(fn);
    const r = await getLocation();
    expect(fn).toHaveBeenCalledTimes(1);
    expect(r.error).toMatch(/allow location for this site/i);
  });
  it('gives a plain message when both attempts time out or fail', async () => {
    setGeo((ok, bad) => bad({ code: 3 }));
    expect((await getLocation()).error).toMatch(/too long.*GPS.*window/i);
    setGeo((ok, bad) => bad({ code: 2 }));
    expect((await getLocation()).error).toMatch(/turn on Location/i);
  });
  it('never throws when geolocation is missing or throws', async () => {
    Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true });
    expect((await getLocation()).error).toMatch(/cannot tell its location/);
    setGeo(() => { throw new Error('x'); });
    expect((await getLocation()).error).toBeTruthy();
  });
});

describe('whereIs with GPS error', () => {
  it('allows for reported accuracy but with a cap', () => {
    expect(whereIs({ ...north(250), acc: 100 }, [office]).inside).toBe(true);   // 250-100 <= 150
    expect(whereIs({ ...north(250), acc: 50 }, [office]).inside).toBe(false);
    expect(whereIs({ ...north(600), acc: 450 }, [office]).inside).toBe(true);   // indoor phones: 600-450 <= 150
    expect(whereIs({ ...north(1200), acc: 900 }, [office]).inside).toBe(false); // still too far
    expect(whereIs({ ...north(0), acc: MAX_ACC + 1 }, [office])).toMatchObject({ vague: true, inside: false });
  });
});

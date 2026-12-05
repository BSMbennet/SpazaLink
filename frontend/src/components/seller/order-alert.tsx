'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { countWaitingOrders } from '@/app/actions/alerts';
import { alertText, nextAlertState, type AlertState } from '@/lib/order-alert';

const POLL_MS = 20_000;
const SOUND_KEY = 'spazalink-order-sound';

function readSound(): boolean {
  try { return window.localStorage.getItem(SOUND_KEY) !== 'off'; } catch { return true; }
}

/** Two short beeps. Browsers only allow sound after the person has tapped the page once. */
function beep(context: AudioContext) {
  const start = context.currentTime;
  [0, 0.25].forEach(offset => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.value = 880;
    gain.gain.setValueAtTime(0.25, start + offset);
    gain.gain.exponentialRampToValueAtTime(0.001, start + offset + 0.18);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start + offset);
    oscillator.stop(start + offset + 0.2);
  });
}

/**
 * Tells a seller about a new order while the app is open: a beep, a buzz, a banner and a number in the tab title.
 * It cannot ring when the phone is locked or the app is closed; that needs WhatsApp or push messages.
 */
export function SellerOrderAlert() {
  const [waiting, setWaiting] = useState(0);
  const [banner, setBanner] = useState('');
  const [sound, setSound] = useState(true);
  const state = useRef<AlertState>({ lastCount: null });
  const audio = useRef<AudioContext | null>(null);
  const baseTitle = useRef('');
  const soundOn = useRef(true);

  const ring = useCallback(() => {
    try { navigator.vibrate?.([200, 100, 200]); } catch { /* not supported */ }
    if (!soundOn.current) return;
    try {
      const Context = window.AudioContext;
      if (!Context) return;
      audio.current ??= new Context();
      void audio.current.resume().then(() => audio.current && beep(audio.current)).catch(() => undefined);
    } catch { /* sound is a bonus, never an error */ }
  }, []);

  const check = useCallback(async () => {
    if (document.visibilityState === 'hidden' && state.current.lastCount !== null) return;
    let count: number | null = null;
    try { count = await countWaitingOrders(); } catch { return; } // offline: try again next time
    if (count === null) return;
    const result = nextAlertState(state.current, count);
    state.current = result.state;
    setWaiting(count);
    if (result.alert) { setBanner(alertText(result.added)); ring(); }
  }, [ring]);

  useEffect(() => {
    baseTitle.current = document.title;
    const first = window.setTimeout(() => { const on = readSound(); soundOn.current = on; setSound(on); void check(); }, 0);
    const timer = window.setInterval(() => { void check(); }, POLL_MS);
    const onVisible = () => { if (document.visibilityState === 'visible') void check(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onVisible);
    return () => { window.clearTimeout(first); window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('online', onVisible); };
  }, [check]);

  useEffect(() => {
    const base = baseTitle.current || document.title.replace(/^\(\d+\) /, '');
    document.title = waiting > 0 ? `(${waiting}) ${base}` : base;
  }, [waiting]);

  function toggleSound() {
    const next = !soundOn.current;
    soundOn.current = next;
    setSound(next);
    try { window.localStorage.setItem(SOUND_KEY, next ? 'on' : 'off'); } catch { /* ignore */ }
    if (next) ring(); // the tap also unlocks sound, and lets the seller hear what an alert sounds like
  }

  return (
    <div className="order-alert-bar">
      {banner && (
        <p className="notice" role="alert">
          <strong>{banner}</strong>{' '}
          <Link href="/seller/orders" className="text-link" onClick={() => setBanner('')}>Open orders</Link>{' '}
          <button className="text-button" type="button" onClick={() => setBanner('')}>Dismiss</button>
        </p>
      )}
      <button className="text-button" type="button" onClick={toggleSound} aria-pressed={sound}>
        {sound ? '🔔 Order sound is on. Tap to turn off.' : '🔕 Order sound is off. Tap to turn on.'}
      </button>
    </div>
  );
}

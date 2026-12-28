import { useState } from 'react';
import { Loader2, Lock } from 'lucide-react';
import { normalizeLicenseKey, redeemLicenseKey } from '../utils/licenseService';

interface LicenseGateProps {
  onUnlocked: (key: string) => void;
}

export function LicenseGate({ onUnlocked }: LicenseGateProps) {
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const normalized = normalizeLicenseKey(input);
    if (!normalized) {
      setErrorMsg('Enter your license key.');
      return;
    }

    setBusy(true);
    try {
      const res = await redeemLicenseKey(normalized);
      if (res.ok) {
        onUnlocked(res.key);
        return;
      }
      if (res.reason === 'invalid_format') {
        setErrorMsg('Format: TARA-XXXX-XXXX-XXXX');
      } else if (res.reason === 'not_found') {
        setErrorMsg('Invalid license key.');
      } else if (res.reason === 'already_used') {
        setErrorMsg('License already used on another device.');
      } else if (res.reason === 'revoked') {
        setErrorMsg('This license has been revoked.');
      } else {
        setErrorMsg('Check internet and try again.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-black px-5 text-white">
      {/* Soft monochrome ambient glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="absolute left-1/2 top-1/2 h-[340px] w-[340px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-20 blur-[110px]"
          style={{
            background:
              'radial-gradient(circle, rgba(244,91,122,0.5) 0%, rgba(255,255,255,0.12) 45%, rgba(0,0,0,0) 75%)',
          }}
        />
      </div>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="relative z-10 flex w-full max-w-sm flex-col items-center gap-5 rounded-3xl border border-white/15 bg-white/[0.04] p-7 backdrop-blur-2xl"
        style={{
          boxShadow:
            '0 24px 80px rgba(0,0,0,0.75), inset 0 1px 0 rgba(255,255,255,0.28)',
        }}
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-full border border-white/18 bg-white/[0.07]">
          <Lock className="h-5 w-5 text-[#F49CAE]" />
        </div>

        <h1 className="font-display text-2xl font-semibold tracking-tight text-white">
          TARA AI 2.0
        </h1>

        <input
          type="text"
          value={input}
          onChange={(e) => {
            setErrorMsg('');
            setInput(e.target.value.toUpperCase());
          }}
          placeholder="TARA-XXXX-XXXX-XXXX"
          autoComplete="off"
          spellCheck={false}
          className="w-full rounded-2xl border border-white/16 bg-black/60 px-4 py-3.5 text-center font-mono text-sm tracking-[0.14em] text-white placeholder:text-white/25 focus:border-white/45 focus:outline-none"
        />

        {errorMsg && (
          <p className="text-center text-xs font-medium text-rose-300">{errorMsg}</p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-full border border-white/28 text-sm font-medium tracking-wide text-white backdrop-blur-xl transition-all hover:scale-[1.02] hover:border-white/45 active:scale-[0.98] disabled:opacity-60"
          style={{
            background:
              'linear-gradient(145deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.08) 100%)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.45)',
          }}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <span>Unlock</span>}
        </button>

        <span className="font-mono text-[10px] tracking-[0.18em] text-white/30">
          1 LICENSE · 1 DEVICE
        </span>
      </form>
    </div>
  );
}

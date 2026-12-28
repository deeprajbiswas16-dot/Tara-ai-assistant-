import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  ArrowLeft,
  Ban,
  Check,
  Copy,
  Download,
  KeyRound,
  Loader2,
  LogOut,
} from 'lucide-react';
import { ADMIN_EMAIL, auth, googleProvider, MAX_LICENSE_QUOTA } from '../firebase';
import {
  fetchLicenseCounter,
  listRecentLicenses,
  mintLicenses,
  revokeLicense,
  type LicenseRecord,
} from '../utils/licenseService';

interface FreeLicenseAppProps {
  onBack: () => void;
}

const BATCH_OPTIONS = [1, 10, 50, 100, 500] as const;

export function FreeLicenseApp({ onBack }: FreeLicenseAppProps) {
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [authReady, setAuthReady] = useState(false);
  const [selectedCount, setSelectedCount] = useState<number>(1);
  const [issuedCount, setIssuedCount] = useState<number>(0);
  const [generatedKeys, setGeneratedKeys] = useState<string[]>([]);
  const [recentLicenses, setRecentLicenses] = useState<LicenseRecord[]>([]);
  const [busy, setBusy] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [errorText, setErrorText] = useState('');

  const isOwner = Boolean(user && user.emailVerified && user.email === ADMIN_EMAIL);

  const loadOwnerData = useCallback(async () => {
    if (!auth.currentUser || !auth.currentUser.emailVerified || auth.currentUser.email !== ADMIN_EMAIL) {
      return;
    }
    setLoadingList(true);
    try {
      const [count, rows] = await Promise.all([
        fetchLicenseCounter(),
        listRecentLicenses(100),
      ]);
      setIssuedCount(count);
      setRecentLicenses(rows);
    } catch {
      setErrorText('Sync failed');
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser && nextUser.emailVerified && nextUser.email === ADMIN_EMAIL) {
        setErrorText('');
        void loadOwnerData();
      }
    });
    return unsub;
  }, [loadOwnerData]);

  const handleSignIn = async () => {
    setErrorText('');
    setBusy(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (!cred.user.emailVerified || cred.user.email !== ADMIN_EMAIL) {
        await signOut(auth);
        setErrorText('Locked');
      }
    } catch {
      setErrorText('Sign-in cancelled');
    } finally {
      setBusy(false);
    }
  };

  const handleGenerate = async () => {
    if (!isOwner) {
      await handleSignIn();
      return;
    }
    setErrorText('');
    setBusy(true);
    try {
      const res = await mintLicenses(selectedCount);
      setGeneratedKeys(res.keys);
      setIssuedCount(res.issuedCount);
      await loadOwnerData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed';
      setErrorText(/quota/i.test(msg) ? 'Quota reached' : 'Failed');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyOne = async (key: string) => {
    try {
      await navigator.clipboard.writeText(key);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1400);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopyAll = async () => {
    if (generatedKeys.length === 0) return;
    try {
      await navigator.clipboard.writeText(generatedKeys.join('\n'));
      setCopiedAll(true);
      window.setTimeout(() => setCopiedAll(false), 1600);
    } catch {
      // ignore
    }
  };

  const handleDownloadTxt = () => {
    const source = generatedKeys.length > 0 ? generatedKeys : recentLicenses.map((l) => l.key);
    if (source.length === 0) return;
    const blob = new Blob([source.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `free-license-${source.length}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleRevoke = async (key: string) => {
    try {
      await revokeLicense(key);
      setRecentLicenses((prev) =>
        prev.map((item) =>
          item.key === key ? { ...item, status: 'revoked', boundDeviceId: '' } : item
        )
      );
    } catch {
      setErrorText('Revoke failed');
    }
  };

  const displayKeys = generatedKeys.length > 0 ? generatedKeys : [];

  return (
    <div className="relative flex min-h-screen w-full flex-col items-center overflow-x-hidden bg-black text-white selection:bg-white/20">
      {/* Subtle monochrome refraction glow behind the liquid glass */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="absolute left-1/2 top-[30%] h-[360px] w-[360px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-25 blur-[110px]"
          style={{
            background:
              'radial-gradient(circle, rgba(255,255,255,0.45) 0%, rgba(160,185,255,0.12) 48%, rgba(0,0,0,0) 75%)',
          }}
        />
      </div>

      {/* Ultra-minimal top bar */}
      <div className="relative z-10 flex h-14 w-full max-w-xl items-center justify-between px-4">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-white/12 bg-white/[0.04] text-white/75 backdrop-blur-xl transition-colors hover:border-white/25 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>

        {isOwner && (
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-[11px] tracking-wider text-white/50">
              {issuedCount.toLocaleString()} / {MAX_LICENSE_QUOTA.toLocaleString()}
            </span>
            <button
              type="button"
              onClick={() => void signOut(auth)}
              aria-label="Sign out"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/12 bg-white/[0.04] text-white/65 backdrop-blur-xl transition-colors hover:border-white/25 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Centered pitch-black Liquid Glass canvas */}
      <main className="relative z-10 flex w-full max-w-xl flex-1 flex-col items-center px-5 pb-12 pt-[14vh]">
        {/* Primary Liquid Glass "Free License" button */}
        <button
          type="button"
          onClick={() => void handleGenerate()}
          disabled={busy || !authReady}
          className="group relative flex h-[76px] min-w-[260px] items-center justify-center gap-3 overflow-hidden rounded-full border border-white/28 px-10 text-lg font-medium tracking-wide text-white backdrop-blur-2xl transition-all duration-200 hover:scale-[1.03] hover:border-white/45 active:scale-[0.97] disabled:opacity-60"
          style={{
            background:
              'linear-gradient(145deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.06) 45%, rgba(255,255,255,0.14) 100%)',
            boxShadow:
              '0 20px 60px rgba(255,255,255,0.08), inset 0 1.5px 0 rgba(255,255,255,0.55), inset 0 -1px 0 rgba(255,255,255,0.12)',
          }}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-6 top-[1px] h-[1px] bg-gradient-to-r from-transparent via-white/80 to-transparent"
          />
          {busy ? (
            <Loader2 className="h-5 w-5 animate-spin text-white/90" />
          ) : (
            <KeyRound className="h-5 w-5 text-white/90 transition-transform duration-200 group-hover:rotate-12" />
          )}
          <span>Free License</span>
        </button>

        {/* Minimal count pills (owner only) */}
        {isOwner && (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            {BATCH_OPTIONS.map((qty) => {
              const active = selectedCount === qty;
              return (
                <button
                  key={qty}
                  type="button"
                  onClick={() => setSelectedCount(qty)}
                  className={`rounded-full border px-3.5 py-1.5 font-mono text-xs backdrop-blur-xl transition-all ${
                    active
                      ? 'border-white/50 bg-white/18 text-white shadow-[0_0_16px_rgba(255,255,255,0.16)]'
                      : 'border-white/12 bg-white/[0.04] text-white/55 hover:border-white/25 hover:text-white/90'
                  }`}
                >
                  {qty}
                </button>
              );
            })}
          </div>
        )}

        {errorText && (
          <p className="mt-4 rounded-full border border-red-400/25 bg-red-500/10 px-4 py-1 text-xs text-red-200 backdrop-blur-md">
            {errorText}
          </p>
        )}

        {/* Generated licenses appear directly underneath in translucent dark glass */}
        {isOwner && displayKeys.length > 0 && (
          <section className="mt-8 w-full overflow-hidden rounded-3xl border border-white/14 bg-white/[0.04] backdrop-blur-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
              <span className="font-mono text-[11px] text-white/55">
                {displayKeys.length}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleCopyAll()}
                  className="inline-flex items-center gap-1 rounded-full border border-white/14 bg-white/[0.06] px-2.5 py-1 text-[11px] text-white/85 transition-colors hover:border-white/30"
                >
                  {copiedAll ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  <span>{copiedAll ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadTxt}
                  className="inline-flex items-center gap-1 rounded-full border border-white/14 bg-white/[0.06] px-2.5 py-1 text-[11px] text-white/85 transition-colors hover:border-white/30"
                >
                  <Download className="h-3 w-3" />
                  <span>TXT</span>
                </button>
              </div>
            </div>

            <div className="tara-scroll max-h-72 divide-y divide-white/[0.06] overflow-y-auto">
              {displayKeys.map((key) => (
                <div key={key} className="flex items-center justify-between gap-3 px-4 py-3">
                  <span className="select-all font-mono text-sm tracking-[0.12em] text-white">
                    {key}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyOne(key)}
                    aria-label="Copy license"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/[0.05] text-white/80 transition-colors hover:border-white/35 hover:text-white"
                  >
                    {copiedKey === key ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Recent issued pool (compact glass rows, zero extra text) */}
        {isOwner && recentLicenses.length > 0 && (
          <section className="mt-5 w-full overflow-hidden rounded-3xl border border-white/10 bg-white/[0.025] backdrop-blur-2xl">
            <div className="flex items-center justify-between border-b border-white/8 px-4 py-2">
              <span className="font-mono text-[10px] tracking-widest text-white/40">
                {loadingList ? '…' : `${recentLicenses.length}`}
              </span>
              <button
                type="button"
                onClick={handleDownloadTxt}
                aria-label="Download TXT"
                className="rounded-full p-1 text-white/45 transition-colors hover:text-white"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="tara-scroll max-h-60 divide-y divide-white/[0.05] overflow-y-auto">
              {recentLicenses.map((item) => {
                const dotClass =
                  item.status === 'unused'
                    ? 'bg-emerald-400'
                    : item.status === 'used'
                      ? 'bg-rose-400'
                      : 'bg-zinc-500';
                return (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-2 px-4 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClass}`} />
                      <span className="truncate font-mono text-xs tracking-[0.09em] text-white/85">
                        {item.key}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void handleCopyOne(item.key)}
                        aria-label="Copy"
                        className="flex h-7 w-7 items-center justify-center rounded-full text-white/55 transition-colors hover:bg-white/10 hover:text-white"
                      >
                        {copiedKey === item.key ? (
                          <Check className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </button>
                      {item.status !== 'revoked' && (
                        <button
                          type="button"
                          onClick={() => void handleRevoke(item.key)}
                          aria-label="Revoke"
                          className="flex h-7 w-7 items-center justify-center rounded-full text-white/40 transition-colors hover:bg-red-500/15 hover:text-red-300"
                        >
                          <Ban className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

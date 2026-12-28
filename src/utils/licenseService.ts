import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  auth,
  db,
  handleFirestoreError,
  LICENSE_KEY_REGEX,
  MAX_LICENSE_QUOTA,
  OperationType,
} from '../firebase';

const DEVICE_ID_STORAGE_KEY = 'tara_device_id_v1';
const UNLOCK_STORAGE_KEY = 'tara_license_unlock_v1';
const KEY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export interface LicenseRecord {
  key: string;
  ownerUid: string;
  status: 'unused' | 'used' | 'revoked';
  boundDeviceId: string;
  createdAt?: Timestamp | null;
  redeemedAt?: Timestamp | null;
  batchId?: string;
}

export interface StoredUnlock {
  key: string;
  deviceId: string;
  verifiedAt: number;
}

export type RedeemResult =
  | { ok: true; key: string }
  | { ok: false; reason: 'invalid_format' | 'not_found' | 'already_used' | 'revoked' | 'network' };

function randomSegment(length: number): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += KEY_ALPHABET[bytes[i] % KEY_ALPHABET.length];
  }
  return out;
}

export function generateLicenseKey(): string {
  return `TARA-${randomSegment(4)}-${randomSegment(4)}-${randomSegment(4)}`;
}

export function normalizeLicenseKey(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (LICENSE_KEY_REGEX.test(cleaned)) return cleaned;
  const alnum = cleaned.replace(/-/g, '').replace(/^TARA/, '');
  if (alnum.length === 12) {
    return `TARA-${alnum.slice(0, 4)}-${alnum.slice(4, 8)}-${alnum.slice(8, 12)}`;
  }
  return cleaned;
}

export function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{12,128}$/.test(existing)) {
      return existing;
    }
    const generated = `DEV-${randomSegment(8)}-${randomSegment(8)}`;
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `DEV-${randomSegment(8)}-${randomSegment(8)}`;
  }
}

export function loadStoredUnlock(): StoredUnlock | null {
  try {
    const raw = localStorage.getItem(UNLOCK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredUnlock>;
    if (
      typeof parsed.key === 'string' &&
      LICENSE_KEY_REGEX.test(parsed.key) &&
      typeof parsed.deviceId === 'string' &&
      parsed.deviceId.length >= 12
    ) {
      return {
        key: parsed.key,
        deviceId: parsed.deviceId,
        verifiedAt: typeof parsed.verifiedAt === 'number' ? parsed.verifiedAt : Date.now(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveStoredUnlock(key: string, deviceId: string): void {
  try {
    const payload: StoredUnlock = { key, deviceId, verifiedAt: Date.now() };
    localStorage.setItem(UNLOCK_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage failures
  }
}

export function clearStoredUnlock(): void {
  try {
    localStorage.removeItem(UNLOCK_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function isVerifiedAdmin(): boolean {
  const user = auth.currentUser;
  return Boolean(user && user.emailVerified && user.email === ADMIN_EMAIL);
}

export async function fetchLicenseCounter(): Promise<number> {
  if (!isVerifiedAdmin()) return 0;
  const path = 'license_meta/counter';
  try {
    const snap = await getDoc(doc(db, 'license_meta', 'counter'));
    if (!snap.exists()) return 0;
    const data = snap.data() as { issuedCount?: number };
    return typeof data.issuedCount === 'number' ? data.issuedCount : 0;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function listRecentLicenses(maxItems = 80): Promise<LicenseRecord[]> {
  const user = auth.currentUser;
  if (!user || !isVerifiedAdmin()) return [];
  const path = 'licenses';
  try {
    const q = query(
      collection(db, 'licenses'),
      where('ownerUid', '==', user.uid),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => d.data() as LicenseRecord);
    rows.sort((a, b) => {
      const am = a.createdAt?.toMillis?.() ?? 0;
      const bm = b.createdAt?.toMillis?.() ?? 0;
      return bm - am;
    });
    return rows;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function mintLicenses(count: number): Promise<{ keys: string[]; issuedCount: number }> {
  const user = auth.currentUser;
  if (!user || !isVerifiedAdmin()) {
    throw new Error('Only the verified owner can generate license keys.');
  }

  const safeCount = Math.max(1, Math.min(500, Math.floor(count)));
  const currentIssued = await fetchLicenseCounter();
  if (currentIssued + safeCount > MAX_LICENSE_QUOTA) {
    throw new Error(`Maximum license quota (${MAX_LICENSE_QUOTA.toLocaleString()}) reached.`);
  }

  const batchId = `B-${randomSegment(6)}`;
  const keys: string[] = [];
  const uniqueSet = new Set<string>();
  while (uniqueSet.size < safeCount) {
    const candidate = generateLicenseKey();
    if (!uniqueSet.has(candidate)) {
      uniqueSet.add(candidate);
      keys.push(candidate);
    }
  }

  const CHUNK_SIZE = 200;
  try {
    for (let i = 0; i < keys.length; i += CHUNK_SIZE) {
      const slice = keys.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const key of slice) {
        batch.set(doc(db, 'licenses', key), {
          key,
          ownerUid: user.uid,
          status: 'unused',
          boundDeviceId: '',
          batchId,
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }

    const nextIssued = currentIssued + keys.length;
    const counterRef = doc(db, 'license_meta', 'counter');
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(counterRef);
      if (!snap.exists()) {
        tx.set(counterRef, {
          ownerUid: user.uid,
          issuedCount: keys.length,
          maxQuota: MAX_LICENSE_QUOTA,
          updatedAt: serverTimestamp(),
        });
      } else {
        const prev = Number((snap.data() as { issuedCount?: number }).issuedCount || 0);
        tx.update(counterRef, {
          issuedCount: Math.min(MAX_LICENSE_QUOTA, prev + keys.length),
          updatedAt: serverTimestamp(),
        });
      }
    });

    return { keys, issuedCount: nextIssued };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'licenses');
  }
}

export async function revokeLicense(key: string): Promise<void> {
  if (!isVerifiedAdmin()) {
    throw new Error('Only the verified owner can revoke licenses.');
  }
  const path = `licenses/${key}`;
  try {
    await updateDoc(doc(db, 'licenses', key), {
      status: 'revoked',
      boundDeviceId: '',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function redeemLicenseKey(rawKey: string): Promise<RedeemResult> {
  const key = normalizeLicenseKey(rawKey);
  if (!LICENSE_KEY_REGEX.test(key)) {
    return { ok: false, reason: 'invalid_format' };
  }

  const deviceId = getOrCreateDeviceId();
  const ref = doc(db, 'licenses', key);

  try {
    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        return { ok: false, reason: 'not_found' } as RedeemResult;
      }

      const data = snap.data() as LicenseRecord;
      if (data.status === 'revoked') {
        return { ok: false, reason: 'revoked' } as RedeemResult;
      }

      if (data.status === 'used') {
        if (data.boundDeviceId === deviceId) {
          saveStoredUnlock(key, deviceId);
          return { ok: true, key } as RedeemResult;
        }
        return { ok: false, reason: 'already_used' } as RedeemResult;
      }

      // First-time atomic single-device lock!
      tx.update(ref, {
        status: 'used',
        boundDeviceId: deviceId,
        redeemedAt: serverTimestamp(),
      });
      return { ok: true, key } as RedeemResult;
    });

    if (result.ok) {
      saveStoredUnlock(key, deviceId);
    }
    return result;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/permission/i.test(msg)) {
      return { ok: false, reason: 'already_used' };
    }
    return { ok: false, reason: 'network' };
  }
}

export async function verifyStoredLicense(): Promise<'valid' | 'invalid' | 'offline'> {
  const stored = loadStoredUnlock();
  const currentDeviceId = getOrCreateDeviceId();
  if (!stored || stored.deviceId !== currentDeviceId) {
    return 'invalid';
  }
  try {
    const snap = await getDoc(doc(db, 'licenses', stored.key));
    if (!snap.exists()) {
      clearStoredUnlock();
      return 'invalid';
    }
    const data = snap.data() as LicenseRecord;
    if (data.status === 'revoked' || data.boundDeviceId !== currentDeviceId) {
      clearStoredUnlock();
      return 'invalid';
    }
    saveStoredUnlock(stored.key, currentDeviceId);
    return 'valid';
  } catch {
    // Allow brief offline grace if already genuinely unlocked on this exact device
    return 'offline';
  }
}

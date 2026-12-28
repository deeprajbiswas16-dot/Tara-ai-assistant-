# Security Specification — TARA AI 2.0 & Free License

## 1. Data Invariants
1. **Single-Issuer Control:** Only the verified owner account (`deeprajbiswas16@gmail.com` with `email_verified == true`) can mint, list, revoke, or delete license keys in `/licenses/{keyId}` and update `/license_meta/counter`.
2. **One License = One Device (Terminal Lock):** A license starts as `status: "unused"` and `boundDeviceId: ""`. It can transition to `status: "used"` with a valid `boundDeviceId` (length 12–128) **exactly once** via an atomic transaction. Once `used` or `revoked`, non-admin clients cannot reset, overwrite, or steal the key.
3. **No Bulk Scraping / Enumeration:** `allow list` on `/licenses` is strictly restricted to the verified admin querying their own `ownerUid`. Buyers can only `get` the exact 12-character random key (`3.2e21` search space) they enter.
4. **Strict Zero-PII Records:** License documents store zero email addresses, phone numbers, names, or physical addresses.
5. **Immutable Identity & Timestamps:** `key`, `ownerUid`, and `createdAt` cannot change after creation; `createdAt`, `redeemedAt`, and `updatedAt` must equal `request.time`.

## 2. Dirty Dozen Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unauthorized Mint:** Non-admin user tries `create /licenses/TARA-AAAA-BBBB-CCCC` → DENIED.
2. **Spoofed Admin Email:** Unverified token (`email_verified: false`) with `email: "deeprajbiswas16@gmail.com"` tries `create` → DENIED.
3. **Shadow Field Injection:** Admin or buyer sends extra ghost field `{ isPro: true }` on create/update → DENIED.
4. **Key Mismatch:** Document ID `TARA-1111-2222-3333` with `key: "TARA-9999-8888-7777"` → DENIED.
5. **Double-Use / Hijack:** Buyer tries to claim an already `used` license with a second `boundDeviceId` → DENIED.
6. **State Reset:** Buyer tries to update `status: "used"` back to `status: "unused"` → DENIED.
7. **Revoked Key Bypass:** Buyer tries to claim a `revoked` license → DENIED.
8. **Malformed Device ID:** Buyer sends `boundDeviceId: "a"` (< 12 chars) or `"<script>alert(1)</script>"` → DENIED.
9. **Immutable Tampering:** Buyer tries to alter `ownerUid`, `key`, or `createdAt` while claiming → DENIED.
10. **Fake Timestamp:** Client supplies `redeemedAt: "2020-01-01T00:00:00Z"` instead of `request.time` → DENIED.
11. **License Scraping:** Non-admin runs `list /licenses` without owning them → DENIED.
12. **Quota Poisoning:** Non-admin tries `update /license_meta/counter` or admin sets `issuedCount: 1000001` or decrements `issuedCount` → DENIED.

# Security Specification — FolioMint Firestore Rules

## Data Invariants
1. All user CV profile data (`users/{userId}/private/profile`) contains PII (email, phone, address) and may only be read or written by the authenticated owner whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. Saved tailored resumes (`users/{userId}/savedResumes/{resumeId}`) belong strictly to `userId`; no cross-user reads, listings, or writes are permitted.
3. Every document enforces strict `keys().hasAll(...)` and `keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update, immutable `ownerId` and `createdAt`, and server-enforced `request.time` timestamps.

## Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read on `/users/u1/private/profile`.
2. Unauthenticated write on `/users/u1/savedResumes/r1`.
3. Cross-user read on `/users/u1/private/profile` authenticated as `u2`.
4. Cross-user list on `/users/u1/savedResumes` authenticated as `u2`.
5. Unverified email user (`email_verified: false`) attempting create on `/users/u1/private/profile`.
6. Identity spoofing: `u1` creating `/users/u1/private/profile` with `ownerId: "u2"`.
7. Shadow field injection: `u1` adding `isAdmin: true` to `profile` or `savedResumes`.
8. Oversized document ID (`1500` chars) on `/users/u1/savedResumes/{longId}`.
9. Forged timestamp on create (`createdAt` != `request.time`).
10. Immutable field mutation on update (`ownerId` or `createdAt` changed).
11. Unbounded array injection (`skills` with 200 items or `experiences` with 100 items).
12. Value poisoning: setting `defaultSummary` to a non-string or a 20,000-character string.

# Security Specification — Cadence Habit Tracker

## Data Invariants

1. **Owner-Only Isolation**: Every document in `users/{userId}`, `users/{userId}/habits/{habitId}`, and `users/{userId}/months/{monthKey}` belongs exclusively to a single verified Firebase Auth user (`request.auth.uid == userId && request.auth.token.email_verified == true`).
2. **No PII in Firestore**: User profiles store only `displayName`, `theme`, and `weekStart` (no email, phone, or address fields).
3. **Immutable Identity & Creation Timestamps**: `userId`, `id`, `monthKey`, and `createdAt` can never be mutated after creation.
4. **Server-Side Timestamps**: `createdAt` (on create) and `updatedAt` (on create/update) must strictly equal `request.time`.
5. **Bounded Types & Sizes**: Every string, ID, integer target, and monthly log map is strictly bounded. No shadow/extra keys are permitted on create or update.
6. **Master Gate**: Habits and month logs require the parent `users/{userId}` document to match ownership.
7. **Zero Blanket List Access**: Collection listing requires `isVerifiedOwner(userId) && resource.data.userId == request.auth.uid`. `users` listing is completely denied.

## The "Dirty Dozen" Attack Payloads

1. **Unauthenticated read** of `/users/alice/habits/h_read` → `PERMISSION_DENIED`.
2. **Unverified email write** (`email_verified: false`) creating `/users/alice` → `PERMISSION_DENIED`.
3. **Cross-user spoof**: Bob tries to `get` or `list` `/users/alice/habits` → `PERMISSION_DENIED`.
4. **Identity spoofing on create**: Bob creates `/users/bob/habits/h_x` with `userId: "alice"` → `PERMISSION_DENIED`.
5. **Shadow field injection**: Alice creates `/users/alice/habits/h_x` with extra field `isAdmin: true` → `PERMISSION_DENIED`.
6. **Value poisoning on update**: Alice updates `title` to a 200-char string → `PERMISSION_DENIED`.
7. **Out-of-range weekly goal**: Alice sets `goalType: "weekly"` with `targetPerPeriod: 12` → `PERMISSION_DENIED`.
8. **Invalid ID poisoning**: Alice creates `/users/alice/habits/bad id with spaces!!!` → `PERMISSION_DENIED`.
9. **Client timestamp forgery**: Alice creates a habit with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time` → `PERMISSION_DENIED`.
10. **Immutable field tampering**: Alice updates `createdAt` or `userId` on an existing habit → `PERMISSION_DENIED`.
11. **Oversized month bucket**: Alice writes `/users/alice/months/2026-12` with 32 date keys in `entries` → `PERMISSION_DENIED`.
12. **Malformed month key**: Alice writes `/users/alice/months/2026-13` → `PERMISSION_DENIED`.

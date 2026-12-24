# Security Specification — sweetener Firestore Rules

## 1. Data Invariants

1. **Public Catalog Integrity**: Only verified channel admins (`admins/{uid}` or verified owner email `ariana.zamora1999@gmail.com`) may create, update, or delete `/subliminals/{id}`.
2. **PII Isolation**: User email addresses and private listening goals live strictly inside `/users/{userId}/privateProfile/{profileId}` and are readable/writable only by `request.auth.uid == userId`.
3. **Custom Request Ownership & Workflow**: A signed-in verified user can create a `/customRequests/{id}` only with `ownerId == request.auth.uid` and `status == 'pending'`. Only admins can move status across `'scripting'`, `'layering'`, and `'delivered'`. Users can only edit details while `'pending'` or cancel. Terminal states `'delivered'` and `'cancelled'` cannot be modified by non-admins.
4. **Private Subcollections**: Every document under `/users/{userId}/{subcollection}/{docId}` requires `request.auth.uid == userId` and `incoming().ownerId == userId` with immutable `ownerId` and `createdAt`.
5. **Community Results Safety**: `/communityResults/{id}` never stores emails, phone numbers, or real names; public list queries strictly require `resource.data.approved == true` (or ownership/admin check).
6. **Temporal Integrity & Strict Keys**: Every `create` enforces `keys().hasAll(...) && keys().hasOnly(...)` and `createdAt == request.time && updatedAt == request.time`. Every `update` enforces `diff().affectedKeys().hasOnly(...)` and `updatedAt == request.time`.

## 2. The "Dirty Dozen" Attack Payloads

1. **Spoofed Owner ID on Custom Request**: `{ ownerId: "victim-uid", status: "pending", ... }` -> DENIED (`ownerId == request.auth.uid`).
2. **Status Shortcut on Create**: `{ ownerId: "me", status: "delivered", ... }` -> DENIED (`status == 'pending'`).
3. **Shadow Field Injection**: `{ ...validPlaylist, isAdmin: true }` -> DENIED (`keys().hasOnly(...)`).
4. **Non-Admin Subliminal Publish**: POST `/subliminals/fake` by regular user -> DENIED (`isAdmin()`).
5. **Unverified Admin Email Spoof**: JWT with `email: "ariana.zamora1999@gmail.com", email_verified: false` -> DENIED (`email_verified == true`).
6. **Cross-User Private Profile Read**: GET `/users/alice/privateProfile/info` by `bob` -> DENIED (`isOwner(userId)`).
7. **Unbounded Array Bomb**: Playlist with `subliminalIds` containing 100 items -> DENIED (`size() <= 50`).
8. **Poisoned Document ID**: CREATE `/users/me/playlists/../../admin$$bad` -> DENIED (`isValidId(playlistId)`).
9. **Client-Forged Timestamp**: CREATE journal entry with `createdAt: "2020-01-01T00:00:00Z"` -> DENIED (`createdAt == request.time`).
10. **Terminal Request Reopen**: UPDATE delivered custom request back to `'pending'` by customer -> DENIED (terminal state lock).
11. **Oversized Journal Body**: Journal entry `body` of 20,000 characters -> DENIED (`size() <= 4000`).
12. **Blanket Unapproved Community Listing**: LIST `/communityResults` without `approved == true` by guest -> DENIED (`resource.data.approved == true`).

# Security Specification — Atelier Digital Closet

## Data Invariants
1. Every document under `users/{userId}` and its subcollections (`preferences`, `avatars`, `wardrobe`, `savedOutfits`, `outfitHistory`, `feedback`, `generationSessions`) belongs strictly to `userId` and requires `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. Every document ID path variable must satisfy `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars) on single-doc operations.
3. Every `ownerId` field must equal `request.auth.uid` on create and remain immutable on update.
4. `createdAt` must equal `request.time` on create and remain immutable on update; `updatedAt` must equal `request.time` on create/update.
5. No Base64 image blobs may be stored inside Firestore wardrobe documents (`imageRef.size() <= 300`).
6. No shadow fields or arbitrary extra keys are allowed on create (`keys().hasOnly(...)`) or update (`diff(existing()).affectedKeys().hasOnly(...)`).
7. All arrays are strictly bounded in size and validate element type on index 0 when non-empty.
8. `allow list` rules explicitly enforce `resource.data.ownerId == request.auth.uid` in addition to path ownership.

## Dirty Dozen Payloads (Expected: PERMISSION_DENIED)
1. Cross-user wardrobe read: User B attempts `get /users/userA/wardrobe/item1`.
2. Cross-user outfit list: User B attempts `list /users/userA/savedOutfits`.
3. Owner spoofing on create: User A creates `/users/userA/wardrobe/item1` with `ownerId: "userB"`.
4. Unverified email write: User A with `email_verified: false` creates `/users/userA/wardrobe/item1`.
5. Shadow field injection: User A creates wardrobe item with `{ ..., isAdmin: true }`.
6. Owner mutation on update: User A updates wardrobe item changing `ownerId` to `"userB"`.
7. Timestamp forgery: User A creates outfit with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
8. Base64 image poisoning: User A writes a 50KB `data:image/jpeg;base64,...` string into `imageRef`.
9. Document ID poisoning: User A writes `/users/userA/wardrobe/` with a 200-char ID containing invalid characters.
10. Unbounded array poisoning: User A writes 50 items into `styleTags`.
11. Invalid formality type/range: User A writes `formality: 99` or `formality: "high"`.
12. Profile PII cross-read: User B reads `/users/userA` containing `email`.

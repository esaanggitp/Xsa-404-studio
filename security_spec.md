# KisahStudio Security Specification (Payload-First TDD)

## 1. Data Invariants
1. A `UserProfile` at `/users/{userId}` can only be read, created, or updated by the authenticated verified user whose `request.auth.uid == userId`.
2. A `WatermarkPreset` at `/users/{userId}/watermarkPresets/{presetId}` must have `ownerId == userId == request.auth.uid`, valid `mode` (`text` or `image`), bounded `opacity` (`0.05..1.0`) and `scale` (`0.4..2.0`), and bounded `imageDataUrl` (`<= 160000` chars).
3. A `StoryProject` at `/users/{userId}/projects/{projectId}` must have `ownerId == userId == request.auth.uid`, bounded `seoTags` (`<= 15`), and immutable `id`, `ownerId`, and `createdAt`.
4. A `StoryScene` at `/users/{userId}/projects/{projectId}/scenes/{sceneId}` must belong to an existing parent `StoryProject` owned by `request.auth.uid` (verified via `get()`), with matching `projectId` and `ownerId`.
5. An `AllowedUser` at `/allowedUsers/{emailId}` can only be listed, created, updated, or deleted by the verified studio admin (`djez302@gmail.com`), with optional `rateLimitPerHour` strictly bounded to integers between `5` and `1000`. A non-admin verified user may only `get` their own `{emailId}` document (`emailId == request.auth.token.email.lower()`) to verify access, preventing cross-user email scraping.
6. All writes require `request.auth != null` and `request.auth.token.email_verified == true`.
7. All server timestamps (`createdAt` on create, `updatedAt` on create/update) must strictly equal `request.time`.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Read/Write**: `GET /users/alice/projects/p1` with `auth = null`.
2. **Cross-Tenant Read**: `GET /users/alice/projects/p1` signed in as `bob`.
3. **Cross-Tenant List Scraping**: `LIST /users/alice/watermarkPresets` signed in as `bob`.
4. **Unverified Email Write**: `CREATE /users/alice/projects/p1` with `email_verified: false`.
5. **Identity Spoofing on Create**: `CREATE /users/bob/projects/p1` signed in as `bob` with `ownerId: "alice"`.
6. **Shadow / Ghost Field Injection**: `CREATE /users/alice/projects/p1` with extra `{ isAdmin: true }`.
7. **ID Poisoning**: `CREATE /users/alice/projects/../../../etc` or 300-char ID string.
8. **Update-Gap Value Poisoning**: `UPDATE /users/alice/projects/p1` changing `aspectRatio` to `"4:3"` or `seoTitle` to 10KB string, or `UPDATE /allowedUsers/bob@gmail.com` with `rateLimitPerHour: 99999` or `-1`.
9. **Immutable Field Tampering**: `UPDATE /users/alice/projects/p1` attempting to alter `ownerId` or `createdAt`.
10. **Timestamp Spoofing**: `CREATE /users/alice/watermarkPresets/w1` with client-supplied past `createdAt` instead of `request.time`.
11. **Orphaned Scene Write**: `CREATE /users/alice/projects/nonexistent/scenes/s1` when parent project does not exist.
12. **Unbounded Array / Payload Exhaustion**: `CREATE /users/alice/projects/p1` with 25 `seoTags` or `svgMarkup > 36000` chars.
13. **Allowlist Privilege Escalation**: `CREATE /allowedUsers/attacker@gmail.com` or `LIST /allowedUsers` by non-admin user `attacker@gmail.com`.


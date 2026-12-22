# Thato Hair Salon Security Specification

## 1. Data Invariants

1. **Identity & PII Isolation**: Private contact fields (`email`, `phone`) live exclusively in `/users/{userId}`, `/leads/{leadId}`, and `/appointments/{appointmentId}`. Public member discovery (`Who Just Joined`) reads exclusively from `/usersPublic/{userId}`, which contains no email, phone, or physical address.
2. **Owner & Admin Access**: Clients may only read/update their own `/users/{userId}`, `/appointments/{appointmentId}`, `/leads/{leadId}`, and `/chats/{chatId}`. Only verified salon admins (`richardschofield098@gmail.com` with `email_verified == true`, or listed in `/admins/{uid}`) may access all client records and assign `'admin'` roles.
3. **Strict Temporal Integrity**: Every `createdAt` and `joinedAt` equals `request.time` on creation and is immutable thereafter. Every `updatedAt` equals `request.time` on update.
4. **Master Gate & Atomicity on Live Chat**: Messages under `/chats/{chatId}/messages/{messageId}` require the parent `/chats/{chatId}` document to exist, match `clientId == request.auth.uid` (or `isAdmin()`), and update the parent thread's `updatedAt` and `lastMessage` atomically using `getAfter(...)`.
5. **Terminal State Locking**: Appointments reaching `status == 'completed'` cannot be altered by non-admin users.
6. **Public Editorial Separation**: `/blogPosts/{postId}` only allows public reads/lists when `published == true`. Drafts are restricted to their `authorId` or `isAdmin()`.
7. **Schema & Size Boundaries**: Every write passes its `isValid*` helper checking exact allowed/required keys, types, enums, regexes, and `maxLength` bounds synced verbatim from `firebase-blueprint.json`.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Self-Assigned Admin Role** (`usersPublic/user1` create with `role: 'admin'` by non-admin). -> `PERMISSION_DENIED`
2. **Spoofed Admin Email** (`leads` list with `token.email: 'richardschofield098@gmail.com'`, `email_verified: false`). -> `PERMISSION_DENIED`
3. **Cross-User Private PII Read** (`users/victim` get by `attacker`). -> `PERMISSION_DENIED`
4. **Shadow Field Injection on Lead Create** (`leads/lead1` with extra `isVerified: true`). -> `PERMISSION_DENIED`
5. **Forged Lead Owner** (`leads/lead1` create with `ownerId: 'victim'`). -> `PERMISSION_DENIED`
6. **Invalid Social Platform Enum** (`leads/lead1` create with `socialPlatform: 'MySpace'`). -> `PERMISSION_DENIED`
7. **Client-Forged Timestamp** (`appointments/appt1` create with `createdAt: '2020-01-01T00:00:00Z'`). -> `PERMISSION_DENIED`
8. **Modifying Completed Appointment** (`appointments/appt1` update setting `status: 'cancelled'` when existing `status == 'completed'` by non-admin). -> `PERMISSION_DENIED`
9. **Oversized ID Poisoning** (`leads/<200-char-id>` create). -> `PERMISSION_DENIED`
10. **Blanket Unscoped Lead List** (`leads` list query without `ownerId == auth.uid` by non-admin). -> `PERMISSION_DENIED`
11. **Chat Impersonation** (`chats/victim/messages/m1` create with `senderRole: 'admin'` by non-admin). -> `PERMISSION_DENIED`
12. **Reading Unpublished Blog Draft** (`blogPosts/draft1` get with `published: false` by anonymous/other user). -> `PERMISSION_DENIED`

## 3. Verification Runner

See `DRAFT_firestore.rules` -> ESLint security rules check -> `firestore.rules` production deployment.

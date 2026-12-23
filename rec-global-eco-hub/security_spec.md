# Security Specification — Rec Global Eco (MTC Grupa)

## 1. Data Invariants
1. **Default-Deny Catch-All**: Every undefined Firestore path denies all reads and writes.
2. **RBAC Privilege Isolation**: Admin status is derived strictly from the trusted `/admins/{uid}` lookup OR verified bootstrapped admin email (`rec.global2@gmail.com` with `email_verified == true`). A non-admin user can never create or update their profile with `role: "admin"` or write to `/admins`.
3. **PII Isolation**: `/users/{userId}` and `/orders/{orderId}` contain emails, addresses, phone numbers, and NIP numbers. Read (`get` and `list`) is strictly limited to `owner` (`userId == request.auth.uid`) or `isAdmin()`.
4. **Fleet Visibility**: Public/demo visitors may only read `fleetUnits` with `visibility == 'public'`. Verified clients may read `'public'`, `'client'`, or units where `assignedClientId == request.auth.uid`. Internal units are admin-only.
5. **Relational Integrity**: Every `workReport` MUST reference an existing `fleetUnits/{unitId}` document on creation, set `authorId == request.auth.uid`, and start with `status == 'pending'` (unless created by an admin).
6. **Terminal State Locking**: Once a `workReport` reaches `'approved'` or `'rejected'`, or an `order` reaches `'delivered'` or `'cancelled'`, non-admin updates are strictly rejected.
7. **Temporal Integrity & Immutability**: `createdAt == request.time` on create; `updatedAt == request.time` on create and update; `createdAt`, `uid`/`userId`/`authorId` are immutable on update.
8. **Bounded Arrays & String Limits**: Every string checks `.size()` bounds; `galleryUrls.size() <= 6`; `items.size() >= 1 && items.size() <= 25`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Assigned Admin**: Client creates `/users/{uid}` with `role: "admin"`. -> `PERMISSION_DENIED`.
2. **Role Escalation Update**: Client updates `/users/{uid}` changing `role` from `"client"` to `"admin"`. -> `PERMISSION_DENIED`.
3. **Shadow Field Injection**: Client creates `/orders/{id}` with extra ghost field `isPaid: true`. -> `PERMISSION_DENIED`.
4. **Email Spoofing**: Unverified token (`email_verified: false`) matching admin email calls `list` on `/operationalLogs`. -> `PERMISSION_DENIED`.
5. **Cross-Tenant PII Read**: Client A calls `get` on `/users/clientB` or `/orders/orderOfClientB`. -> `PERMISSION_DENIED`.
6. **Orphan Work Report**: Client creates `/workReports/{id}` with nonexistent `unitId: "ghost_unit"`. -> `PERMISSION_DENIED`.
7. **Auto-Approved Work Report**: Client creates `/workReports/{id}` with `status: "approved"`. -> `PERMISSION_DENIED`.
8. **Terminal State Tampering**: Client modifies `/orders/{id}` after status became `"delivered"`. -> `PERMISSION_DENIED`.
9. **Identity Spoofing on Order**: Client A creates `/orders/{id}` with `userId: "clientB"`. -> `PERMISSION_DENIED`.
10. **ID Poisoning**: Write to `/products/` with 200-character document ID containing spaces/`$`. -> `PERMISSION_DENIED`.
11. **Backdated Timestamp**: Create `/workReports/{id}` with client timestamp instead of `request.time`. -> `PERMISSION_DENIED`.
12. **Client Scraping Admin Connectors**: Non-admin calls `list` on `/apiConnectors`. -> `PERMISSION_DENIED`.

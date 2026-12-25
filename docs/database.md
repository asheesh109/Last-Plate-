# Database contract

The application always supplies dbName the_last_plate to Mongoose, overriding the URI path. Integration tests supply a new tlp_test_ database with a random suffix. No default-database migration runs. MongoDB must support multi-document transactions. The Atlas connection is reused across requests and disconnected on termination. Startup awaits collection and index initialization.

```mermaid
erDiagram
  USER ||--o| ORGANIZATION : profiles
  USER ||--o{ DONATION : offers
  DONATION ||--o{ RESERVATION : attempts
  USER ||--o{ RESERVATION : claims
  RESERVATION ||--o| VERIFICATION_RECORD : checked
  DONATION ||--o{ ACTIVITY : records
  USER ||--o{ ACTIVITY : performs
```

## Stored documents

All documents have ObjectId _id, UTC createdAt and updatedAt dates and a Mongoose version key. Cross-document keys are canonical string forms of ObjectIds. The server supplies them. MongoDB does not enforce foreign keys. Text declarations are trimmed, nonempty and at most 500 characters unless otherwise noted. Required fields precede optional state-specific fields.

| Collection           | Fields                                                                                                                                                                                                                                                                                                                     | Indexes and access                                                                                                                                   |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| users                | Normalized email, bcrypt hash, donor/ngo/admin role, numeric session version default 0                                                                                                                                                                                                                                     | Unique email. Hash excluded by default. Session lookup by ID.                                                                                        |
| organizations        | Unique owner, name ≤90, area ≤80, role, location Point, radius (0,200] km, capacity integer 1–100000, accepted category strings, verified default false. Optional reviewedAt Date and reviewedBy string                                                                                                                    | One profile per login. Admin lists rescue profiles. Donor collection settings are ignored.                                                           |
| donations            | Donor ID and name, title ≤100, description, category, diet, servings integer 1–100000, prepared and deadline Dates, storage, handling, packaging, allergens, instructions, area, location Point, status default AVAILABLE, reported default false. Optional ngo, agency, reservation, verifiedAt, handoverAt, reportReason | Compound location 2dsphere and status for discovery. Donor or NGO plus descending updatedAt for workspace feeds. Status and deadline for expiration. |
| reservations         | Donation, donor, NGO, state, active default true, optional reason. State is RESERVED, RELEASED, PICKED_UP, DISTRIBUTED, REJECTED, CANCELLED or EXPIRED                                                                                                                                                                     | Unique donation only while active. NGO and descending creation time index for history. Releases and final outcomes are inactive.                     |
| verification_records | Unique reservation, NGO, donation, boolean handling, packaging, allergens and procedure checks                                                                                                                                                                                                                             | Only the assigned team can submit. All checks must be true at the API boundary. One record per attempt.                                              |
| activities           | Donation, title, actor identifier or system, action, at Date default now and optional reason                                                                                                                                                                                                                               | Donation and descending at index. Append-only through services.                                                                                      |

GeoJSON points use longitude first in [−180,180], latitude second in [−90,90]. Dates enter as ISO timestamps with offsets, persist in UTC and display in the browser's local time. Histories are paginated separately to avoid growing parent arrays.

## Integrity and retention

A conditional update on the donation arbitrates competing claims. The transaction writes one reservation and one event. Retry after a concurrent write observes the latest state and cannot reserve a second time. A partial unique index independently guards against two active bookings. Checklist uniqueness prevents repeated verification. Subsequent transitions check the current state and booking. Impact derives from donation records, so retrying distribution cannot add another impact entry.

No public hard-delete or automatic history deletion is implemented. Store fictional records only. Establish retention, erasure, backup, privacy and access-audit procedures before handling real participant data. Substring searches and offset pages may become expensive. Use measured query plans to decide on search indexes, keyset pagination and summarized counters.

# The Last Plate architecture

A single Express API and a React browser client share TypeScript and Zod definitions. Keeping booking, checks, events and counters in one service lets a MongoDB transaction cover each change without distributed coordination. The API adapter in server/src/app.ts defines HTTP routes and maps input to services. Auth and shared persistence live alongside the modules. The organizations module owns approval and role checks, donations handles visibility and history, matching owns eligibility and ranking, reservations owns state transitions including verification and moderation, and analytics owns counts. This groups operations that share a transaction.

## Request paths

```mermaid
flowchart LR
  UI[React Router and forms] --> Q[TanStack Query]
  Q --> C[Same-origin JSON client]
  C --> M[Origin, session and input checks]
  M --> S[Role and domain services]
  S --> DB[(Atlas replica set)]
  DB --> S
  S --> R[Response or central error handler]
  R --> Q
  Q --> UI
```

1. The landing route renders without waiting for authentication. Registration creates a donor or NGO and an eight-hour session. Login restores role and organization from MongoDB. Missing profiles go to onboarding. NGOs require an administrator's approval before discovery. A polling identity query detects approval.
2. A donor posts validated food declarations and a point. The service takes identity from the cookie and writes the donation with a Listed event. Query invalidation updates the directory.
3. An approved organization requests nearby results. MongoDB returns eligible points ordered by a [documented score](matching.md). The map and list consume the same page. The client cannot override its stored origin or increase its permitted range.
4. A reservation transaction conditionally changes AVAILABLE to RESERVED and records the assigned organization, booking and event. A competitor receives 409. The client refetches after success and conflict. While the application is active, queries poll every 12 seconds. Browser throttling, network loss and server load can delay updates. The countdown is advisory.
5. The collector submits four checks. The donor confirms physical handover. The collector confirms pickup then distribution. Every step checks current state, actor and any applicable deadline. Timeline and reservation updates commit in the same transaction. A release clears the assignment and check references while retaining the previous attempt.
6. Analytics uses status grouping and facets, counts reservation attempts and counts reviewed NGOs. Only DISTRIBUTED contributes a completed rescue and estimated servings. The rate equals 100 times distributions divided by all attempts, rounded to one decimal or zero for no attempts. Released, unsuccessful and pending attempts remain in the denominator. Active donors have AVAILABLE, RESERVED or PICKED_UP work. Counts use the caller's scope except for network-wide approved NGO count. Separate read commands can observe adjacent versions under concurrent updates.

## State machine

```mermaid
stateDiagram-v2
  [*] --> AVAILABLE
  AVAILABLE --> RESERVED: eligible claim
  RESERVED --> AVAILABLE: release before handover
  RESERVED --> PICKED_UP: checklist then donor handover then NGO pickup
  PICKED_UP --> DISTRIBUTED: NGO confirms distribution
  AVAILABLE --> CANCELLED: donor or admin
  RESERVED --> CANCELLED: before handover
  RESERVED --> REJECTED: condition rejection or failed collection
  AVAILABLE --> EXPIRED: deadline reached
  RESERVED --> EXPIRED: deadline reached
```

Reporting flags a listing. Dismissal clears the flag and keeps the audit event. Suspension closes an eligible listing as CANCELLED. A donor cannot withdraw after confirming handover. A missed pickup requires a new listing after expiration. The workflow requires both physical confirmations before the deadline. Distribution may be recorded later. Rejection and failed collection share a terminal state with distinct event labels. A past deadline is excluded from discovery and checked in the atomic claim independently of materialization. Reads of lists, details, analytics and booking history materialize expired records in transactional batches. A large backlog will add latency. A scheduled sweeper could reduce read costs while keeping the write predicates.

## Engineering boundaries

The project coordinates fictional offers. It does not certify an organization, food, a specific handler, a delivery recipient or a legal procedure. The donor's declared pickup time is a logistics constraint. Receivers must independently evaluate the food and reject it when they cannot complete their checks. Real deployment requires validated procedures, local regulatory review and trained staff. No universal safety threshold is encoded.

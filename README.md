# The Last Plate

**Surplus Food Rescue Network** lets a caterer or restaurant offer a complete lot of surplus food to a nearby organization. A team can reserve a matching lot, check it in person, coordinate handover and record distribution. Donors can see the outcome without calling several teams to find out who is coming.

[Public page](docs/landing-1440.png) · [Mobile experience](docs/landing-390.png) · [Login](docs/login.png) · [Collection timeline](public/preview/timeline.png) · [Impact](public/preview/impact.png)

![Actual discovery view with fictional Mumbai and Navi Mumbai listings](public/preview/map.png)

## Features

- **Donors** publish surplus food with handling details, estimated servings and a pickup deadline. They can withdraw eligible listings and confirm handover.
- **Rescue organizations** compare nearby offers on a map or in a list, reserve a full lot, review conditions in person and record pickup and distribution.
- **Administrators** review organization profiles, investigate reports and suspend listings.
- **Rescue tracking** records every successful transition. Only confirmed distributions contribute to the estimated servings total.

## Review it locally

```sh
git clone https://github.com/asheesh109/Last-Plate-.git
cd Last-Plate-
```

Use Node 22.18+ in the 22.x line, npm, Chrome and a MongoDB replica set. Local verification used Node 22.24.0 for tooling. Use npm.cmd if PowerShell blocks npm.ps1.

1. Install dependencies and create a private configuration on a **fresh checkout**.

```sh
npm ci
npm run setup
```

npm install is also supported. Setup generates a fresh JWT secret and refuses to replace an existing .env. If this workspace is already configured, preserve .env.

2. **Atlas** is the database for this workspace. On a new checkout set MONGO_URI in .env to a development Atlas connection string, configure network access and give the database account access to the_last_plate. The API explicitly selects that database regardless of URI path. A database suffix in the URI is not a way to change the target. Tests also require permission to create and remove isolated tlp_test_ databases. Do not use production data.

   **Disposable alternative for CI or offline backend review.** Only with the local example URI, run docker compose up -d followed by npm run db to initialize a loopback replica set on port 27028. Skip both commands for Atlas.

3. Create fictional accounts and start the application.

```sh
npm run seed
npm run dev
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173). Use this exact origin. The frontend proxies /api to the Express server on loopback port 4100. [Readiness](http://127.0.0.1:5173/api/v1/health) checks the writable primary. Ctrl+C stops a foreground development session.

| Configuration | Meaning                                                                                     |
| ------------- | ------------------------------------------------------------------------------------------- |
| MONGO_URI     | Private MongoDB connection URI. Never expose it in a Vite variable.                         |
| JWT_SECRET    | Server signing key, at least 48 characters. Setup generates 48 random bytes encoded as hex. |
| ORIGIN        | Exact public origin without a trailing slash. Production requires HTTPS.                    |
| PORT          | Express port, 4100 by default. Keep the Vite proxy in sync.                                 |
| NODE_ENV      | development by default, test for Vitest, production enables Secure cookies.                 |

### Demonstration accounts

The seed writes independent random passwords to **.env.plate** in the repository root. Open that local file privately. Never publish it. The seed checks existing account credentials, skips existing fixture titles and never resets a password. If you lose the file, use a fresh development cluster or contact the environment owner. Sample offers expire. Create a new listing to exercise the workflow again.

| Login                   | Role                                   |
| ----------------------- | -------------------------------------- |
| wedding@example.test    | Marigold Wedding Kitchen, CBD Belapur  |
| restaurant@example.test | Harbour Table, Kurla                   |
| pantry@example.test     | Belapur Community Pantry, approved NGO |
| collective@example.test | Vashi Food Collective, approved NGO    |
| review@example.test     | Platform administrator                 |

Use separate browser profiles for different roles. Tabs in one profile share a cookie. These fictional accounts are for local demonstration. Public registration cannot create administrators.

### Walk through the 100-serving rescue

1. Sign in as the caterer and choose **List surplus food**. Describe a fictional 100-serving vegetarian meal, use a past preparation time and future pickup deadline, complete the declarations and retain the Belapur location.
2. Open **Discover** as each NGO. Filter by title and open the same listing. Compare the location shown before reservation with the assigned team's view after reservation.
3. Attempt to reserve from both sessions before the next refresh. Only one succeeds. A stale claim returns 409. The browser test coordinates these requests deterministically.
4. In the winning session, review the four collection checks. For this fictional scenario complete them. In the donor session confirm handover. The NGO then confirms pickup and distribution.
5. Check the six timeline entries and the change in both Impact views. Only confirmed distributions count. For an alternative outcome, release before handover, reject during inspection or report a listing to the administrator.

For new accounts, choose a role at /register, then enter a profile at /onboarding. A donor can publish immediately after setup. A rescue organization waits for the administrator to approve its profile in **Organizations**. Signed-in visitors to login or registration are redirected to their workspace. The landing page remains public.

## Engineering

React, TypeScript, Vite, Tailwind, React Router, React Hook Form, Zod and TanStack Query power the client. Leaflet displays OpenStreetMap tiles alongside a list. Node, Express, Mongoose and MongoDB Atlas provide the API. Helmet, bcrypt, signed cookies, structured Pino logs and server-side permissions protect the main flows.

```mermaid
flowchart LR
  Browser[React pages] --> Query[TanStack Query]
  Query --> Client[JSON client]
  Client --> API[Express and session checks]
  API --> Services[Validation and role services]
  Services --> Mongo[(Atlas)]
  Mongo --> Services
  Services --> Result[Response and invalidation]
  Result --> Query
```

```mermaid
erDiagram
  USER ||--o| ORGANIZATION : profiles
  USER ||--o{ DONATION : offers
  USER ||--o{ RESERVATION : claims
  DONATION ||--o{ RESERVATION : attempts
  RESERVATION ||--o| VERIFICATION_RECORD : checked
  DONATION ||--o{ ACTIVITY : records
```

The API is a modular monolith. MongoDB filters by category, capacity, radius and deadline. Ranking balances straight-line distance, urgency and capacity utilization. A conditional database update selects a single winner. A transaction commits the assignment, attempt and event together. Active pages poll every 12 seconds, and writes invalidate relevant queries. Time-sensitive rules run on the server.

| Location                         | Contents                                                                     |
| -------------------------------- | ---------------------------------------------------------------------------- |
| client/src                       | Landing, auth, routing, forms, dashboards, map, detail and timeline controls |
| shared/contracts.ts              | Public contracts, validation and metrics helpers                             |
| server/src                       | Configuration, HTTP adapters, authentication, persistence and domain modules |
| server                           | Setup, replica initialization, seed, API generator and capture scripts       |
| tests and e2e                    | Vitest, Supertest, React Testing Library, Chrome and axe checks              |
| public/photos and public/preview | Licensed photographs and real seeded product captures                        |
| docs and .github/workflows       | Reference material, screenshots and CI                                       |

## Verification

**Final local checks** passed 15 Vitest tests, nine Playwright tests, lint, type checking and both production builds. See [verification notes](docs/testing.md) for coverage and actual outcomes.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run e2e
```

Use the seeded development environment for browser tests. Playwright can start the application if it is stopped. Tests create fictional records. npm run screens captures the running seeded application. Only run it against a demonstration dataset because it writes public assets. npm run openapi regenerates the HTTP schema. npm run format formats sources and documentation.

The production build emits dist/client, dist/server and dist/shared. npm start launches the compiled API. Serve the browser bundle with SPA fallback and route /api through the same HTTPS origin. Review proxy, secret management and tile hosting before deployment.

## Reference and evidence

- [Architecture, state machine and data flow](docs/architecture.md)
- [Data model and indexes](docs/database.md)
- [Location scoring and privacy](docs/matching.md)
- [28 HTTP operations](docs/api.md) and [OpenAPI 3.1](docs/openapi.json)
- [Security boundaries](docs/security.md) and [actual testing results](docs/testing.md)
- [25 technical interview questions](docs/interview-preparation.md)
- [Code0 review tasks and evidence requirements](docs/code0-experience.md)
- [Laptop](docs/landing-1280.png), [tablet](docs/landing-768.png), [phone discovery](docs/mobile.png) and [reservations](public/preview/reservations.png)

## Code0 usage experience

I installed the [Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) and reviewed its setup instructions. **The five development reviews below are pending.** I have no verified Code0 suggestions or changes to report. The tests described above were run independently.

| Planned Code0 activity         | What to verify independently                                                                        |
| ------------------------------ | --------------------------------------------------------------------------------------------------- |
| Review geospatial matching     | Compare discovery and reservation eligibility just inside and outside the service radius.           |
| Inspect concurrent claims      | Race release and rebooking, then count active reservations and timeline events.                     |
| Check lifecycle transitions    | Follow deadline expiry between handover and pickup and confirm it prevents duplicate impact credit. |
| Audit access control           | Compare location and report fields before reservation, after release and from an unrelated account. |
| Review browser synchronization | Test whether a stale client recovers after a competing reservation or network interruption.         |

The [review log](docs/code0-experience.md) lists the relevant files and evidence needed for each activity.

## Limitations and next work

This assessment uses fictional offers. Administrator approval is a manual profile review. Checklist completion is a human declaration. The pickup clock does not certify food safety. Before real operation, validate food-handling procedures, applicable regulatory requirements, collector training and identity checks. The system does not independently verify distribution recipients or actual portions served.

Current scope is one account per profile, whole-lot claims, pickup coordination through instructions and status updates, straight-line matching and polling. Future work includes contact verification, recovery, shared organization membership, notifications, measured database tuning and retention controls. No deployment, video, hosted CI result or completed Code0 review is claimed.

Photography from Pexels under its [license](https://www.pexels.com/license/) includes [handover](https://www.pexels.com/photo/6995221/), [packing](https://www.pexels.com/photo/6591151/), [vegetables](https://www.pexels.com/photo/6590933/), [team](https://www.pexels.com/photo/6591148/) and [prepared dishes](https://www.pexels.com/photo/958545/). Images illustrate the activity and imply no endorsement. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).

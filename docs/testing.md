# Verification notes

## Reproduce

Use a disposable development Atlas cluster or replica set, the Node version in the README and Chrome. Install with npm ci and configure .env. Run npm run lint, npm run typecheck, npm test and npm run build. Run npm run seed before npm run e2e. The latter uses a running Vite server or starts one automatically. GitHub Actions installs Chromium and uses the Docker replica set. The hosted workflow has not run here.

Supertest creates a unique database using the tlp_test_ prefix. It verifies the connection name before removing that generated database. Playwright uses real browser sessions against the configured demonstration app. It intentionally leaves registrations, bookings and distributions as visible records in the_last_plate. Screenshots are a snapshot of the demo and will differ after more tests. Repeated authentication requests can trigger the 20-per-15-minute rate limit.

## Test matrix

| Layer                 | Checked behavior                                                                                                                                                                                                               |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Domain                | Exact timezone boundary and offsets, invalid longitude, password byte limit, public role allowlist, required checks, empty and rounded distribution rate                                                                       |
| Supertest with Atlas  | Session, expiry, invalid credentials, forged origin, invalid query and declarations, direct unauthorized administrative calls, review gate, visibility, radius and filters, capacity, reporting and suspension                 |
| Concurrent writes     | Two simultaneous claims return one 200 and one 409. One active row remains. The losing team cannot read history or collect. Release permits another reservation.                                                               |
| Lifecycle             | Rejection, failed collection, cancellation, expired claim, expiry after handover, duplicate pickup and distribution, six events for successful transfer, expected counts and servings                                          |
| React Testing Library | Loading, retry, unauthenticated access, invalid credentials, mutation invalidation, incomplete checklist and complete submission                                                                                               |
| Playwright            | Mobile navigation, both CTA roles, onboarding, approval, login and registration redirects, logout and three simultaneous Belapur sessions                                                                                      |
| Browser assertions    | Both donor and winner show six events. Each sees exactly 100 more estimated servings than its pre-test baseline. Four viewport checks cover photo navigation, showcase tabs, keyboard-operated disclosures and document width. |
| Accessibility         | axe-core scans landing, login and NGO registration with WCAG 2.0 and 2.1 A/AA tags. Automated tests cannot certify accessibility.                                                                                              |

## Issues found during verification

- This Atlas deployment limited database names to 38 bytes. A shorter random suffix preserved isolation.
- The old dev stylesheet obscured an invalid font import. Correcting the installed Fontsource entry points and restarting Vite restored the intended typography. A Vite preview asset write also reloaded the app during capture. The watcher now ignores generated screenshots.
- An impact page could initially show cached data from the donor directory. Inactive donation and analytics results now expire on unmount, and the test waits for the exact new total.
- On resize, a map retained the previous viewport bounds. A ResizeObserver now refits the points. The screenshot script checks each marker is within the mobile map.
- The first timeline assertion matched a composite label and timestamp. Separating the label made exact matching possible. A separate navigation race occurred when the test left before logout completed. It now waits for the login route and form.
- One browser run timed out in Playwright page setup during a long environment pause. The individual viewport check had passed. No check was removed or skipped.

## Visual evidence

Run npm run screens with the seeded app already running. The script reads credentials from the ignored fixture file, signs in, captures the real workspace and signs out. Review the generated public assets before distribution. Only use fictional demo data.

The captures were visually inspected at [1440](landing-1440.png), [1280](landing-1280.png), [768](landing-768.png) and [390](landing-390.png). Recorded document widths matched the viewport widths. Additional captures cover [login](login.png), [mobile discovery](mobile.png), [desktop map](../public/preview/map.png), [bookings](../public/preview/reservations.png), [timeline](../public/preview/timeline.png) and [impact](../public/preview/impact.png). Testing used Chrome emulated dimensions. No physical device, full screen-reader, production load or independent safety validation is claimed.

## Final recorded local results

| Command                            | Observed result                                                                                                               |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| npm ci and npm run setup           | Fresh local review copy installed successfully. npm audit reported zero vulnerabilities.                                      |
| npm run lint and npm run typecheck | Both passed                                                                                                                   |
| npm test                           | 15 passed across three test files on a separate Atlas test database                                                           |
| npm run e2e                        | 9 passed in one complete Chrome run, including both multi-role flows, four viewport checks and three axe scans                |
| npm run build                      | Server TypeScript and Vite production bundles succeeded, including a separate map bundle. Repeated in the clean installation. |
| npm run screens                    | Ten screenshots captured. Width checks and mobile marker bounds passed.                                                       |
| Compiled API and Atlas             | Six expected collections in the_last_plate. GET /health returned 200 and anonymous GET /donations returned 401 under /api/v1. |

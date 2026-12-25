# The Last Plate migration

## Completed

- Inspected the previous repository and preserved the original environment configuration, private credentials, historical database and offline data. Reused the HTTP security boundary, identity checks, build tools and cache infrastructure.
- Replaced the CRM entities, routes, screens, old tests and example assets with the rescue domain. Server connections explicitly select the_last_plate or a randomly named integration database. The compiled app confirmed all six collections on Atlas. No migration of prior records was performed.
- Implemented donor, approved organization and admin workspaces. Added one-profile onboarding, spatial matching, atomic booking, human checks, handover, pickup, distribution, failure records, reporting, timeline and role-scoped analytics.
- Seeded five fictional accounts and sample listings in Mumbai and Navi Mumbai. Read credentials only from the local ignored .env.plate. The development server runs at http://127.0.0.1:5173 with its API on port 4100.
- Inspected real layouts at 1440, 1280, 768 and 390 pixels. Fixed stale styles, invalid font imports, mobile map bounds, inactive impact cache entries and a premature browser navigation during logout. Captured public and authenticated screens with fictional records.
- Verified npm ci and setup in an isolated directory. Lint, strict type checking, 15 Vitest tests and production builds succeeded. Compiled API smoke checks returned 200 on readiness and 401 on anonymous donation access. See docs/testing.md for browser results.
- Updated README, technical guides, diagrams, 28-operation HTTP reference, generated OpenAPI, security review, screenshot evidence and 25 interview questions. Local Git checks exclude private files.

## Remaining work

- Complete genuine Code0 reviews in VS Code. Five pending prompts and independent verification steps are recorded in docs/code0-experience.md.
- Hosted CI awaits authorized repository publication. Local Atlas tests do not prove the hosted Docker job passed.
- This is a fictional assessment environment. Food procedures, identity evidence, privacy and regulatory review remain prerequisites for real-world deployment.

Final full Chrome run passed all nine tests. The six-event rescue increased both participants' estimated totals by exactly 100. The 73 tracked files were checked against local environment secrets.

## Public submission

Prepared the public README with clone instructions, role features, verification evidence and five pending Code0 reviews. Keep prior CRM history local and publish only the reviewed application tree.

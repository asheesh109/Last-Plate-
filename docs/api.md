# REST API v1

Base path **/api/v1**. The [OpenAPI description](openapi.json) is generated from the input contracts by npm run openapi. It describes generic response envelopes. This guide covers business rules and examples. The session cookie is named plate. Use the same origin as the SPA and send the configured Origin and Content-Type application/json for every POST, including an empty object for parameterless commands.

### Response examples

```json
{
  "success": true,
  "data": { "ready": true },
  "message": "Operation completed successfully"
}
```

```json
{
  "success": true,
  "data": { "items": [], "page": 1, "limit": 12, "total": 0, "pages": 0 },
  "message": "Operation completed successfully"
}
```

```json
{
  "success": false,
  "error": {
    "code": "CONFLICT",
    "message": "This listing is no longer available or eligible.",
    "details": []
  }
}
```

All success rows below describe data inside the envelope. Default success is 200, except 201 for registration, profile and donation creation. All IDs are 24 lowercase hexadecimal characters. Paginated collections accept page 1–10000 and limit 1–50. Defaults are 1 and 12. Counts include all matches.

### Sessions and organizations

| Method and path                | Permission and input                          | Result                                     | Main errors |
| ------------------------------ | --------------------------------------------- | ------------------------------------------ | ----------- |
| GET /health                    | Public                                        | ready true on writable primary             | 503         |
| POST /auth/register            | Public email, password, role donor or ngo     | identity with cookie                       | 400,409,429 |
| POST /auth/login               | Public email and password                     | identity with cookie                       | 401,429     |
| GET /auth/me                   | Signed in                                     | identity and optional profile              | 401         |
| POST /auth/logout              | Signed in, empty object                       | empty object, all account sessions revoked | 401         |
| POST /organizations            | Signed-in donor or NGO, profile example below | updated identity                           | 400,403,409 |
| GET /organizations             | Admin, pagination                             | NGO profile page, unreviewed first         | 403         |
| POST /organizations/:id/verify | Admin, profile ID and empty object            | approved profile                           | 403,404     |

Identity contains owner, email, role and optional profile. No credential hash is returned. Registration never grants admin. Password length 10–72 characters and at most 72 UTF-8 bytes. Profile example for an NGO follows. Donors use the same shape and ignore the matching fields.

```json
{
  "name": "Demo pantry",
  "area": "Belapur",
  "lng": 73.043,
  "lat": 19.028,
  "capacity": 150,
  "radius": 25,
  "preferences": ["Cooked meals", "Bakery products"]
}
```

### Listings and read models

Donors need a profile. NGOs need administrator approval. Admins have network scope. See [database](database.md) for field types and constraints.

| Method and path               | Permission and input                                                     | Result                                                                 | Main errors |
| ----------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------- | ----------- |
| POST /donations               | Donor, example below                                                     | newly listed donation                                                  | 400,403     |
| GET /donations                | Donor's offers, NGO's assigned rescues or admin's network, filters below | donation page ordered by recent changes                                | 400,403     |
| GET /donations/nearby         | NGO, filters below                                                       | ranked page with distance and score, rounded location, no instructions | 400,403     |
| GET /donations/:id            | Owner, admin, assigned NGO or eligible nearby NGO                        | donation, redacted before assignment                                   | 400,403,404 |
| GET /donations/:id/activities | Same visibility as detail, pagination                                    | events with action, at, title and authorized reasons                   | 400,403,404 |
| GET /activities               | Donor or admin                                                           | most recent event on up to five recently updated listings              | 403         |
| GET /reservations             | Own or admin scope, pagination                                           | attempts with donation ID, title, state and date                       | 400,403     |
| GET /analytics                | Own or admin scope                                                       | impact and operational totals                                          | 403         |

Both listing routes accept pagination, q (escaped title substring), category, diet, min (minimum servings) and hours (deadline upper bound). Nearby uses radius in km. The directory uses view all, active, completed, attention, reported, reserved or failed. Need for attention includes flagged, rejected, expired, waiting-for-handover and closing-within-an-hour listings. Failed includes rejected, cancelled and expired.

Example donation body. Substitute real local times converted to ISO instants, with past preparation and future collection.

```json
{
  "title": "Vegetable rice",
  "description": "Fictional event lunch",
  "category": "Cooked meals",
  "diet": "Vegetarian",
  "servings": 100,
  "prepared": "2026-12-25T12:00:00+05:30",
  "deadline": "2026-12-25T14:00:00+05:30",
  "storage": "Kitchen holding area",
  "packaging": "Covered trays",
  "allergens": "Unknown",
  "handling": "Packed by event staff",
  "instructions": "Demo entrance",
  "area": "Belapur",
  "lng": 73.035,
  "lat": 19.021
}
```

Creation returns those declarations with _id, status AVAILABLE, donor and donorName, timestamps and location as a Point instead of lng and lat. Example analytics on an empty network follows.

```json
{
  "rescues": 0,
  "servings": 0,
  "attempts": 0,
  "rate": 0,
  "organizations": 0,
  "donors": 0,
  "expired": 0,
  "cancelled": 0,
  "active": 0,
  "reserved": 0,
  "attention": 0
}
```

### Commands

Every suffix below is **POST /donations/:id/{suffix}**. Reason means a JSON body such as {"reason":"Collection vehicle unavailable"} with 1–500 trimmed characters. Otherwise send {} except for verification. Reserve returns the assigned record. Other commands return _id and status. All commands can return 400 for malformed IDs or required bodies, 403 for disallowed roles, 404 for missing or inaccessible records and 409 for conflicting state or expired pickup windows.

| Suffix     | Caller and input                      | Effect                                            |
| ---------- | ------------------------------------- | ------------------------------------------------- |
| reserve    | Eligible NGO                          | RESERVED or 409, including stale competing claims |
| release    | Assigned NGO, reason, before handover | AVAILABLE, ends current attempt                   |
| cancel     | Donor, reason, before handover        | CANCELLED                                         |
| verify     | Assigned NGO, four checks below       | RESERVED with verifiedAt                          |
| handover   | Owner, after checklist                | RESERVED with handoverAt                          |
| pickup     | Assigned NGO after handover           | PICKED_UP                                         |
| distribute | Assigned NGO after pickup             | DISTRIBUTED                                       |
| reject     | Assigned NGO, reason                  | REJECTED for food condition                       |
| fail       | Assigned NGO, reason                  | REJECTED with failed collection event             |
| report     | Eligible or assigned NGO, reason      | raises a review flag                              |
| dismiss    | Admin, reason                         | clears outstanding flag                           |
| suspend    | Admin, reason, before handover        | CANCELLED with suspension event                   |

```json
{ "handling": true, "packaging": true, "allergens": true, "procedure": true }
```

Central errors use VALIDATION_ERROR with field paths, INVALID_LOGIN or UNAUTHORIZED (401), FORBIDDEN, PENDING, PROFILE or ORIGIN (403), NOT_FOUND (404), CONFLICT or DUPLICATE (409), TOO_LARGE (413), RATE_LIMIT (429), INTERNAL (500) and UNAVAILABLE (503). A duplicate final command never creates another impact credit.

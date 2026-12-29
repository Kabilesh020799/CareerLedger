# CareerLedger API reference

This is a human-readable reference for the CareerLedger backend. The interactive contract lives in Swagger UI at `/api-docs` (local: <http://localhost:3000/api-docs/>), and the raw OpenAPI JSON is at `/api-docs.json`. Shared schemas are defined in `backend/src/config/openapi.ts`. If this page and Swagger disagree, Swagger and the Zod validators under `backend/src/validators/` are authoritative.

## Base URL and format

- Base path: `/api`
- Request and response bodies are JSON (`Content-Type: application/json`), except resume and cover-letter uploads, which use multipart form data.
- Timestamps are ISO 8601 strings.
- Every `/api` response includes `Server-Timing` and `X-Response-Time-Ms` headers.

## Authentication

Most endpoints use the browser session. Sign in first, and the server sets an `httpOnly` cookie named `job-tracker-session`. Send that cookie with every request. Without Remember me, the cookie is a browser-session cookie and the server-side session is capped at seven days. With Remember me, the cookie persists across browser restarts and its expiry slides forward on use, expiring after 30 days without use. Signing out ends the session immediately.

Two endpoints use other credentials:

| Scheme | Used by | How to send it |
| --- | --- | --- |
| Session cookie | Most `/api/*` routes | `Cookie: job-tracker-session=…` (set by login) |
| Extension bearer token | `POST /api/browser-extension/captures` | `Authorization: Bearer <token>` |
| Calendar feed token | `GET /api/calendar/feed/:token` | The token is in the path; no session needed |

Optional header `X-Workspace-Id` selects a personal or shared workspace for application, sprint, and related requests. Omit it to use your personal workspace.

### Error responses

Errors are JSON objects with an `error` string:

```json
{ "error": "Application not found" }
```

Validation failures return `400`, sometimes with a `details` object describing each invalid field. Unexpected server failures return `500` with `{ "error": "Internal server error" }`. Stack traces and database details are never returned.

Common status codes:

| Code | Meaning |
| --- | --- |
| `200` | Success with a body |
| `201` | Resource created |
| `202` | Work accepted and queued (Gmail sync) |
| `204` | Success with no body |
| `400` | Invalid input |
| `401` | Not signed in, or invalid token |
| `403` | Signed in, but not allowed (for example, an admin-only route, or Email sync not enabled) |
| `404` | Not found, or not visible to you. Other users' records return the same response as missing ones. |
| `409` | Conflict (for example, a duplicate username or email) |
| `429` | Too many attempts. Check the `Retry-After` header. |
| `503` | A protection service is unavailable. Retry later. |

## Application status values

Application `status` must be one of:

`SAVED`, `APPLIED`, `SCREENING`, `ASSESSMENT`, `INTERVIEW`, `OFFER`, `REJECTED`, `WITHDRAWN`

## Applications

### List and search

| Method and path | Purpose |
| --- | --- |
| `GET /api/applications` | Returns all applications in the current workspace as a JSON array. |
| `GET /api/applications/search` | Paginated search. Query: `search` (1–100 characters), `status`, `source`, `sortBy`, `sortOrder` (`asc` or `desc`), `page` (≥1), `limit` (`10`, `20`, or `50`). Returns `data` plus `page`, `limit`, `total`, and `pages`. |

Use `search` for the main table and board views. `GET /api/applications` is unpaged, so prefer the search endpoint for large collections.

### Read, create, update, delete

| Method and path | Purpose | Success |
| --- | --- | --- |
| `GET /api/applications/:id` | Get one application | `200` |
| `POST /api/applications` | Create an application (multipart form data when attaching files) | `201` |
| `PATCH /api/applications/:id` | Update any subset of fields, including `status` | `200` |
| `DELETE /api/applications/:id` | Delete an application | `204` |

**Create and update fields:**

| Field | Type | Required on create | Notes |
| --- | --- | --- | --- |
| `company` | string | Yes | Trimmed, at least 1 character |
| `jobTitle` | string | Yes | Trimmed, at least 1 character |
| `location` | string or null | No | |
| `jobUrl` | string or null | No | Must be an absolute `http://` or `https://` URL |
| `source` | string or null | No | For example, `LinkedIn` |
| `status` | enum | No | One of the status values above |
| `notes` | string or null | No | |
| `appliedAt` | ISO date-time or null | No | |
| `resumeVersionId` | string or null | No | An existing resume version you own |
| `resumeUploadKey` | string | No | Key from a prepared resume upload |
| `coverLetterUploadKey` | string | No | Key from a prepared cover-letter upload |

`PATCH` accepts the same fields as optional values and requires at least one field. To change only the status:

```bash
curl -X PATCH http://localhost:3000/api/applications/APPLICATION_ID \
  -H "Content-Type: application/json" \
  -H "Cookie: job-tracker-session=YOUR_SESSION" \
  -d '{"status":"INTERVIEW"}'
```

### Attachments

Resumes and cover letters accept PDF, DOC, or DOCX files up to 5 MB.

| Method and path | Purpose |
| --- | --- |
| `POST /api/applications/resume-uploads` | Prepare a private upload for a resume. Returns a `resumeUploadKey`. |
| `DELETE /api/applications/resume-uploads` | Abandon an unused prepared resume upload. |
| `POST /api/applications/cover-letter-uploads` | Prepare a private upload for a cover letter. Body: `fileName`, `mimeType`, `size` (bytes, 1 to 5 MB). Returns a `coverLetterUploadKey`. |
| `DELETE /api/applications/cover-letter-uploads` | Abandon an unused prepared cover-letter upload. |
| `GET /api/applications/:id/resume` | Download the attached resume |
| `GET /api/applications/:id/cover-letter` | View the cover letter inline |
| `GET /api/applications/:id/cover-letter-download` | Prepare a cover-letter download |

Inaccessible applications and missing attachments return the same `404` response, so a caller cannot tell them apart.

### Timeline events

| Method and path | Purpose |
| --- | --- |
| `GET /api/applications/:id/events` | List the application's timeline |
| `POST /api/applications/:id/events` | Add a note |

Create body (strict, no other fields allowed):

```json
{
  "type": "NOTE",
  "description": "Recruiter call scheduled for Monday",
  "occurredAt": "2026-11-30T10:00:00Z"
}
```

- `type` must be `NOTE`.
- `description` is required, at most 2000 characters.
- `occurredAt` is a date-time.

Status changes are made with `PATCH` on the application, not through this endpoint.

### Reminders on an application

| Method and path | Purpose |
| --- | --- |
| `GET /api/applications/:id/reminders` | List reminders for one application |
| `POST /api/applications/:id/reminders` | Create a reminder |

## Reminders

| Method and path | Purpose |
| --- | --- |
| `GET /api/reminders` | List open reminders |
| `GET /api/reminders/suggestions` | Follow-up suggestions |
| `POST /api/reminders/suggestions/:id` | Turn a follow-up suggestion into a reminder |
| `PATCH /api/reminders/:id` | Update a reminder, including `completed` |
| `DELETE /api/reminders/:id` | Delete a reminder |

Reminder fields: `type` is `FOLLOW_UP` or `DEADLINE`; `description` is 1–200 characters; `dueAt` is an ISO date-time with a timezone offset.

## Resume versions

| Method and path | Purpose |
| --- | --- |
| `GET /api/resumes` | List resume versions |
| `GET /api/resumes/uploads` | List uploaded resume files |
| `POST /api/resumes` | Create a resume version |
| `PATCH /api/resumes/:id` | Rename or update a resume version |
| `DELETE /api/resumes/:id` | Delete a resume version (`204`, or `404` if missing) |

## Gmail

All Gmail routes require the signed-in account to have Email sync enabled by an administrator. Without it, `GET /api/gmail/connect` redirects to `…/gmail?error=access`, and the sync and schedule routes return `403`.

| Method and path | Purpose | Success |
| --- | --- | --- |
| `GET /api/gmail/status` | Connection status, including `accessEnabled` | `200` |
| `GET /api/gmail/connect` | Start Google authorization (browser redirect) | `302` |
| `GET /api/gmail/callback` | OAuth callback (browser redirect only) | `302` |
| `POST /api/gmail/sync` | Queue a manual synchronization | `202` with a job ID |
| `GET /api/gmail/sync/:jobId` | Poll a job: `queued`, `running`, `completed`, or `failed` | `200` |
| `PATCH /api/gmail/schedule` | Enable or change automatic sync. Body: `{ "enabled": boolean, "intervalMinutes": 15, 30, 60, 180, 360, 720, or 1440 }` | `200` |
| `GET /api/gmail/reviews` | List pending update reviews | `200` |
| `PATCH /api/gmail/reviews/:id` | Resolve a review (see below) | `200` |
| `DELETE /api/gmail/connection` | Disconnect Gmail and delete its data | `204` |

Review decisions:

- `{ "action": "CONFIRM", "applicationId": "…", "status": "INTERVIEW" }` applies the status to an existing application.
- `{ "action": "IGNORE" }` dismisses the review.
- `{ "action": "CREATE_APPLICATION", "company": "…", "jobTitle": "…", "status": "…" }` creates a new application. It can also take `resumeVersionId` or `resumeUploadKey`.

Resolving an already-resolved review returns `409`.

Gmail sync never changes an application directly. Detected updates always become reviews that a user confirms.

## Browser extension

| Method and path | Auth | Purpose |
| --- | --- | --- |
| `GET /api/browser-extension/tokens` | Session | List your extension tokens |
| `POST /api/browser-extension/tokens` | Session | Create a token. Body: `{ "name": "Chrome" }`. The full token is returned **only once**, so store it immediately. Returns `201`. |
| `DELETE /api/browser-extension/tokens/:id` | Session | Revoke a token |
| `POST /api/browser-extension/captures` | Bearer token | Save a job posting captured from a web page |

A capture accepts reviewed posting fields (`company`, `jobTitle`, `jobUrl`, and optional `location`, `source`, `skills`, `experienceRequirements`, salary range and period, and `workMode` of `REMOTE`, `HYBRID`, or `ONSITE`). Invalid input returns `400` with `details`. A revoked, expired, or invalid token returns `401`.

## Calendar

| Method and path | Purpose |
| --- | --- |
| `GET /api/calendar/events` | Events for a month |
| `POST /api/calendar/items` | Create a task, event, or reminder (validates the time range) |
| `GET /api/calendar/export` | Download all calendar data as an `.ics` file |
| `GET /api/calendar/reminders/:id.ics` | Download one reminder as `.ics` |
| `GET /api/calendar/subscription` | Subscription status |
| `POST /api/calendar/subscription` | Create or rotate the subscription link |
| `DELETE /api/calendar/subscription` | Revoke the subscription link |
| `GET /api/calendar/feed/:token` | Subscribable feed. No session needed; the token is the credential. |

Rotating or revoking a subscription invalidates the old feed link.

## Sprints

All sprint routes require a session. Sprints are time-boxed planning cycles.

| Method and path | Purpose |
| --- | --- |
| `GET /api/sprints` | Scheduled, active, and closed sprints, newest first |
| `GET /api/sprints/current` | Active sprint and its applications (`sprint` is `null` if none has started) |
| `GET /api/sprints/archived` | Closed sprints with their applications |
| `POST /api/sprints/schedule` | Plan a future sprint. Body: optional `name`, `durationDays` (1–90), `startsAt` (future date-time). |
| `PATCH /api/sprints/:id` | Edit or reschedule a future planned sprint |
| `DELETE /api/sprints/:id` | Cancel a future planned sprint (`204`). Application assignments are unchanged. |
| `POST /api/sprints/start` | Start the next sprint. Body: optional `name`, `durationDays`, or `scheduledSprintId`. Returns `409` if the current sprint has not ended. |

Starting a sprint closes the current one. Rejected applications stay in the closed sprint, and other applications carry over.

## Dashboard, notifications, account, data

| Method and path | Purpose |
| --- | --- |
| `GET /api/dashboard/summary` | Summary counts and recent activity |
| `GET /api/notifications/settings` | Notification settings. Reports whether email and push are available, without secrets. |
| `PATCH /api/notifications/settings` | Update notification settings |
| `POST /api/notifications/subscriptions` | Register this browser for push notifications |
| `DELETE /api/notifications/subscriptions` | Remove this browser's push subscription |
| `GET /api/account` | Your profile |
| `PATCH /api/account` | Update your profile |
| `DELETE /api/account` | Delete your account |
| `GET /api/data/export` | Export your workspace as JSON |
| `POST /api/data/import` | Import a workspace export |

## Job Scan

`GET /api/job-scan` reads the configured Google Sheets spreadsheet for the designated CareerLedger account. It returns `{ tabs: [{ id, title, jobs: [...] }] }` in sheet order, with one entry per visible grid tab whose header row names `Company` and `Role` columns. Chart, dashboard, and hidden tabs are omitted. Each job has `row` (the row number within its tab), `company`, `role`, nullable `dateFound`, `postedOn`, `location`, `sourceUrl`, and `fitScore`, and the boolean `postedOnApproximate`.

Columns are matched by header name, ignoring case: `Date Found` or `Date Added` for the date, `Location` or `Location & Mode` for the location, `Source URL` for the link, and any header starting with `Fit Score` (for example `Fit Score (1–5)`) for the score. Rows need a company and role. The date uses the sheet's display format. `postedOn` is a `YYYY-MM-DD` day read from a `Date Posted`, `Posted Date`, `Posting Date`, `Posted On`, or `Posted` column, or else from the first "posted …" date in `Job Description`; it is `null` when neither states one. Accepted forms are `2026-12-21`, `12/21/2026` (month/day/year), `Dec 21, 2026`, `21 Dec 2026`, and ages such as `2 days ago`. Ages are counted back from the date found and set `postedOnApproximate` to `true`; ages under a day count as the day found. The description itself is not returned. Source links come from the cell's hyperlink (such as a `HYPERLINK` formula) or its text and must use HTTP or HTTPS. `fitScore` is a number from 0 to 5 and is `null` when the tab has no Fit Score column or the cell is blank or not a number. The response is private and cannot be cached by HTTP intermediaries.

The endpoint returns `401` without a session, `404` if the feed is unconfigured or unavailable to the account, and `502` if Google cannot return the spreadsheet.

### Viewed postings

Viewed marks are stored in PostgreSQL per signed-in user and keyed by posting link, not by spreadsheet row, so they survive rows being reordered or edited.

| Method and path | Purpose |
| --- | --- |
| `GET /api/job-scan/views` | List `{ views: [{ url, viewedAt }] }`, most recently opened first (up to 5,000) |
| `PUT /api/job-scan/views` | Body `{ url }`. Mark a posting viewed now, or refresh its time if it was already viewed; returns `{ url, viewedAt }` |
| `DELETE /api/job-scan/views` | Body `{ url }`. Clear a posting's mark; returns `204`, also when it was not marked |

`url` must be an HTTP or HTTPS link of at most 2,048 characters without embedded credentials. It is normalized the same way as `sourceUrl` in the feed, so pass `sourceUrl` unchanged. Invalid bodies, including extra fields, return `400`; requests without a session return `401`. These endpoints work for any signed-in account and only ever read or change that account's marks. The list response is private and cannot be cached.

## LinkedIn Jobs

`GET /api/linkedin-jobs` searches LinkedIn postings through SearchApi. Each request uses one search from the configured plan.

| Query parameter | Meaning |
| --- | --- |
| `q` | Required keywords, up to 500 characters |
| `location` | Optional city, region, or country, up to 200 characters; omitted searches are worldwide |
| `postedWithin` | Optional `hour`, `day`, `week`, or `month`; limits results to that recent period |
| `page` | Result page from 1 to 95, default 1 |

It returns `{ jobs: [...], page, hasNextPage }`. Each job has `id`, `title`, and nullable `company`, `location`, `postedOn`, `postedAgo`, and `url`. Links must use HTTP or HTTPS. The first page has up to 60 jobs and later pages up to 10.

The endpoint returns `400` for an invalid search, `401` without a session, `404` if search is unconfigured or the account is not allowed, and `502` if SearchApi fails.

## Workspaces

| Method and path | Purpose |
| --- | --- |
| `GET /api/workspaces` | List workspaces you belong to |
| `POST /api/workspaces` | Create a shared workspace |
| `POST /api/workspaces/invitations/accept` | Accept an invitation |
| `GET /api/workspaces/:id/members` | List members |
| `PATCH /api/workspaces/:id/members/:userId` | Change a member's role |
| `DELETE /api/workspaces/:id/members/:userId` | Remove a member |
| `GET /api/workspaces/:id/invitations` | List invitations |
| `POST /api/workspaces/:id/invitations` | Invite someone |
| `DELETE /api/workspaces/:id/invitations/:invitationId` | Revoke an invitation |

## Authentication

| Method and path | Purpose |
| --- | --- |
| `GET /api/auth/session` | Current user, or `{ "user": null }`. Includes `isAdmin` and `gmailSyncEnabled`. |
| `POST /api/auth/login` | Password login. Body: `username`, `password`, and optional `rememberMe` boolean (default `false`). `rememberMe: true` keeps the session cookie across browser restarts. Invalid credentials always return the same `401`. |
| `POST /api/auth/signup` | Create a password account. Body validates name, username, email, and password strength. Returns `201` and starts a session. `409` if the username or email is taken. |
| `POST /api/auth/forgot-password` | Request a reset email. Always returns a generic `202`. |
| `POST /api/auth/reset-password` | Set a new password using a one-time token |
| `POST /api/auth/verify-email` | Verify an email address using a one-time token |
| `POST /api/auth/resend-verification` | Resend the verification email. Generic `202`. |
| `GET /api/auth/google` | Start Google sign-in (browser redirect). Optional query `rememberMe=true` keeps the session across browser restarts, as with password login. |
| `GET /api/auth/google/callback` | Google sign-in callback (browser redirect only) |
| `POST /api/auth/logout` | End the session |

Login and signup are rate-limited per account and per network address. Exceeding the limit returns `429` with `Retry-After`.

## Administrator API

These routes require the signed-in account to be an administrator. Non-administrators receive `403`.

| Method and path | Purpose |
| --- | --- |
| `GET /api/admin/users` | Paginated accounts. Query: `page`, `pageSize`, `search`. Never returns password hashes, tokens, or sessions. |
| `PATCH /api/admin/users/:userId` | Update `name`, `username` (empty clears it), or `email`. `409` on conflict, `404` if missing. |
| `PUT /api/admin/users/:userId/gmail-sync` | Body `{ "enabled": boolean }`. Turns Email sync on or off for the account. Turning it off also disables automatic sync and removes the queued schedule. |
| `PUT /api/admin/users/:userId/password` | Replace a user's password under the signup policy. Returns `204`, ends that user's sessions, and voids unused reset links. |

Administrator accounts come from the `ADMIN_ACCOUNT_EMAILS` environment variable. Administrator emails cannot be used to create accounts through the public signup or Google sign-in.

## Health and performance

Request timing appears in `Server-Timing`. Database-backed list and search requests include aggregate database time and query count. These values contain no SQL, parameters, request bodies, or user identifiers.

## Keeping this document current

When an endpoint changes, update the route's Swagger JSDoc, the shared schema, the validator, the Supertest tests, the matching Gherkin scenario, and this reference in the same change. The root `README.md` lists only user-facing features, not every route.

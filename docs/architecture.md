# Architecture

## System overview

```text
Browser
  -> React + Chakra UI
  -> TanStack Query hooks
  -> Axios API services
  -> Nginx /api proxy
  -> Express routes
  -> Zod validation
  -> Controllers
  -> Services
  -> Prisma
  -> PostgreSQL

Redis <- BullMQ scheduler <- Express schedule API
  -> Gmail worker -> Gmail API -> PostgreSQL

Active browser tab -> extension content extraction -> editable popup
  -> bearer-authenticated capture API -> PostgreSQL
```

The frontend and backend are independent TypeScript applications. PostgreSQL is the source of truth. Docker Compose runs PostgreSQL, the Express API, and the Nginx-served frontend.

## Backend boundaries

Requests follow `Route -> Validation -> Controller -> Service -> Prisma`. Routes compose middleware and handlers, validators define accepted input, controllers translate HTTP concerns, and services contain ownership rules, transactions, and persistence logic. Sprint plans record a whole-day duration, calculated end timestamp, and optional scheduled start. The service prevents overlapping future plans, permits only future scheduled plans to be edited or canceled, and permits a user-triggered transition only after the current sprint's end and the selected plan's start; one Prisma transaction closes the previous sprint, activates or creates the next sprint, and carries non-rejected applications forward while rejected applications remain associated with the closed sprint. No background scheduler or automatic transition is involved.

Password signup and login create the same PostgreSQL-backed HTTP-only session cookie. Password login and Google sign-in can persist that cookie for 30 days of inactivity when Remember me is selected; the session lifetime helper applies the choice after Passport regenerates the session. Signup validates and normalizes identifiers before the credential service creates the user with a bcrypt password hash. Every user-owned query is scoped to the authenticated user. Application status changes and timeline events are saved in one Prisma transaction.

Administrator authorization is derived on the server from a normalized email allowlist, defaulting to the first environment-configured demo account when no explicit list is supplied. With neither configuration, access is denied to everyone. The admin route applies authentication and administrator middleware before its controller and service. Its paginated query selects only account metadata and aggregate relation counts; it does not traverse private user-owned records.

Password registration and first-time Google authentication consult the same administrator allowlist before creating a user. Reserved emails receive the existing duplicate-account failure, while deployment bootstrap remains a separate direct provisioning path for configured demo administrators.

The first Express middleware creates a canonical request ID so unhandled errors can carry a safe client reference. Production disables request log output and metrics collection and runs no monitoring containers.

## Frontend boundaries

Frontend data follows `Component -> Hook -> TanStack Query -> API service`. React Hook Form and Zod handle forms, Chakra UI handles layout and accessibility, and Axios sends credentials to the backend. Mutations invalidate affected application, sprint, dashboard, reminder, resume, or Gmail query keys. The board reads the current sprint view and upcoming scheduled plans, shows local-timezone whole-day starts and end dates, and exposes scheduling after the first sprint starts, editing, canceling, and user-triggered activation only when the backend permits it. Closed-sprint applications are available through a dedicated Archive page, and the dashboard summarizes upcoming plans without requiring a board visit.

## Application document storage

Production resume and cover-letter uploads use a private S3 bucket:

```text
Browser -> request a document-specific presigned upload -> Express verifies user and metadata
Browser -> direct POST to private S3 pending key
Browser -> save application with pending key
Express -> verify object -> promote to active key -> save attachment metadata
```

Downloads use short-lived signed URLs. The résumé library fetches owned PDF bytes through the authenticated API and renders a temporary browser object URL in an in-app preview; closing the preview revokes that URL. Cover letters remain attached to their application and use a generated `Role_Company_Cover_Letter` filename. Local development can store either document's bytes in PostgreSQL when `RESUME_BUCKET` is unset. Each file is limited to 5 MB and validated by extension, MIME type, and signature.

## Job Scan

The Job Scan page loads read-only job tabs through TanStack Query and the authenticated Express API. TanStack Query refreshes them every minute while the page is visible and refreshes on demand. The backend checks the account ID before a dedicated Google service-account client reads the spreadsheet's grid tabs in one request, including hyperlink targets. Posting dates come from a posting date column or the job description text (`job-posted-date.ts`); posting pages are never fetched. Columns are matched by header name, so tabs may order or add columns freely; tabs without Company and Role headers, hidden tabs, and chart tabs are skipped. Search, company and location filters, sorting, and paging run in the browser on the loaded tab (`frontend/src/utils/scanJobs.ts`) and reset when another tab is opened. The spreadsheet is authoritative for scanned postings. PostgreSQL is authoritative for tracked applications.

Viewed marks are a separate resource (`/api/job-scan/views`, `job-scan-view.service.ts`, `JobScanView` table) rather than fields on the feed, so marking a job never re-reads Google Sheets and the feed stays a pure spreadsheet read. The browser loads the marks once through `useScanJobViews` and joins them to feed rows by `sourceUrl`; `useScanJobViewState` exposes the lookup and actions to both the Job Scan page and the dashboard panel, which render rows with the shared `ScanJobRow` component. Opening a posting link (left, modified, or middle click) or using the eye button runs one mutation that updates the cached marks immediately, rolls back and shows an error message if the server rejects it, and re-reads the marks once no other change is in flight. Rows keep their order when marked so the list does not jump.

## Application sheet

When `APPLICATION_SHEET_TAB` is set, `backend/src/services/application-sheet.service.ts` keeps that tab of the Job Scan spreadsheet in step with the Job Scan owner's applications, using a read-write service-account client. All sheet work runs in the background worker on the `application-sheet` BullMQ queue with concurrency 1: when the server starts it recreates a recurring sync that runs immediately and then every 24 hours from that start, and application creation (form, browser extension, confirmed Gmail update, and data import) and status changes enqueue one after their transaction commits. A Google failure never blocks or rolls back an application; the job retries and the next scheduled sync catches up.

Each sync creates the tab with a header row if needed, reads its Application ID and Status columns, and then:

1. Appends the owner's personal-workspace applications that have no row, oldest first, and records the written status in `Application.sheetStatus`.
2. Compares each row's Status cell with `sheetStatus`, the value last seen in that row. A different, valid status is a sheet edit: the application status and a `STATUS_CHANGE` event are written in one transaction, guarded by the status that was read so a concurrent change in the app is not overwritten (the edit is retried on the next sync). If the application also changed since the last sync, its status wins and is written to the cell: changes in CareerLedger enqueue a sync immediately, so a pending sheet edit is the older one. A row with no recorded `sheetStatus`, or whose value already matches the application, only updates `sheetStatus`.
3. Otherwise the row is unchanged, so any status changed in CareerLedger (or a blank or unrecognized cell) is written to the Status cell in one `values:batchUpdate` request, and `sheetStatus` is updated after the write succeeds. Editing an application's status or confirming a Gmail update enqueues a sync, so the sheet follows within seconds. An edit typed into the sheet in the instant between a sync's read and write can be overwritten; the window is a single request.

Rows are written with `RAW` input so values are never evaluated as formulas. The tab uses a `Job Title` column, not `Role`, so Job Scan does not list it. PostgreSQL remains authoritative for everything except sheet status edits; other application edits and deletions are not written to the sheet.

## LinkedIn Jobs

The LinkedIn Jobs page searches through the authenticated Express API, which calls the SearchApi `linkedin_jobs` engine with a server-side key. The backend checks the account's login email against an allowlist before making a request. Results are not stored in PostgreSQL. SearchApi applies the date-posted filter; it has no sort option, so the browser sorts the loaded page by date. TanStack Query keeps loaded result pages for 10 minutes and does not retry failures automatically, because every provider request uses a paid search.

## Gmail synchronization

Google OAuth credentials are encrypted before storage. A manual synchronization request validates the connection and enqueues a user-scoped BullMQ job, then returns without waiting for Gmail or model-provider latency. The frontend polls short, authenticated status requests until the worker completes or reports a sanitized failure. The worker fetches message metadata incrementally using Gmail history identifiers, uses bounded parallel metadata requests, and deduplicates by Gmail message ID. Every Gmail and Google token request has a ten-second abort boundary so a stalled provider call releases its worker slot through the normal retry path. Manual jobs use one attempt because the user can retry explicitly; scheduled jobs retain exponential retries for temporary failures. Each stored reference records the classifier version last applied, allowing a newer rule set to re-evaluate older messages once without repeatedly scanning them. Deterministic rules remain the primary classifier and consume no model tokens. Only messages for which those rules return no result, contain a recognizable recruitment signal, and belong to a signed-in application account on the server-side OpenAI allowlist are eligible for the optional fallback. Eligible metadata is clipped to bounded subject, sender, and snippet fields, grouped into batches of at most 20, and processed with up to four model requests in flight. This amortizes the fixed prompt and schema while preventing an unbounded provider burst. The backend caps output, disables response storage (`store: false`), requests indexed structured output, validates completeness, uniqueness, status, and confidence, and converts accepted results into pending reviews. Missing configuration, unauthorized accounts, timeouts, provider errors, non-success responses, malformed output, and low confidence all resolve to no classification without failing synchronization. Suggested changes remain pending until the user confirms, ignores, or creates an application.

Creating an application from a Gmail review reuses the application résumé upload pipeline. Production uploads are prepared directly against private S3; local database fallback uses multipart bytes. The service verifies résumé-tag ownership and creates the application, generated résumé attachment, timeline note, and resolved review in one PostgreSQL transaction.

Manual and scheduled synchronization share the same queue and incremental synchronization service. Manual jobs run independently of the automatic-sync preference; scheduled jobs check that the database schedule remains enabled before processing. Every Gmail connection, manual, and scheduled path also checks the account's administrator-enabled `User.gmailSyncEnabled` flag; removing that flag from an account turns off its automatic synchronization and unschedules its Redis job, and startup reconciliation schedules only accounts that still have access. When a user enables automatic synchronization, the API persists the chosen interval and upserts a user-scoped BullMQ scheduler in Redis. A separate worker processes jobs with exponential retry backoff. Redis stores queue state; PostgreSQL remains authoritative for schedule settings, Gmail cursors, messages, and public automatic failure status. API startup reconciles enabled database schedules into Redis after restarts.

## Password-login protection

Before password verification, the authentication controller asks the login-abuse service to atomically count opaque account and network references in Redis. The service applies progressive delay and temporary account/IP limits, while the credential service continues to use a fallback bcrypt comparison to avoid username-enumeration timing differences. Successful authentication clears the account counter. Signup uses an independent budget, and password-reset plus verification-resend requests share a third budget so email delivery cannot be abused through either endpoint. All three protections fail closed with a generic retryable response when Redis is unavailable. Sanitized JSON security events make failures, blocks, and Redis degradation observable without logging raw identifiers or credentials.

## Production topology

CloudFront terminates browser HTTPS and forwards traffic to the EC2-hosted frontend proxy. The production Compose network keeps the API and database internal. GitHub Actions publishes versioned images, temporarily permits runner SSH access, deploys the selected version, verifies health, and rolls back on failure.

## Browser capture

The extension content script reads only the active tab after a user action and extracts Schema.org posting metadata plus conservative page fallbacks. It returns proposed core fields and structured skills, experience, salary, location, and work mode to the popup. The popup owns the token and sends only the user-confirmed snapshot directly to the capture API. Session-authenticated web routes create/list/revoke tokens; the capture route validates the structured values, accepts only a valid capture token, and scopes the new application to its owner.

## Reminder delivery

The Notifications page stores user-scoped channel preferences and registers browser subscriptions through the authenticated API. The existing BullMQ worker runs a minute-based due-reminder job with exponential retry. It sends enabled channels through SMTP or Web Push and records successful `(reminder, channel)` deliveries in PostgreSQL so later scans do not resend them. Expired browser subscriptions are removed when their push provider returns 404 or 410.

## Production provisioning and deployment

The standalone Terraform stack creates the AWS network, EC2 host, encrypted EBS storage, private S3 resume bucket, CloudFront distribution, WAF, and least-privilege IAM roles. Cloud-init installs Docker but does not receive application secrets. The provisioning command starts the first Compose deployment through Systems Manager; later GitHub releases use OIDC, SSM commands, and short-lived encrypted Parameter Store values. PostgreSQL and Redis remain private Docker services whose named volumes live on the protected EC2 root volume.

## Account, workspace, portability, and calendar flows

Expiring hashed tokens support email verification and password recovery; password reset revokes every persisted session. The frontend workspace provider persists a selection, sends `X-Workspace-Id`, and invalidates cached server data on changes. The backend validates membership and roles before shared application reads or writes. Workspace export creates privacy-filtered versioned JSON; import prefetches duplicate identities once and writes each accepted document transactionally. Account deletion bulk-queues owned resume objects before removing the user. Calendar downloads serialize open deadlines and interview milestones as iCalendar; external calendar clients use a revocable high-entropy bearer URL because they cannot send the browser session cookie.

Application tables use server-side pagination directly. Board and chooser consumers compose the complete view from bounded pages of 50, keeping individual responses predictable. Express reports ephemeral aggregate request/database duration through response headers so browser and API tooling can identify slow paths without a logging or metrics subsystem.

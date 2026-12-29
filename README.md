# CareerLedger

Your job search, organized.

A secure job application workspace for individuals and teams, with applications, resumes, cover letters, timelines, reminders, Gmail updates, calendar feeds, and portable data.

The stack is React, Chakra UI, Express, Prisma, and PostgreSQL. Docker Compose runs the complete application.

## Quick start

Requirements: Docker and Docker Compose.

```bash
docker compose up --build
```

Optionally configure a local demo identity in an untracked `.env` file before starting:

```text
DEMO_USER_USERNAME=choose-a-demo-username
DEMO_USER_PASSWORD=choose-a-strong-demo-password
DEMO_USER_EMAIL=demo@example.invalid
DEMO_USER_NAME=Demo User
```

Then set `BOOTSTRAP_USER=true` in the same file and run `docker compose up --build`. Open <http://localhost:5173> and sign in with the values you supplied. A second optional identity uses the corresponding `DEMO_USER_2_*` variables. You can also create an account through signup. New accounts start with an empty applications list. Fictional applications are available only in the isolated Playwright database.

If your local Compose setup used `SEED_DEMO_DATA=true`, switch to `BOOTSTRAP_USER=true` to keep automatic account provisioning. Applications already stored in an existing database remain there.

Useful local URLs:

| Service | URL |
| --- | --- |
| Application | <http://localhost:5173> |
| API health | <http://localhost:3000/api/health> |
| Prisma Studio | `cd backend && npx prisma studio` |

PostgreSQL data is persisted in the `postgres-data` Docker volume. Stop containers without deleting data with `docker compose down`. To intentionally reset the database:

```bash
docker compose down --volumes
```

Create an operational PostgreSQL backup with `./scripts/backup-database.sh`. Restore it only after reviewing the target with `CONFIRM_RESTORE=jobtracker ./scripts/restore-database.sh ./backups/<file>.dump`. Workspace JSON export/import is intended for portability and excludes attachment file bytes and secrets.

## Features

- Browse live postings from a connected Google Sheets spreadsheet in **Job Scan**, with one tab per spreadsheet tab. Search by role, company, or location, filter by company or location, sort by date, fit score, company, or role, see each job's fit score and the date it was posted where the sheet has them, and open the original postings.
- See the jobs your Job Scan spreadsheet found today on the dashboard, latest first, with an All tab plus one tab per spreadsheet tab showing that tab's count and jobs for today, and links to each posting and to that tab in Job Scan. Each job shows its posting date when available, with “about” for estimates. Numeric dates with slashes use month/day/year.
- Keep track of the scanned jobs you have already looked at. Opening a posting from Job Scan or the dashboard marks it as viewed, with when you last opened it, while jobs you have not opened stay highlighted. Marks are saved to your account, so they are still there after a restart or on another device. Use the eye button to mark a job as viewed or not viewed yourself, hide viewed jobs on the dashboard and follow your progress through today's jobs, or filter a Job Scan tab by viewed status.
- Keep a copy of your applications in Google Sheets: each application you add, from the form, the browser extension, a confirmed Gmail update, or an import, is added as a row to its own tab of your Job Scan spreadsheet. Statuses stay in sync both ways: changing a status in CareerLedger updates the tab within a few seconds, and Status edits made in the tab are applied to CareerLedger at the next sync, with the change shown in the application's timeline. A full sync runs when the backend starts and then every 24 hours, and every change made in CareerLedger also runs one.
- Search current LinkedIn postings by keywords and location in **LinkedIn Jobs**, filter them by date posted, sort each page by date, and open them on LinkedIn.
- Create, live-search, progressively filter, sort, edit, and delete applications with validated HTTP/HTTPS job URLs, server-side discovery, and bounded pagination, plus focused status, note, and reminder actions from application details.
- Organize applications into configurable whole-day job-search sprints: the first sprint defaults to 14 days, later sprints inherit the previous duration unless changed, and after the first sprint starts you can schedule multiple non-overlapping upcoming sprints by local calendar date, edit or reschedule those plans, and cancel plans you no longer need; the date defaults to the next available day, the timezone is shown beside each scheduled start, and you explicitly start the next due sprint. A persistent Sprint ended banner keeps the next action visible, upcoming plans are summarized on the dashboard, and rejected applications stay with the closed sprint in the dedicated Archive navigation item while other applications carry forward and new applications join the active sprint.
- Use a responsive workspace with collapsible secondary navigation groups, a focus-contained mobile More menu, persistent mobile shortcuts, clamped application cards, and an accessible tabbed mobile status board.
- Work in a calm, accessible light or dark design system with an indigo action accent, cool slate surfaces, visible focus states, compact semantic application-status badges, focused page hierarchy, responsive forms, and page-shaped loading states.
- Track application timelines, notes, status changes, follow-ups, and deadlines.
- Receive due follow-ups and deadlines through opt-in email or browser push notifications with automatic retry.
- Upload, replace, download, and review private PDF, DOC, and DOCX resumes up to 5 MB.
- Upload, replace, and download a private PDF, DOC, or DOCX cover letter up to 5 MB alongside each application.
- Review uploaded PDF resumes in a private in-application preview portal, with application details and a new-tab fallback for other document formats.
- Store new production resume and cover-letter bytes in private S3 using short-lived browser permissions and the EC2 instance role.
- Keep legacy database-backed resumes downloadable and migrate them to S3 at startup.
- Keep uploaded résumé documents in a private preview library, label résumé strategies with suggested or custom tags, and compare outcomes by tag.
- Scan headline metrics, act on a compact list of due or inactive applications, and switch between source and résumé-tag insights from the dashboard.
- Receive accessible in-app confirmation after important create, update, status, reminder, tag, and synchronization actions.
- Connect Gmail for manual or scheduled incremental metadata synchronization. Email sync is off for every account until an administrator enables it for that account; accounts without access see an explanation on the Email sync page and no Email sync navigation item, deduplication, retryable background processing, and user-confirmed application updates. Manual synchronization is queued immediately and reports its background progress, preventing slow Gmail or optional LLM calls from holding the browser request open. Deterministic rules classify known recruitment messages, including company-only interest acknowledgements, and extract recognizable roles from subjects or snippets, with an optional validated LLM fallback for ambiguous messages that can also suggest the company and role. New applications created from Gmail reviews can include a résumé tag and private résumé upload.
- Capture job postings from a clean light/dark Manifest V3 extension workflow, review or refresh extracted details, and preserve skills, experience requirements, salary, location, work mode, original URL, description, and capture date with revocable user-scoped access.
- Switch between light and dark themes. Both use the ledger-paper look: warm backgrounds, serif headings, and monospaced figures for numbers.
- Keep applications, Gmail data, resumes, reminders, and analytics scoped to the signed-in user.
- Create a private account with a unique username and email, then enter the workspace immediately through an authenticated session.
- Choose Remember me on the sign-in page, with password or Google sign-in, to stay signed in on this device after closing the browser. The session continues until you sign out, or expires after 30 days without use. Without Remember me, the session ends when the browser closes.
- Recover password accounts through expiring single-use email links, verify account email addresses, see your profile at a glance (name, username, email verification, sign-in methods, and a summary of your search), edit your display name, and permanently delete an account with reauthentication from a confirmation dialog.
- Create team workspaces through validated inline forms, invite members with role-based access, switch between personal and shared application data, and preserve at least one workspace owner.
- Export a workspace as privacy-filtered JSON and validate a backup's format, source, and application count before importing it atomically, with duplicate applications safely skipped.
- Review deadlines and interview milestones in a responsive month calendar, click a date to add a persistent task, event, or reminder with an optional application link, download everything as an iCalendar file, or create a revocable private subscription URL.
- Schedule an interview, call, or task from an application's details page with a title, start time, optional end time for events, and notes. Each item is saved to your account, linked to that application, and shown in its Schedule section, on the Calendar page, and in iCalendar downloads and subscriptions.
- Protect password login, signup, and recovery email delivery with progressive or temporary account and network limits, uniform public responses, fail-closed Redis outages, and sanitized security events.
- Use custom accessible dropdown menus for application filtering and form selections.
- Let server-authorized administrators search and review paginated account summaries, verification status, authentication methods, signup dates, and high-level usage counts without exposing credentials or private user content.
- Let administrators turn Email sync on or off for individual accounts. Turning it off also stops that account's automatic synchronization.
- Let administrators edit a user's name, username, and email, or set a new password for that user. A password change signs the user out of existing sessions and requires them to sign in again with the new password.

Supported application statuses: `SAVED`, `APPLIED`, `SCREENING`, `ASSESSMENT`, `INTERVIEW`, `OFFER`, `REJECTED`, and `WITHDRAWN`.

## Configuration

Local configuration is documented in [backend/.env.example](backend/.env.example) and [frontend/.env.example](frontend/.env.example). The Docker Compose defaults work without additional configuration.

### Job Scan feed

Enable the Google Sheets API for a dedicated service account's Google Cloud project and share the spreadsheet with that account as **Viewer**. Copy the spreadsheet ID from its URL and get the intended CareerLedger user's ID from `user.id` in the signed-in browser's `GET /api/auth/session` response. Set `JOB_SCAN_SPREADSHEET_ID`, `JOB_SCAN_USER_ID`, and `JOB_SCAN_GOOGLE_CREDENTIALS_BASE64` in the backend's local environment or the root `.env` for Docker Compose. The credentials value is the service-account key JSON encoded as a single line of base64. Keep it in your secret configuration.

Restart the backend and open **Tools → Job Scan**. Each spreadsheet tab with `Company` and `Role` header columns appears as its own tab in Job Scan, with its job count; chart and dashboard tabs are skipped. Columns are matched by name, so they can be in any order: the date comes from `Date Found` or `Date Added`, the location from `Location` or `Location & Mode`, the link from `Source URL` (a plain URL or a `HYPERLINK` cell), the posting date from `Date Posted`, `Posted Date`, `Posting Date`, `Posted On`, or `Posted`, or else from wording such as "posted Dec 21, 2026" or "posted 2 days ago" in `Job Description` (ages are counted back from the date found and shown as "about"), and the fit score from a column whose name starts with `Fit Score`. Within a tab you can search, filter by company or location, and sort by sheet order, newest or oldest, highest fit, company, or role. The visible page re-reads the sheet about once a minute, and **Refresh jobs** fetches changes immediately. The dashboard's **Jobs found today** panel lists every job whose date matches today's date in your time zone, across all tabs, latest first (by time of day when the date cell includes one, then by the row added most recently), and refreshes on the same schedule; it is hidden for accounts without Job Scan. Jobs whose posting you have opened are marked as viewed in both places. Marks follow the posting link, so they stay with a job when rows are moved or edited, and a job whose link changes appears as not viewed again. Jobs without a posting link have no viewed mark. Job Scan is a read-only view, and tracked applications are managed through **Applications**.

### Application sheet

To copy your applications into the same spreadsheet, change the service account's access to **Editor** and set `APPLICATION_SHEET_TAB` (for example `CareerLedger Applications`) next to the Job Scan settings, then restart the backend. The tab is created with the headers `Application ID`, `Added`, `Company`, `Job Title`, `Status`, `Location`, `Source`, `Job URL`, and `Applied Date`. The background worker must be running (`npm run start:worker`, or `npm run dev:worker` locally; the local launcher starts it). Every application the Job Scan account adds in its personal workspace is then appended within a few seconds. A full sync also runs when the backend starts and every 24 hours after that, so anything missed is caught up.

To change an application's status from the sheet, type one of `SAVED`, `APPLIED`, `SCREENING`, `ASSESSMENT`, `INTERVIEW`, `OFFER`, `REJECTED`, or `WITHDRAWN` (any capitalization) in its **Status** cell. The application is updated at the next sync (when the backend starts, at the daily sync, or when anything is added or has its status changed in CareerLedger), and its timeline shows the change as made in Google Sheets. To apply sheet edits right away, run `npm run sheet:sync` in `backend`. Statuses you change in CareerLedger, from the application page, the board, or a confirmed Gmail update, are written to the row's Status cell within a few seconds. A blank or unrecognized Status cell is replaced with the application's status. If a status changes in both places before the next sync, the CareerLedger status wins and replaces the cell, because changes in CareerLedger sync right away and are the newer edit. Only Status syncs both ways: the other columns are a snapshot from when the application was added.

To copy the applications you already have, run `npm run sheet:sync` in `backend` (or `npm run sheet:sync:dev` without a build); running it again only adds what is missing. Other edits and deletions in CareerLedger are not written to the sheet, and deleting a row from the sheet does not delete the application. The tab does not appear in Job Scan.

### LinkedIn job search

LinkedIn Jobs uses the [SearchApi](https://www.searchapi.io/) LinkedIn Jobs API. Set these in `backend/.env`, or in the root `.env` for Docker Compose:

```text
SEARCHAPI_API_KEY=
SEARCHAPI_ALLOWED_ACCOUNT_EMAILS=user@example.com
```

`SEARCHAPI_ALLOWED_ACCOUNT_EMAILS` is a comma-separated list of application login emails. It defaults to empty, so setting a key alone lets nobody search. Each new search, date filter, or result page uses one search from your SearchApi plan; pages already loaded are reused for up to 10 minutes.

Restart the backend and open **Tools → LinkedIn Jobs**.

### Frontend error monitoring

The frontend supports Sentry browser error reporting, performance tracing, and privacy-conscious session replay. Configure `VITE_SENTRY_DSN` in `frontend/.env` for local use. Production images receive the DSN from the GitHub Actions repository variable `SENTRY_DSN`; restrict the DSN to the application origins in Sentry. Sampling defaults to 10% for traces and sessions, with replay captured for errors. User-identifying data and HTTP bodies are not sent by default.

The first environment-configured demo account has administrator access by default. Set `ADMIN_ACCOUNT_EMAILS` to a comma-separated list of application login emails to replace that default with explicitly authorized administrators. If neither a demo account nor an explicit list is configured, nobody has administrator access. Administrator-reserved emails cannot create accounts through public password signup or Google account creation; those accounts must already exist or be provisioned outside the application signup flow.

For production application-document storage, configure:

```text
AWS_REGION=us-east-1
RESUME_BUCKET=jatbucket2799
RESUME_UPLOAD_EXPIRES_SECONDS=300
```

The EC2 instance role must allow `s3:PutObject`, `s3:GetObject`, and `s3:DeleteObject` for `arn:aws:s3:::<bucket>/resumes/*`; cover letters use the nested `resumes/cover-letters/` prefix. Do not add static AWS keys to GitHub, Docker Compose, or application environment files.

The S3 bucket should keep Block Public Access enabled, allow CORS from the exact application origin, and expire both `resumes/pending/` and `resumes/cover-letters/pending/` objects after one day. See [the deployment guide](docs/deployment.md) for the complete policy, CORS, instance, and GitHub setup.

Without `RESUME_BUCKET`, local development uses PostgreSQL for resume and cover-letter bytes. This fallback also preserves compatibility with existing database-backed resume attachments.

Gmail requires a Google OAuth client and these variables:

```text
GOOGLE_CLIENT_ID
GOOGLE_CLIENT_SECRET
GMAIL_CALLBACK_URL
```

Local callbacks may use `http://localhost:3000/api/gmail/callback`. Public OAuth deployments require an HTTPS domain and Google consent-screen configuration. Gmail remains optional.

Ambiguous Gmail messages can optionally use OpenAI after deterministic classification returns no result:

```text
OPENAI_API_KEY
OPENAI_ALLOWED_ACCOUNT_EMAILS=user@example.com
OPENAI_GMAIL_MODEL=gpt-5-nano
OPENAI_GMAIL_CONFIDENCE_THRESHOLD=80
OPENAI_GMAIL_TIMEOUT_MS=10000
```

`OPENAI_API_KEY` is optional and server-side only. `OPENAI_ALLOWED_ACCOUNT_EMAILS` is a comma-separated allowlist of application login emails; it defaults to empty, so configuring a key alone grants no account access. The default fallback model is `gpt-5-nano`, a lower-cost model suited to classification; override it with `OPENAI_GMAIL_MODEL` when needed. Deterministic matches never call OpenAI, and unrelated inbox metadata without recruitment signals is excluded before LLM batching. Remaining ambiguous recruitment messages share compact batches of at most 20, with up to four bounded provider requests in flight, so instructions and schemas are not paid for once per email. Gmail metadata retrieval uses bounded parallel requests, and each Gmail or Google token request aborts after 10 seconds, so a stalled provider call cannot hold a worker indefinitely. Manual sync failures stop after one attempt so users can retry without waiting through exponential backoff; scheduled syncs retain automatic retries. When the signed-in account is not allowed—or the provider times out, fails, or returns invalid or insufficiently confident output—Gmail synchronization continues with deterministic results and leaves that ambiguous message unmatched. The fallback validates indexed structured output and only creates a review suggestion; it never changes an application directly.

The SMTP configuration also sends password-reset and email-verification links. Without SMTP, authentication and profile management continue to work, while recovery requests return a non-disclosing acknowledgement without sending mail. Set `PUBLIC_API_URL` to the externally reachable backend origin so calendar subscription URLs work outside the browser.

Redis protects password login, signup, password reset, and verification email delivery from repeated account and network attempts; authentication protection fails closed with a safe retry response if Redis is unavailable. Redis also supports automatic Gmail synchronization through a separate BullMQ worker. Docker Compose configures it automatically. When running services separately, set `REDIS_URL=redis://localhost:6379`, build the backend, and run `npm run start:worker` for scheduled work.

Reminder delivery is optional. Generate Web Push credentials with `npx web-push generate-vapid-keys`, then configure `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and a `VAPID_SUBJECT` such as `mailto:admin@example.com`. Email delivery requires `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM`, and provider credentials in `SMTP_USER` and `SMTP_PASSWORD` when required. The Notifications page shows unavailable channels until their server configuration is complete.

## API overview

All management and user-data endpoints require an authenticated session and enforce user or workspace membership. The calendar feed is the exception: its high-entropy URL is a revocable bearer secret for calendar clients that cannot send a session cookie.

| Area | Endpoints |
| --- | --- |
| Health and auth | `GET /api/health`, `POST /api/auth/signup`, `GET /api/auth/session`, `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, `POST /api/auth/verify-email`, `POST /api/auth/resend-verification`, `GET /api/auth/google` |
| Account | `GET/PATCH/DELETE /api/account` |
| Workspaces | `GET/POST /api/workspaces`, plus members and invitations under `/api/workspaces/:id` |
| Data portability | `GET /api/data/export`, `POST /api/data/import` |
| Calendar | `GET /api/calendar/export`, `GET/POST/DELETE /api/calendar/subscription`, `GET /api/calendar/feed/:token` |
| Applications | `GET/POST /api/applications`, `GET/PATCH/DELETE /api/applications/:id`, `GET /api/applications/search` |
| Sprints | `GET /api/sprints`, `GET /api/sprints/current`, `GET /api/sprints/archived`, `POST /api/sprints/schedule`, `PATCH/DELETE /api/sprints/:id`, `POST /api/sprints/start` |
| Resume uploads | `POST/DELETE /api/applications/resume-uploads`, `GET /api/applications/:id/resume`, `GET /api/applications/:id/resume-download` |
| Cover-letter uploads | `POST/DELETE /api/applications/cover-letter-uploads`, `GET /api/applications/:id/cover-letter`, `GET /api/applications/:id/cover-letter-download` |
| Uploaded resume library | `GET /api/resumes/uploads` |
| Resume tags (API name: resume versions) | `GET/POST /api/resumes`, `PATCH/DELETE /api/resumes/:id` |
| Timeline | `GET/POST /api/applications/:id/events` |
| Reminders | `GET /api/reminders`, `GET /api/reminders/suggestions`, `POST /api/reminders/suggestions/:id`, `PATCH/DELETE /api/reminders/:id` |
| Notifications | `GET/PATCH /api/notifications/settings`, `POST/DELETE /api/notifications/subscriptions` |
| Dashboard | `GET /api/dashboard/summary` |
| Job Scan | `GET /api/job-scan`, `GET/PUT/DELETE /api/job-scan/views` |
| LinkedIn Jobs | `GET /api/linkedin-jobs` |
| Gmail | `GET /api/gmail/status`, `GET /api/gmail/connect`, `POST /api/gmail/sync`, `GET /api/gmail/sync/:jobId`, `PATCH /api/gmail/schedule`, `GET /api/gmail/reviews`, `PATCH /api/gmail/reviews/:id`, `DELETE /api/gmail/connection` |
| Browser extension | `GET/POST /api/browser-extension/tokens`, `DELETE /api/browser-extension/tokens/:id`, `POST /api/browser-extension/captures` |

API responses include `Server-Timing` and `X-Response-Time-Ms` headers. Application list/search responses also report aggregate database duration and query count; query text, parameters, and request data are not logged or retained. The applications table uses the requested page size, while board and chooser views load every application through bounded pages of 50.

## Development

Interactive backend API documentation: [Swagger UI](http://localhost:3000/api-docs/) (available while the backend is running). The machine-readable OpenAPI document is available at [openapi.json](http://localhost:3000/api-docs.json). See the [API documentation guide](docs/api.md) for maintenance and authentication details.

To start the full local stack with one command on macOS (PostgreSQL 17 from Homebrew, Redis from Homebrew, backend, and frontend):

```bash
./scripts/start-local.sh
```

The script also makes sure the local development settings exist: it adds `ENABLE_PASSWORD_LOGIN=true` to `backend/.env` and `VITE_API_URL` and `VITE_ENABLE_PASSWORD_LOGIN=true` to `frontend/.env` when they are missing, without changing values you have already set. Open the app at <http://localhost:5173>; the browser only accepts sign-in requests from `localhost`, not `127.0.0.1`.

The script reads `LOCAL_DATABASE_URL` from an untracked `~/.careerledger-env` file (for example `LOCAL_DATABASE_URL=postgresql://jobtracker:<password>@127.0.0.1:5433/jobtracker`), so the password stays out of the repository. It starts PostgreSQL on port `5433` using the data directory `~/.careerledger-pg`, starts Redis on `6379`, applies Prisma migrations, and starts the backend on `3000`, the background worker (Gmail sync, reminders, and the application sheet), and the frontend on `5173`. Services that are already running are reused. Logs are written to `~/.careerledger-logs`. The script runs the backend, worker, and frontend in the background and does not stop anything. To stop the stack, run:

```bash
kill $(lsof -tiTCP:3000 -sTCP:LISTEN) $(lsof -tiTCP:5173 -sTCP:LISTEN)
pkill -f src/gmail-sync-worker.ts
pg_ctl -D ~/.careerledger-pg -m fast stop
brew services stop redis
```

Run PostgreSQL through Docker and start the applications separately:

```bash
docker compose up -d postgres

cd backend
npm install
cp .env.example .env
npm run db:migrate
npm run dev
```

In another terminal:

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Run the standard checks:

```bash
cd backend && npm test && npm run typecheck && npm run build
cd ../frontend && npm test && npm run lint && npm run build
```

Check dependency advisories before release:

```bash
cd backend && npm audit --audit-level=high
cd ../frontend && npm audit --audit-level=high
```

Run the critical browser workflows with PostgreSQL available at the backend `DATABASE_URL`:

```bash
cd frontend
npx playwright install chromium
npm run test:e2e
```

Playwright refuses a non-test database URL, defaults local runs to `jobtracker_test`, generates an ephemeral local demo password when protected test credentials are absent, and uses the Compose Redis service exposed on port `6379`. It migrates and seeds the isolated database, starts the backend and frontend on ports `3001` and `4173`, and covers login/logout, application CRUD and validation, board/sprint/timeline/reminder workflows, resume and cover-letter uploads, resume tags, dashboards, notification capabilities, themes, and responsive layouts. Pull-request verification uploads traces, screenshots, videos, and the HTML report after failures.

## Production deployment

Production is served at <https://d2g95c1jos960v.cloudfront.net>.

The production Compose stack runs frontend, backend, and PostgreSQL on EC2. PostgreSQL uses a named Docker volume and survives normal deployments and instance restarts. CloudFront provides the browser-facing HTTPS URL and forwards `/api` to the EC2 frontend proxy.

Pushes to `master` run verification first. When the root `package.json` version has not been released, GitHub Actions publishes versioned images, deploys them to EC2, retains the current and previous application image releases for rollback, cleans older local Docker images and GHCR package versions, and creates the matching GitHub Release from `CHANGELOG.md`. Deployment uses short-lived GitHub OIDC credentials and temporary runner SSH access. Dependabot npm patch updates may be squash-merged automatically only after all protected verification checks pass; major and minor updates remain manual.

The existing AWS infrastructure is described in [infrastructure](infrastructure/README.md). Terraform adopts EC2, Elastic IP, CloudFront, WAF, S3, IAM, and GitHub OIDC resources into encrypted, versioned remote state with native S3 locking. Terraform does not deploy the application or manage Docker volumes and must not be applied until its import plan has been reviewed for replacement or deletion.

To create an isolated production environment and start every service with one interactive command, authenticate the AWS CLI and GitHub CLI, install Terraform 1.10+, and run `./scripts/provision-production.sh`. The command shows saved Terraform plans for approval, provisions the stack without SSH, starts Docker Compose through Systems Manager, configures GitHub deployment variables, and waits for the public HTTPS health check.

Demo credentials are runtime secrets. Do not commit them, reuse them elsewhere, or use demonstration accounts for sensitive personal data.

Read [docs/deployment.md](docs/deployment.md) before configuring a new instance.

## Documentation

- [Contributing guide](CONTRIBUTING.md)
- [Release changelog](CHANGELOG.md)
- [Agent instructions](AGENTS.md)
- [Project skills](SKILLS.md)
- [Current behavior specifications](features/v0.1)
- [Roadmap specifications](features/roadmap)
- [Development standards](docs/standards)
- [Production deployment guide](docs/deployment.md)
- [Terraform infrastructure guide](infrastructure/README.md)
- [Backend API and Swagger guide](docs/api.md)
- [Architecture](docs/architecture.md)
- [Database model](docs/database.md)
- [Security and privacy](docs/security.md)
- [Troubleshooting](docs/troubleshooting.md)
- [Browser extension setup and security](docs/browser-extension.md)

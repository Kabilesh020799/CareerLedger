# Troubleshooting

If password-reset mail does not arrive, confirm the SMTP settings and verified sender. The public acknowledgement remains intentionally identical for unknown accounts and delivery failures.

If a shared workspace appears empty, select it again and confirm requests include `X-Workspace-Id`. If a calendar subscription points to localhost, set `PUBLIC_API_URL` to the public backend origin and rotate the link; rotated or revoked URLs intentionally return not found.

## Terraform refuses to initialize or plan

Use Terraform 1.10 or newer because production state uses native S3 lockfiles. Bootstrap the state bucket first, copy `infrastructure/production/backend.hcl.example` to the ignored `backend.hcl`, and run `terraform init -backend-config=backend.hcl`. An `InvalidClientTokenId` error means the active AWS credentials are expired or inconsistent; refresh the operator session before planning. Never bypass the remote backend or apply an adoption plan that proposes production replacement or deletion.

## GitHub Actions cannot assume the AWS deployment role

If `configure-aws-credentials` reports `Not authorized to perform sts:AssumeRoleWithWebIdentity`, compare the role trust policy's `token.actions.githubusercontent.com:sub` condition with the workflow environment and the repository's OIDC customization. For CareerLedger's `production` environment, it must be exactly `repo:Kabilesh020799@47252881/CareerLedger@1326925254:environment:production`. Update `github_oidc_subject` in the ignored production Terraform variables, run a reviewed `terraform plan`, and apply only the in-place trust-policy change. Do not weaken the condition to all repositories or all branches.

## One-command provisioning cannot reach the instance

Confirm the instance appears as `Online` in Systems Manager and that cloud-init completed. The standalone instance has no SSH ingress by design. Inspect `/var/log/cloud-init-output.log` through an SSM session when necessary. If the first build fails on a small instance, retry with `INSTANCE_TYPE=t3.medium`; the generated database credentials and Docker volumes remain on the encrypted EBS volume.

## Docker daemon permission denied

If `docker info` cannot access `/var/run/docker.sock`, add the deployment user to the Docker group, log out and back in, and verify `docker info` succeeds without `sudo`.

## Docker disk usage or image cleanup

Inspect local image usage without touching containers or volumes:

```bash
docker system df
docker image ls ghcr.io/kabilesh020799/jobapplicationtracker-backend
docker image ls ghcr.io/kabilesh020799/jobapplicationtracker-frontend
```

A successful release deployment cleans old tags from those two application repositories and prunes dangling layers only after the new release passes its health check. The current and previous `IMAGE_TAG` values remain available for rollback. If cleanup fails, the healthy containers remain active but the GitHub Release is not published; inspect the deployment output before retrying. Do not run `docker system prune --volumes` because it can delete PostgreSQL and Redis data.

GHCR cleanup runs before the GitHub Release is published and keeps the package versions carrying the current and previous release tags. If the cleanup step fails, the healthy deployment remains running but release publication is blocked; inspect the workflow's `packages: write` permission and retry the verified release after correcting the GitHub API or registry failure.

## `docker --env-file` is unknown

`--env-file` belongs to Docker Compose, not the root Docker command. Install the Compose plugin and use `docker compose --env-file .env -f compose.production.yml up -d`.

Local Playwright runs use the isolated `jobtracker_test` database and the Compose Redis service on `127.0.0.1:6379`. Start both dependencies with `docker compose up -d postgres redis`; do not point `DATABASE_URL` at the development database.

## Deployment SSH timeout

Confirm the instance is running, `DEPLOY_HOST` uses its current Elastic IP or stable hostname, port 22 is reachable, and the workflow's OIDC role can temporarily update the intended security group.

## Host key verification failed

Generate `DEPLOY_KNOWN_HOSTS` with `ssh-keyscan -H <host>` from a trusted network and compare its fingerprint with the instance before storing it in the GitHub production environment.

## Prisma client module missing

Run `npm run db:generate` in `backend`. Docker and CI builds run generation before TypeScript compilation; do not edit generated client files.

## Dependency audit fails

Run `npm audit --audit-level=high` from `backend` or `frontend` and review the advisory path before changing versions. The backend keeps Prisma 7.9.1 and temporarily overrides vulnerable transitive `deepmerge-ts`, `fast-uri`, `mysql2`, and `qs` dependencies with patched versions (`8.0.2`, `3.1.7`, `3.24.2`, and `6.16.0`); do not use `npm audit fix --force` to downgrade Prisma. Dependabot monitors the upstream packages for releases that can remove these compatibility overrides. A failed `Verify` check, or a major/minor update, intentionally prevents automatic merging.

## Swagger page does not load

Confirm the backend is running and `GET /api/health` succeeds. Swagger redirects `/api-docs` to `/api-docs/`. Rebuild the backend container after changing OpenAPI or route JSDoc: `docker compose up -d --build backend`.

## CloudFront returns 403 for API requests

The API behavior must allow `GET, HEAD, OPTIONS, PUT, POST, PATCH, DELETE`, disable caching, and forward cookies, headers, and query strings. Confirm the origin points to the frontend proxy and its security group permits the CloudFront origin-facing prefix list.

## Browser reports mixed content

An HTTPS frontend cannot call an HTTP API. Use the same HTTPS origin with `/api` proxied to the backend, or provide an HTTPS API origin.

## S3 upload CORS failure

Set CORS on the S3 bucket, not the IAM role. Allow the exact application origin and `POST`, `GET`, and `HEAD`. Keep the bucket private; a 403 from the bucket root is expected. If only cover letters fail, confirm the EC2 role permits `resumes/*` and that the pending-object lifecycle rule does not target `resumes/cover-letters/active/`.

## Google `redirect_uri_mismatch`

The Google OAuth client's authorized redirect URI must exactly match the application callback, including scheme, hostname, port, and path. Public callbacks require HTTPS and normally a domain controlled by the developer. Add test users while the consent screen remains in testing.

## Applications are not appearing in the sheet

Confirm `APPLICATION_SHEET_TAB` and the three Job Scan settings are set in the running backend, that the application was created by the configured Job Scan account outside a shared team workspace, and that the service account has **Editor** (not Viewer) access to the spreadsheet. Backend logs show `application_sheet.sync_failed` with the HTTP status; `403` means the service account cannot edit the spreadsheet. The sync runs in the background worker, so confirm it is running (`gmail-worker` in Docker Compose, or `npm run dev:worker` locally). Run `npm run sheet:sync` (or `npm run sheet:sync:dev` locally) in `backend` to add anything missing.

If a status typed in the sheet does not reach CareerLedger, check that the value is one of the eight statuses, that the row's Application ID is unchanged, and that the worker is running. A status that is already what CareerLedger shows, or that the row showed at its previous sync, is not reapplied. If a status changed in CareerLedger does not reach the sheet, check that the worker is running and the service account still has Editor access; the next sync writes it.

## Job Scan cannot load postings

If Job Scan reports that it is disconnected, confirm that all three Job Scan settings are present in the running backend and that the configured user ID matches the signed-in account. If Google Sheets cannot be loaded, confirm the Sheets API is enabled, the service account has Viewer access, and the spreadsheet is reachable. If a tab is missing from Job Scan, check that it is a visible grid tab (not a chart) and that its header row has `Company` and `Role` columns. If links or fit scores are missing, check the `Source URL` and `Fit Score` header names.

## LinkedIn Jobs cannot search

If LinkedIn Jobs says it is not available for the account, confirm that `SEARCHAPI_API_KEY` is set in the running backend and that the signed-in login email is listed in `SEARCHAPI_ALLOWED_ACCOUNT_EMAILS`, then restart the backend. If a search fails, check the backend log for `LinkedIn job search failed`. Status 401 means SearchApi rejected the key; for other statuses, check your SearchApi account's plan and usage.

## Email sync is not available for an account

Gmail sync is off for every account until an administrator enables it. The Email sync page explains this and offers no connect action. An administrator turns it on from **User accounts** with the account's **Email sync** switch. Accounts connected before this setting existed also need an administrator to turn it on; their stored connection is unchanged. If an administrator turns it off, automatic synchronization stops and manual synchronization returns an error until it is enabled again.

## Automatic Gmail synchronization does not run

Check `docker compose ps redis gmail-worker backend`. Verify `REDIS_URL` uses the Compose service hostname (`redis://redis:6379`), inspect worker logs with `docker compose logs gmail-worker`, and confirm Gmail is still connected. The API recreates enabled schedules after restart; a warning on the Gmail page means the worker will retry temporary failures with exponential backoff.

If an improved classifier should recover an older unmatched email, including a company-only acknowledgement such as “Thanks for your interest in Accenture,” deploy the updated backend and choose **Sync now**. Stored message references are re-evaluated once with the new classifier version in batches of up to 100; repeat synchronization if the account has more than 100 older references.

## Manual Gmail synchronization returns a gateway timeout

Current releases queue **Sync now** and return `202` before Gmail or optional OpenAI classification begins. If CloudFront still returns `504`, confirm the deployed frontend and backend use the same current release, then check `docker compose ps redis gmail-worker backend` and `docker compose logs gmail-worker`. The browser's `POST /api/gmail/sync` request should finish quickly; subsequent `GET /api/gmail/sync/:jobId` requests report background progress. Do not increase the CloudFront origin timeout to hide a synchronous or stopped-worker deployment.

If the job remains queued, verify that the Gmail worker can reach Redis. Gmail and Google token requests are bounded to ten seconds; a scheduled provider timeout is retried by the worker, while a manual timeout reports a safe failure after one attempt so you can retry without waiting through backoff. Reconnect Gmail or retry manually after checking provider availability. Inspect sanitized worker logs; provider responses, email content, OAuth credentials, and API keys must not be logged.

## Ambiguous Gmail messages are not suggested

Deterministic classification always runs first. The optional LLM fallback runs only when those rules return no result. Confirm `OPENAI_API_KEY` is available to both `backend` and `gmail-worker`, and that the signed-in application's login email appears in the comma-separated `OPENAI_ALLOWED_ACCOUNT_EMAILS` value. Matching is case-insensitive; an empty allowlist denies everyone. Optionally verify `OPENAI_GMAIL_MODEL`, `OPENAI_GMAIL_CONFIDENCE_THRESHOLD`, and `OPENAI_GMAIL_TIMEOUT_MS`. Restart both services after changing their environment.

The worker groups ambiguous messages into batches of at most 20 and sends no more than four batches concurrently. A malformed or incomplete batch is discarded rather than partially trusted. Gmail requests have a separate ten-second timeout; `OPENAI_GMAIL_TIMEOUT_MS` controls only the optional model fallback. If repeated ambiguous messages remain unmatched, verify the selected model supports Responses API structured outputs and raise the model timeout only after checking provider latency; increasing metadata or output limits is not required for normal Gmail snippets.

An absent key, timeout, provider error, non-success response, malformed structured response, or result below the confidence threshold intentionally leaves the message unmatched and does not fail synchronization. Never print the API key or email content while investigating. After correcting configuration, choose **Sync now** to re-evaluate eligible stored messages.

## The user-account dashboard is missing

When `ADMIN_ACCOUNT_EMAILS` is empty, sign in as the first environment-configured demo account. If no demo identity is configured, nobody receives administrator access by default. To use another administrator, confirm that account's login email appears in `ADMIN_ACCOUNT_EMAILS`. Matching is case-insensitive and a configured list replaces the demo default. Sign out and back in, or refresh the page, after changing the setting so the session endpoint refreshes the navigation flag. A direct API request from a non-admin correctly returns `403`.

If an intended administrator cannot sign up, that is expected: allowlisted administrator emails are reserved from public account creation. Provision the account before adding its email to the allowlist, then restart the backend and sign in normally.

## Password login is temporarily limited

A `429` response means the account or network address exceeded its temporary login allowance. Respect the response's `Retry-After` seconds instead of repeatedly retrying. A `503` response with the same header means Redis protection is unavailable; login, signup, and recovery email endpoints fail closed until the backend can reach Redis again. Confirm Redis is healthy and `REDIS_URL` is reachable from the backend, and inspect only sanitized `auth.*.protection_unavailable` events. Do not print raw usernames, passwords, or Redis connection strings while investigating.

Password reset and verification resend requests share a separate recovery budget. A `429` from either endpoint can be caused by the normalized email or the originating network address; wait for `Retry-After` rather than switching endpoints or repeatedly retrying.

## Signed out after closing the browser

This is expected when Remember me was not selected at sign-in: the session cookie belongs to the browser session. Select Remember me on the sign-in page to stay signed in on that device across browser restarts. A remembered session also ends after 30 days without use, and signing out ends it immediately. On shared computers, leave Remember me unchecked and sign out when finished.

## Data after restart

Normal `docker compose down` and container recreation preserve the named PostgreSQL volume. Do not use `docker compose down --volumes` unless deleting the database is intentional.

## Extension cannot read a posting

Use a normal HTTP or HTTPS tab rather than browser-internal pages. Reload the tab after installing or updating the unpacked extension. Some publishers omit structured `JobPosting` metadata, so review and complete the proposed fields manually.

## Extension capture returns 401

Create a new token from the application's Extension page and save it in the popup. The previous token may be expired, revoked, mistyped, or associated with a deleted account. Never place the token in page source or browser console output.

## Extension cannot reach a different deployment

Manifest V3 requires API origins in `host_permissions`. Add the deployment's exact origin to `extension/manifest.json`, reload the unpacked extension, and configure the matching `/api` URL in its popup.

## Notification channel is unavailable

Email requires both `SMTP_HOST` and `SMTP_FROM`; authenticated providers also require `SMTP_USER` and `SMTP_PASSWORD`. Browser push requires a matching `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`. Restart the API and worker after changing environment values.

Browser push requires HTTPS except on localhost. If permission was denied, restore notification permission in the browser's site settings and enable the channel again. Changing VAPID keys invalidates existing subscriptions, so disable and re-enable browser push after a key rotation.

import type { OpenAPIV3 } from "openapi-types";
import swaggerJSDoc from "swagger-jsdoc";

export const openApiDocument: OpenAPIV3.Document = {
  openapi: "3.0.3",
  info: {
    title: "CareerLedger API",
    version: process.env.APP_VERSION ?? "development",
    description:
      "The CareerLedger API helps authenticated users manage their job-search pipeline. Use it to create and update applications, attach and download resumes, review follow-up reminders, view dashboard analytics, and synchronize job-related Gmail messages. Application, resume, reminder, and Gmail records are private to the signed-in user.",
  },
  servers: [{ url: "/", description: "Current server" }],
  tags: [
    { name: "Health" },
    { name: "Authentication" },
    { name: "Applications" },
    { name: "Sprints" },
    { name: "Resumes" },
    { name: "Cover Letters" },
    { name: "Reminders" },
    { name: "Dashboard" },
    { name: "Job Scan" },
    { name: "LinkedIn Jobs" },
    { name: "Gmail" },
    { name: "Browser Extension" },
    { name: "Notifications" },
    { name: "Administration" },
  ],
  components: {
    headers: {
      ServerTiming: {
        description:
          "Aggregate request timing. Application collection endpoints also include database duration and query count without SQL or parameter data.",
        schema: { type: "string" },
      },
      ResponseTimeMs: {
        description: "Total request duration in milliseconds.",
        schema: { type: "string" },
      },
    },
    securitySchemes: {
      sessionCookie: { type: "apiKey", in: "cookie", name: "job-tracker-session" },
      extensionToken: { type: "http", scheme: "bearer", bearerFormat: "CareerLedger extension token" },
    },
    schemas: {
      ScanJob: {
        type: "object",
        required: ["row", "company", "role", "dateFound", "postedOn", "postedOnApproximate", "location", "sourceUrl", "fitScore"],
        properties: {
          row: { type: "integer", minimum: 2, description: "Original row number within its spreadsheet tab." },
          company: { type: "string" },
          role: { type: "string" },
          dateFound: { type: "string", nullable: true },
          postedOn: { type: "string", format: "date", nullable: true, description: "Day the posting went live, from a posting date column or the job description." },
          postedOnApproximate: { type: "boolean", description: "Whether postedOn was worked out from a relative age such as \"2 days ago\"." },
          location: { type: "string", nullable: true },
          sourceUrl: { type: "string", format: "uri", nullable: true },
          fitScore: { type: "number", minimum: 0, maximum: 5, nullable: true, description: "Score from the tab's Fit Score column, when present." },
        },
      },
      ScanTab: {
        type: "object",
        required: ["id", "title", "jobs"],
        properties: {
          id: { type: "integer", description: "Google Sheets tab ID." },
          title: { type: "string", description: "Spreadsheet tab name." },
          jobs: { type: "array", items: { $ref: "#/components/schemas/ScanJob" } },
        },
      },
      JobScanView: {
        type: "object",
        required: ["url", "viewedAt"],
        properties: {
          url: { type: "string", format: "uri", description: "Normalized posting link." },
          viewedAt: { type: "string", format: "date-time", description: "When the user last opened the posting." },
        },
      },
      JobScanViewInput: {
        type: "object",
        required: ["url"],
        additionalProperties: false,
        properties: {
          url: { type: "string", format: "uri", maxLength: 2048, description: "HTTP or HTTPS posting link, as Job Scan returned it." },
        },
      },
      LinkedInJob: {
        type: "object",
        required: ["id", "title", "company", "location", "postedOn", "postedAgo", "url"],
        properties: {
          id: { type: "string", description: "LinkedIn job ID." },
          title: { type: "string" },
          company: { type: "string", nullable: true },
          location: { type: "string", nullable: true },
          postedOn: { type: "string", nullable: true, description: "Posting date." },
          postedAgo: { type: "string", nullable: true, description: "Relative posting age, such as 1 day ago." },
          url: { type: "string", format: "uri", nullable: true },
        },
      },
      Application: {
        type: "object",
        required: ["id", "company", "jobTitle", "status", "createdAt", "updatedAt"],
        properties: {
          id: { type: "string" }, company: { type: "string" }, jobTitle: { type: "string" },
          location: { type: "string", nullable: true }, jobUrl: { type: "string", nullable: true },
          source: { type: "string", nullable: true }, notes: { type: "string", nullable: true },
          jobDescription: { type: "string", nullable: true }, capturedAt: { type: "string", format: "date-time", nullable: true },
          skills: { type: "array", items: { type: "string" } }, experienceRequirements: { type: "string", nullable: true },
          salaryMin: { type: "number", nullable: true }, salaryMax: { type: "number", nullable: true },
          salaryCurrency: { type: "string", nullable: true }, salaryPeriod: { type: "string", enum: ["HOUR", "DAY", "WEEK", "MONTH", "YEAR"], nullable: true },
          workMode: { type: "string", enum: ["REMOTE", "HYBRID", "ONSITE"], nullable: true },
          status: { type: "string", enum: ["SAVED", "APPLIED", "SCREENING", "ASSESSMENT", "INTERVIEW", "OFFER", "REJECTED", "WITHDRAWN"] },
          appliedAt: { type: "string", format: "date-time", nullable: true },
          resumeAttachment: { type: "object", nullable: true, properties: { fileName: { type: "string" }, mimeType: { type: "string" }, size: { type: "integer" }, createdAt: { type: "string", format: "date-time" } } },
          coverLetterAttachment: { type: "object", nullable: true, properties: { fileName: { type: "string" }, mimeType: { type: "string" }, size: { type: "integer" }, createdAt: { type: "string", format: "date-time" } } },
          sprint: { allOf: [{ $ref: "#/components/schemas/Sprint" }], nullable: true },
          createdAt: { type: "string", format: "date-time" }, updatedAt: { type: "string", format: "date-time" },
        },
      },
      ApplicationInput: {
        type: "object",
        required: ["company", "jobTitle"],
        properties: {
          company: { type: "string" }, jobTitle: { type: "string" },
          location: { type: "string", nullable: true }, jobUrl: { type: "string", format: "uri", pattern: "^https?://", nullable: true, description: "Absolute HTTP or HTTPS job URL." },
          source: { type: "string", nullable: true }, notes: { type: "string", nullable: true },
          status: { $ref: "#/components/schemas/ApplicationStatus" }, appliedAt: { type: "string", format: "date-time", nullable: true },
          resumeVersionId: { type: "string", nullable: true }, resumeUploadKey: { type: "string" }, coverLetterUploadKey: { type: "string" },
        },
      },
      ApplicationStatus: { type: "string", enum: ["SAVED", "APPLIED", "SCREENING", "ASSESSMENT", "INTERVIEW", "OFFER", "REJECTED", "WITHDRAWN"] },
      Sprint: {
        type: "object",
        required: ["id", "name", "sequence", "status", "durationDays", "startedAt", "scheduledStartAt", "endsAt", "createdAt", "updatedAt"],
        properties: {
          id: { type: "string" },
          userId: { type: "string" },
          workspaceId: { type: "string", nullable: true },
          name: { type: "string" },
          sequence: { type: "integer", minimum: 1 },
          status: { type: "string", enum: ["ACTIVE", "CLOSED", "SCHEDULED"] },
          durationDays: { type: "integer", minimum: 1, maximum: 90 },
          startedAt: { type: "string", format: "date-time" },
          scheduledStartAt: { type: "string", format: "date-time", nullable: true },
          endsAt: { type: "string", format: "date-time" },
          closedAt: { type: "string", format: "date-time", nullable: true },
          applicationCount: { type: "integer", minimum: 0 },
          rejectedCount: { type: "integer", minimum: 0 },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      CurrentSprint: {
        type: "object",
        required: ["sprint", "applications"],
        properties: {
          sprint: { allOf: [{ $ref: "#/components/schemas/Sprint" }], nullable: true },
          applications: { type: "array", items: { $ref: "#/components/schemas/Application" } },
        },
      },
      ArchivedSprintGroup: {
        type: "object",
        required: ["sprint", "applications"],
        properties: {
          sprint: { $ref: "#/components/schemas/Sprint" },
          applications: { type: "array", items: { $ref: "#/components/schemas/Application" } },
        },
      },
      SprintStartResult: {
        type: "object",
        required: ["sprint", "previousSprint", "carriedOverCount", "closedRejectedCount"],
        properties: {
          sprint: { $ref: "#/components/schemas/Sprint" },
          previousSprint: { allOf: [{ $ref: "#/components/schemas/Sprint" }], nullable: true },
          carriedOverCount: { type: "integer", minimum: 0 },
          closedRejectedCount: { type: "integer", minimum: 0 },
        },
      },
      SprintActiveConflict: {
        type: "object",
        required: ["error", "endsAt"],
        properties: {
          error: { type: "string" },
          endsAt: { type: "string", format: "date-time" },
        },
      },
      SprintScheduleConflict: {
        type: "object",
        required: ["error"],
        properties: {
          error: { type: "string" },
          scheduledStartAt: { type: "string", format: "date-time", nullable: true },
          requiredStartAt: { type: "string", format: "date-time", nullable: true },
        },
      },
      ApplicationEvent: { type: "object", properties: { id: { type: "string" }, type: { type: "string", enum: ["NOTE", "STATUS_CHANGE"] }, description: { type: "string" }, fromStatus: { $ref: "#/components/schemas/ApplicationStatus" }, toStatus: { $ref: "#/components/schemas/ApplicationStatus" }, occurredAt: { type: "string", format: "date-time" } } },
      Reminder: { type: "object", properties: { id: { type: "string" }, applicationId: { type: "string" }, type: { type: "string", enum: ["FOLLOW_UP", "DEADLINE"] }, description: { type: "string" }, dueAt: { type: "string", format: "date-time" }, completedAt: { type: "string", format: "date-time", nullable: true } } },
      ResumeVersion: { type: "object", properties: { id: { type: "string" }, name: { type: "string" }, notes: { type: "string", nullable: true }, createdAt: { type: "string", format: "date-time" }, updatedAt: { type: "string", format: "date-time" } } },
      GmailStatus: { type: "object", required: ["configured", "accessEnabled", "connected", "synchronizedMessages", "automaticSync"], properties: { configured: { type: "boolean" }, accessEnabled: { type: "boolean", description: "Whether an administrator has enabled Gmail sync for this account." }, connected: { type: "boolean" }, gmailEmail: { type: "string", nullable: true }, lastSyncedAt: { type: "string", format: "date-time", nullable: true }, synchronizedMessages: { type: "integer" }, automaticSync: { type: "object", required: ["enabled", "intervalMinutes"], properties: { enabled: { type: "boolean" }, intervalMinutes: { type: "integer", enum: [15, 30, 60, 180, 360, 720, 1440] }, lastAttemptAt: { type: "string", format: "date-time", nullable: true }, lastError: { type: "string", nullable: true } } } } },
      GmailSyncResult: { type: "object", required: ["synchronizationType", "fetchedMessages", "newMessages", "duplicateMessages", "analyzedMessages", "detectedUpdates", "lastSyncedAt"], properties: { synchronizationType: { type: "string", enum: ["full", "incremental"] }, fetchedMessages: { type: "integer" }, newMessages: { type: "integer" }, duplicateMessages: { type: "integer" }, analyzedMessages: { type: "integer" }, detectedUpdates: { type: "integer" }, lastSyncedAt: { type: "string", format: "date-time" } } },
      GmailSyncStart: { type: "object", required: ["jobId", "status"], properties: { jobId: { type: "string" }, status: { type: "string", enum: ["queued", "running"] } } },
      GmailSyncJobStatus: { type: "object", required: ["jobId", "status"], properties: { jobId: { type: "string" }, status: { type: "string", enum: ["queued", "running", "completed", "failed"] }, result: { $ref: "#/components/schemas/GmailSyncResult" }, error: { type: "string" } } },
      NotificationSettings: { type: "object", required: ["emailEnabled", "browserPushEnabled", "emailAvailable", "browserPushAvailable", "browserSubscribed"], properties: { emailEnabled: { type: "boolean" }, browserPushEnabled: { type: "boolean" }, emailAvailable: { type: "boolean" }, browserPushAvailable: { type: "boolean" }, browserSubscribed: { type: "boolean" }, vapidPublicKey: { type: "string", nullable: true } } },
      AdminUserSummary: { type: "object", required: ["id", "email", "createdAt", "authMethods", "applicationCount", "workspaceCount"], properties: { id: { type: "string" }, username: { type: "string", nullable: true }, email: { type: "string", format: "email" }, name: { type: "string", nullable: true }, emailVerifiedAt: { type: "string", format: "date-time", nullable: true }, createdAt: { type: "string", format: "date-time" }, authMethods: { type: "object", required: ["password", "google"], properties: { password: { type: "boolean" }, google: { type: "boolean" } } }, applicationCount: { type: "integer" }, workspaceCount: { type: "integer" }, gmailSyncEnabled: { type: "boolean" } } },
      Error: { type: "object", properties: { error: { type: "string" } } },
    },
  },
  paths: {
    "/api/health": { get: { tags: ["Health"], summary: "Check whether the API is running", description: "Use this endpoint for container health checks and load-balancer probes. It does not require authentication.", responses: { "200": { description: "The API is healthy.", headers: { "Server-Timing": { $ref: "#/components/headers/ServerTiming" }, "X-Response-Time-Ms": { $ref: "#/components/headers/ResponseTimeMs" } } } } } },
    "/api/auth/signup": { post: { tags: ["Authentication"], summary: "Create a password account", description: "Creates a private user account, hashes the password with bcrypt, and starts an authenticated session. Available when password authentication is enabled and protected by separate Redis account/IP attempt limits.", requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["name", "username", "email", "password"], properties: { name: { type: "string", minLength: 2, maxLength: 80 }, username: { type: "string", minLength: 3, maxLength: 32, pattern: "^[a-zA-Z0-9_-]+$" }, email: { type: "string", format: "email", maxLength: 254 }, password: { type: "string", format: "password", minLength: 12, maxLength: 72, description: "Must include uppercase and lowercase letters and a number." } } } } } }, responses: { "201": { description: "Account created and session started." }, "400": { description: "Account details failed validation.", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } }, "409": { description: "The username or email is already registered.", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } }, "429": { description: "Account or IP signup-attempt limit reached.", headers: { "Retry-After": { schema: { type: "integer" } } }, content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } } } } },
    "/api/auth/login": { post: { tags: ["Authentication"], summary: "Sign in with username and password", description: "Creates the secure session cookie used by protected endpoints. Redis-backed account and IP limits progressively delay repeated attempts and temporarily lock abusive clients.", requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["username", "password"], properties: { username: { type: "string" }, password: { type: "string", format: "password" } } } } } }, responses: { "200": { description: "Signed in and session created." }, "401": { description: "Invalid credentials. The response does not identify which credential failed.", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } }, "429": { description: "Account or IP attempt limit reached. Retry-After contains the remaining lockout duration.", headers: { "Retry-After": { schema: { type: "integer" }, description: "Seconds until another attempt is permitted." } }, content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } } } } },
    "/api/auth/session": { get: { tags: ["Authentication"], summary: "Get the current signed-in user", description: "Lets the frontend restore authentication state and its server-derived administrator flag after a page refresh.", responses: { "200": { description: "Current session details." } } } },
    "/api/auth/logout": { post: { tags: ["Authentication"], summary: "Sign out the current user", description: "Clears the session cookie and ends the current login session.", responses: { "204": { description: "Signed out." } } } },
    "/api/applications": {
      get: { tags: ["Applications"], summary: "List applications", description: "Returns the signed-in user's applications. New collection consumers should use the bounded search endpoint.", security: [{ sessionCookie: [] }], responses: { "200": { description: "Applications", headers: { "Server-Timing": { $ref: "#/components/headers/ServerTiming" }, "X-Response-Time-Ms": { $ref: "#/components/headers/ResponseTimeMs" } }, content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/Application" } } } } } } },
      post: { tags: ["Applications"], summary: "Create an application", description: "Adds a company and role to the user's job-search pipeline. A resume, cover letter, or both can be attached before saving.", security: [{ sessionCookie: [] }], requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/ApplicationInput" } } } }, responses: { "201": { description: "Application created." }, "400": { description: "Validation error" } } },
    },
    "/api/applications/search": { get: { tags: ["Applications"], summary: "Search, filter, sort, and paginate applications", description: "Supports text search, status/source/date filters, sorting, and page sizes of 10, 20, or 50.", security: [{ sessionCookie: [] }], parameters: [
      { name: "search", in: "query", schema: { type: "string" } }, { name: "status", in: "query", schema: { $ref: "#/components/schemas/ApplicationStatus" } }, { name: "source", in: "query", schema: { type: "string" } },
      { name: "appliedFrom", in: "query", schema: { type: "string", format: "date" } }, { name: "appliedTo", in: "query", schema: { type: "string", format: "date" } },
      { name: "sortBy", in: "query", schema: { type: "string", enum: ["appliedAt", "createdAt", "updatedAt", "company"], default: "createdAt" } }, { name: "sortOrder", in: "query", schema: { type: "string", enum: ["asc", "desc"], default: "desc" } },
      { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } }, { name: "limit", in: "query", schema: { type: "integer", enum: [10, 20, 50], default: 20 } },
    ], responses: { "200": { description: "Paginated discovery result.", headers: { "Server-Timing": { $ref: "#/components/headers/ServerTiming" }, "X-Response-Time-Ms": { $ref: "#/components/headers/ResponseTimeMs" } } }, "400": { description: "Invalid query." } } } },
    "/api/sprints": { get: { tags: ["Sprints"], summary: "List sprint history", description: "Returns the signed-in user's or selected workspace's sprints from newest to oldest.", security: [{ sessionCookie: [] }], responses: { "200": { description: "Sprint history.", content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/Sprint" } } } } }, "401": { description: "Authentication required." } } } },
    "/api/sprints/current": { get: { tags: ["Sprints"], summary: "Get the current sprint", description: "Returns the active sprint and its applications, or a null sprint and empty application list before the first sprint starts.", security: [{ sessionCookie: [] }], responses: { "200": { description: "Current sprint view.", content: { "application/json": { schema: { $ref: "#/components/schemas/CurrentSprint" } } } } } } },
    "/api/sprints/archived": { get: { tags: ["Sprints"], summary: "List archived sprints", description: "Returns closed sprints for the signed-in user or selected workspace, newest first, with every application still assigned to each closed sprint.", security: [{ sessionCookie: [] }], responses: { "200": { description: "Archived sprint groups.", content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/ArchivedSprintGroup" } } } } }, "401": { description: "Authentication required." } } } },
    "/api/sprints/schedule": { post: { tags: ["Sprints"], summary: "Schedule an upcoming sprint", description: "Creates a future scheduled sprint after the active sprint and all existing scheduled plans. The plan stores its scheduled start and planned end without changing application assignments.", security: [{ sessionCookie: [] }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["startsAt"], properties: { name: { type: "string", minLength: 1, maxLength: 100 }, durationDays: { type: "integer", minimum: 1, maximum: 90 }, startsAt: { type: "string", format: "date-time" } } } } } }, responses: { "201": { description: "Sprint scheduled.", content: { "application/json": { schema: { $ref: "#/components/schemas/Sprint" } } } }, "400": { description: "Invalid scheduled sprint data." }, "401": { description: "Authentication required." }, "403": { description: "Selected workspace is read-only." }, "404": { description: "Selected workspace was not found." }, "409": { description: "The requested start time is in the past or overlaps an existing sprint plan.", content: { "application/json": { schema: { $ref: "#/components/schemas/SprintScheduleConflict" } } } } } } },
    "/api/sprints/start": { post: { tags: ["Sprints"], summary: "Start the next sprint", description: "After the active sprint reaches its configured end time, closes it and creates the next sprint in one transaction. Rejected applications remain in the closed sprint; all other applications carry over. With scheduledSprintId, activates only the next scheduled plan after its start time has arrived. Starting early or selecting a plan out of order returns 409 without mutating sprint or application data.", security: [{ sessionCookie: [] }], requestBody: { required: false, content: { "application/json": { schema: { type: "object", properties: { name: { type: "string", minLength: 1, maxLength: 100 }, durationDays: { type: "integer", minimum: 1, maximum: 90, description: "Whole-day sprint duration. Defaults to 14 for the first sprint or inherits the active sprint duration thereafter." }, scheduledSprintId: { type: "string", description: "Activates the next eligible scheduled sprint when its planned start has arrived." } } } } } }, responses: { "201": { description: "Sprint started.", content: { "application/json": { schema: { $ref: "#/components/schemas/SprintStartResult" } } } }, "400": { description: "Invalid sprint name, duration, or scheduled sprint ID." }, "401": { description: "Authentication required." }, "403": { description: "Selected workspace is read-only." }, "404": { description: "Selected workspace was not found." }, "409": { description: "The active sprint has not ended, or the scheduled plan is not ready or next in order.", content: { "application/json": { schema: { oneOf: [{ $ref: "#/components/schemas/SprintActiveConflict" }, { $ref: "#/components/schemas/SprintScheduleConflict" }] } } } } } } },
    "/api/sprints/{id}": {
      parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
      patch: { tags: ["Sprints"], summary: "Edit an upcoming sprint", description: "Updates the name, duration, and/or scheduled start of a future sprint plan. The plan must remain after the active sprint and before the next scheduled plan; application assignments are unchanged.", security: [{ sessionCookie: [] }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", minProperties: 1, properties: { name: { type: "string", minLength: 1, maxLength: 100 }, durationDays: { type: "integer", minimum: 1, maximum: 90 }, startsAt: { type: "string", format: "date-time" } } } } } }, responses: { "200": { description: "Updated sprint plan.", content: { "application/json": { schema: { $ref: "#/components/schemas/Sprint" } } } }, "400": { description: "Invalid scheduled sprint data." }, "401": { description: "Authentication required." }, "403": { description: "Selected workspace is read-only." }, "404": { description: "Scheduled sprint not found." }, "409": { description: "The requested plan is in the past or overlaps another sprint plan.", content: { "application/json": { schema: { $ref: "#/components/schemas/SprintScheduleConflict" } } } } } },
      delete: { tags: ["Sprints"], summary: "Cancel an upcoming sprint", description: "Removes a future sprint plan without changing application assignments.", security: [{ sessionCookie: [] }], responses: { "204": { description: "Sprint plan canceled." }, "401": { description: "Authentication required." }, "403": { description: "Selected workspace is read-only." }, "404": { description: "Scheduled sprint not found." } } },
    },
    "/api/applications/resume-uploads": {
      post: { tags: ["Resumes"], summary: "Prepare a resume upload", description: "Validates file metadata and returns either S3 form fields or database fallback instructions.", security: [{ sessionCookie: [] }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["fileName", "mimeType", "size"], properties: { fileName: { type: "string" }, mimeType: { type: "string" }, size: { type: "integer", maximum: 5242880 } } } } } }, responses: { "200": { description: "Upload preparation." }, "400": { description: "Unsupported or oversized file." } } },
      delete: { tags: ["Resumes"], summary: "Abandon a pending resume upload", description: "Deletes a pending object owned by the current user.", security: [{ sessionCookie: [] }], responses: { "204": { description: "Pending upload removed." } } },
    },
    "/api/applications/cover-letter-uploads": {
      post: { tags: ["Cover Letters"], summary: "Prepare a cover-letter upload", description: "Validates PDF, DOC, or DOCX metadata up to 5 MB and returns private S3 form fields or database fallback instructions.", security: [{ sessionCookie: [] }], responses: { "200": { description: "Database fallback mode." }, "201": { description: "Private S3 upload preparation." }, "400": { description: "Unsupported or oversized file." } } },
      delete: { tags: ["Cover Letters"], summary: "Abandon a pending cover-letter upload", description: "Deletes a pending object owned by the current user.", security: [{ sessionCookie: [] }], responses: { "204": { description: "Pending upload removed." }, "404": { description: "Owned upload not found." } } },
    },
    "/api/applications/{id}/events": { parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], get: { tags: ["Applications"], summary: "List application timeline events", security: [{ sessionCookie: [] }], responses: { "200": { description: "Chronological events." } } }, post: { tags: ["Applications"], summary: "Add a manual timeline note", security: [{ sessionCookie: [] }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["type", "description", "occurredAt"], properties: { type: { type: "string", enum: ["NOTE"] }, description: { type: "string", maxLength: 2000 }, occurredAt: { type: "string", format: "date-time" } } } } } }, responses: { "201": { description: "Event created." } } } },
    "/api/applications/{id}/reminders": { parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], get: { tags: ["Reminders"], summary: "List reminders for an application", security: [{ sessionCookie: [] }], responses: { "200": { description: "Application reminders." } } }, post: { tags: ["Reminders"], summary: "Create an application reminder", security: [{ sessionCookie: [] }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["type", "description", "dueAt"], properties: { type: { type: "string", enum: ["FOLLOW_UP", "DEADLINE"] }, description: { type: "string", maxLength: 200 }, dueAt: { type: "string", format: "date-time" } } } } } }, responses: { "201": { description: "Reminder created." } } } },
    "/api/applications/{id}/resume-download": { get: { tags: ["Resumes"], summary: "Prepare a private resume download", description: "Returns a short-lived S3 URL or indicates database fallback mode.", security: [{ sessionCookie: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Download preparation." }, "404": { description: "Application or resume not found." } } } },
    "/api/applications/{id}/resume": { get: { tags: ["Resumes"], summary: "View an attached resume", description: "Returns an owned resume inline or redirects to a short-lived inline S3 URL for private in-app preview.", security: [{ sessionCookie: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Inline resume file bytes." }, "302": { description: "Redirect to a short-lived inline S3 URL." }, "404": { description: "Resume not found." } } } },
    "/api/applications/{id}/cover-letter-download": { get: { tags: ["Cover Letters"], summary: "Prepare a private cover-letter download", security: [{ sessionCookie: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Download preparation." }, "404": { description: "Application or cover letter not found." } } } },
    "/api/applications/{id}/cover-letter": { get: { tags: ["Cover Letters"], summary: "View an attached cover letter", description: "Returns an owned cover letter inline or redirects to a short-lived private S3 URL.", security: [{ sessionCookie: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Inline cover-letter bytes." }, "302": { description: "Redirect to a short-lived inline S3 URL." }, "404": { description: "Cover letter not found." } } } },
    "/api/applications/{id}": {
      parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
      get: { tags: ["Applications"], summary: "Get an application", description: "Loads complete application details, including attached resume and cover-letter metadata.", security: [{ sessionCookie: [] }], responses: { "200": { description: "Application", content: { "application/json": { schema: { $ref: "#/components/schemas/Application" } } } }, "404": { description: "Not found" } } },
      patch: { tags: ["Applications"], summary: "Update an application", description: "Changes editable fields or replaces an attached resume or cover letter. Status changes also create a timeline event transactionally.", security: [{ sessionCookie: [] }], responses: { "200": { description: "Updated" }, "400": { description: "Validation error" } } },
      delete: { tags: ["Applications"], summary: "Delete an application", description: "Permanently removes the selected application and its related user-owned records.", security: [{ sessionCookie: [] }], responses: { "204": { description: "Deleted" } } },
    },
    "/api/dashboard/summary": { get: { tags: ["Dashboard"], summary: "Get dashboard metrics", description: "Returns pipeline counts, source analytics, response/interview/offer rates, and milestone summaries for the dashboard.", security: [{ sessionCookie: [] }], responses: { "200": { description: "Dashboard summary." } } } },
    "/api/admin/users": {
      get: {
        tags: ["Administration"],
        summary: "List account summaries",
        description: "Returns searchable, paginated account metadata and aggregate account totals. Requires a signed-in authorized administrator; an empty ADMIN_ACCOUNT_EMAILS value defaults to the first environment-configured demo account.",
        security: [{ sessionCookie: [] }],
        parameters: [
          { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } },
          { name: "pageSize", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 25 } },
          { name: "search", in: "query", schema: { type: "string", maxLength: 200 } },
        ],
        responses: {
          "200": {
            description: "Paginated account summaries.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    summary: { type: "object", properties: { totalUsers: { type: "integer" }, verifiedUsers: { type: "integer" }, passwordUsers: { type: "integer" }, googleUsers: { type: "integer" } } },
                    users: { type: "array", items: { $ref: "#/components/schemas/AdminUserSummary" } },
                    pagination: { type: "object", properties: { page: { type: "integer" }, pageSize: { type: "integer" }, totalItems: { type: "integer" }, totalPages: { type: "integer" } } },
                  },
                },
              },
            },
          },
          "400": { description: "Invalid pagination or search query." },
          "401": { description: "Authentication required." },
          "403": { description: "Administrator access required." },
        },
      },
    },
    "/api/admin/users/{userId}": {
      parameters: [{ name: "userId", in: "path", required: true, schema: { type: "string", maxLength: 64 } }],
      patch: {
        tags: ["Administration"],
        summary: "Edit an account's details",
        description: "Updates the account's name, username, and email. An empty username clears it. Returns 409 when another account already uses the username or email.",
        security: [{ sessionCookie: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["name", "username", "email"],
                properties: {
                  name: { type: "string", minLength: 2, maxLength: 80 },
                  username: { type: "string", maxLength: 32, description: "Letters, numbers, underscores, or hyphens; 3-32 characters. Empty clears the username." },
                  email: { type: "string", format: "email", maxLength: 254 },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Updated account summary.", content: { "application/json": { schema: { $ref: "#/components/schemas/AdminUserSummary" } } } },
          "400": { description: "Invalid user identifier or details." },
          "401": { description: "Authentication required." },
          "403": { description: "Administrator access required." },
          "404": { description: "User not found." },
          "409": { description: "Username or email is already used by another account." },
        },
      },
    },
    "/api/admin/users/{userId}/password": {
      parameters: [{ name: "userId", in: "path", required: true, schema: { type: "string", maxLength: 64 } }],
      put: {
        tags: ["Administration"],
        summary: "Set an account's password",
        description: "Replaces the account's password using the signup password policy, signs the account out of every session, and voids outstanding password reset links.",
        security: [{ sessionCookie: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["password"],
                properties: { password: { type: "string", minLength: 12, maxLength: 72 } },
              },
            },
          },
        },
        responses: {
          "204": { description: "Password updated." },
          "400": { description: "Invalid user identifier or password." },
          "401": { description: "Authentication required." },
          "403": { description: "Administrator access required." },
          "404": { description: "User not found." },
        },
      },
    },
    "/api/admin/users/{userId}/gmail-sync": {
      parameters: [{ name: "userId", in: "path", required: true, schema: { type: "string", maxLength: 64 } }],
      put: {
        tags: ["Administration"],
        summary: "Enable or disable Gmail sync for an account",
        description: "Grants or removes Gmail sync for the account. Removing access also turns off its automatic synchronization and removes its queued schedule.",
        security: [{ sessionCookie: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { type: "object", required: ["enabled"], properties: { enabled: { type: "boolean" } } },
            },
          },
        },
        responses: {
          "200": { description: "Updated account summary.", content: { "application/json": { schema: { $ref: "#/components/schemas/AdminUserSummary" } } } },
          "400": { description: "Invalid user identifier or request body." },
          "401": { description: "Authentication required." },
          "403": { description: "Administrator access required." },
          "404": { description: "User not found." },
        },
      },
    },
    "/api/resumes/uploads": { get: { tags: ["Resumes"], summary: "List uploaded resumes", description: "Shows the signed-in user's uploaded resume files and the applications they are attached to.", security: [{ sessionCookie: [] }], responses: { "200": { description: "Uploaded resumes." } } } },
    "/api/resumes": { get: { tags: ["Resumes"], summary: "List reusable resume tags", security: [{ sessionCookie: [] }], responses: { "200": { description: "Resume tags." } } }, post: { tags: ["Resumes"], summary: "Create a reusable resume tag", security: [{ sessionCookie: [] }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["name"], properties: { name: { type: "string", maxLength: 80 }, notes: { type: "string", nullable: true, maxLength: 500, deprecated: true, description: "Legacy field retained for API compatibility; the tag interface does not use notes." } } } } } }, responses: { "201": { description: "Resume tag created." }, "409": { description: "Name already exists." } } } },
    "/api/resumes/{id}": { parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], patch: { tags: ["Resumes"], summary: "Update a reusable resume tag", security: [{ sessionCookie: [] }], responses: { "200": { description: "Resume tag updated." } } }, delete: { tags: ["Resumes"], summary: "Delete an unused resume tag", security: [{ sessionCookie: [] }], responses: { "204": { description: "Resume tag deleted." }, "409": { description: "Tag is still assigned to applications." } } } },
    "/api/reminders": { get: { tags: ["Reminders"], summary: "List open reminders", description: "Returns follow-up reminders so the frontend can show upcoming and overdue actions.", security: [{ sessionCookie: [] }], responses: { "200": { description: "Reminders." } } } },
    "/api/reminders/suggestions": { get: { tags: ["Reminders"], summary: "List suggested follow-ups", description: "Finds eligible applications that may need a follow-up reminder.", security: [{ sessionCookie: [] }], responses: { "200": { description: "Follow-up suggestions." } } } },
    "/api/reminders/suggestions/{id}": { post: { tags: ["Reminders"], summary: "Create a suggested follow-up", security: [{ sessionCookie: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "201": { description: "Suggested reminder created." } } } },
    "/api/reminders/{id}": { parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], patch: { tags: ["Reminders"], summary: "Complete or reopen a reminder", security: [{ sessionCookie: [] }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["completed"], properties: { completed: { type: "boolean" } } } } } }, responses: { "200": { description: "Reminder updated." } } }, delete: { tags: ["Reminders"], summary: "Delete a reminder", security: [{ sessionCookie: [] }], responses: { "204": { description: "Reminder deleted." } } } },
    "/api/gmail/status": { get: { tags: ["Gmail"], summary: "Get Gmail connection status", description: "Indicates whether Gmail is connected, its automatic schedule and retry state, and when synchronization last completed.", security: [{ sessionCookie: [] }], responses: { "200": { description: "Gmail status.", content: { "application/json": { schema: { $ref: "#/components/schemas/GmailStatus" } } } } } } },
    "/api/gmail/connect": { get: { tags: ["Gmail"], summary: "Start Gmail authorization", description: "Returns or redirects to the Google OAuth consent flow for the current user.", security: [{ sessionCookie: [] }], responses: { "200": { description: "Authorization information." }, "302": { description: "Redirects to Google consent, or back to Email sync with error=access when Gmail sync is not enabled for the account." }, "503": { description: "Gmail is not configured." } } } },
    "/api/gmail/callback": { get: { tags: ["Gmail"], summary: "Complete Gmail authorization", description: "Validates OAuth state, stores encrypted credentials, and redirects to the frontend.", parameters: [{ name: "code", in: "query", schema: { type: "string" } }, { name: "error", in: "query", schema: { type: "string" } }, { name: "state", in: "query", required: true, schema: { type: "string" } }], responses: { "302": { description: "Redirect to Gmail settings page." } } } },
    "/api/gmail/sync": { post: { tags: ["Gmail"], summary: "Queue a Gmail synchronization", description: "Validates the signed-in user's Gmail connection, queues incremental synchronization for the background worker, and returns without waiting for Gmail or optional model-provider calls.", security: [{ sessionCookie: [] }], responses: { "202": { description: "Synchronization queued or already running.", content: { "application/json": { schema: { $ref: "#/components/schemas/GmailSyncStart" } } } }, "403": { description: "Gmail sync is not enabled for this account." }, "409": { description: "Gmail is not connected." }, "503": { description: "Gmail synchronization queue is temporarily unavailable." } } } },
    "/api/gmail/sync/{id}": { get: { tags: ["Gmail"], summary: "Get Gmail synchronization progress", description: "Returns the current state of a manual synchronization owned by the signed-in user. Provider failures are represented by a fixed safe message.", security: [{ sessionCookie: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Current synchronization status.", content: { "application/json": { schema: { $ref: "#/components/schemas/GmailSyncJobStatus" } } } }, "404": { description: "Synchronization was not found for this user." }, "503": { description: "Gmail synchronization queue is temporarily unavailable." } } } },
    "/api/gmail/schedule": { patch: { tags: ["Gmail"], summary: "Configure automatic Gmail synchronization", description: "Enables, changes, or disables a user-scoped BullMQ schedule. Jobs retry temporary failures with exponential backoff.", security: [{ sessionCookie: [] }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["enabled", "intervalMinutes"], properties: { enabled: { type: "boolean" }, intervalMinutes: { type: "integer", enum: [15, 30, 60, 180, 360, 720, 1440] } } } } } }, responses: { "200": { description: "Updated Gmail status and schedule.", content: { "application/json": { schema: { $ref: "#/components/schemas/GmailStatus" } } } }, "400": { description: "Unsupported schedule." }, "403": { description: "Gmail sync is not enabled for this account." }, "409": { description: "Gmail is not connected." }, "503": { description: "Redis queue is temporarily unavailable." } } } },
    "/api/gmail/reviews": { get: { tags: ["Gmail"], summary: "List pending Gmail update reviews", security: [{ sessionCookie: [] }], responses: { "200": { description: "Pending reviews." } } } },
    "/api/gmail/reviews/{id}": { patch: { tags: ["Gmail"], summary: "Resolve a Gmail update review", description: "Confirms a status update, creates an application with an optional owned resume tag and private resume attachment, or ignores the suggestion. Creation accepts JSON with a prepared resumeUploadKey or multipart form data with a resume file.", security: [{ sessionCookie: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Resolved review." }, "400": { description: "Invalid decision, resume, or upload." }, "404": { description: "Review, application, or resume tag not found." }, "409": { description: "Review already resolved." } } } },
    "/api/gmail/connection": { delete: { tags: ["Gmail"], summary: "Disconnect Gmail", description: "Deletes stored Gmail authorization and synchronized references without changing applications.", security: [{ sessionCookie: [] }], responses: { "204": { description: "Gmail disconnected." } } } },
    "/api/browser-extension/tokens": {
      get: { tags: ["Browser Extension"], summary: "List active browser-extension tokens", description: "Lists token names, prefixes, use timestamps, and expiry without exposing secret values.", security: [{ sessionCookie: [] }], responses: { "200": { description: "Active tokens." } } },
      post: { tags: ["Browser Extension"], summary: "Create browser-extension access", description: "Creates a 90-day capture-only bearer token. The complete secret is returned once and only its SHA-256 hash is stored.", security: [{ sessionCookie: [] }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["name"], properties: { name: { type: "string", maxLength: 80 } } } } } }, responses: { "201": { description: "Token created and shown once." }, "400": { description: "Invalid token name." } } },
    },
    "/api/browser-extension/tokens/{id}": { delete: { tags: ["Browser Extension"], summary: "Revoke browser-extension access", security: [{ sessionCookie: [] }], parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "204": { description: "Token revoked." }, "404": { description: "Owned active token not found." } } } },
    "/api/browser-extension/captures": { post: { tags: ["Browser Extension"], summary: "Save a reviewed job posting", description: "Creates a SAVED application and preserves reviewed posting details, including skills, experience, salary, location, work mode, description, source URL, and capture time.", security: [{ extensionToken: [] }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["company", "jobTitle", "jobUrl", "jobDescription"], properties: { company: { type: "string", maxLength: 200 }, jobTitle: { type: "string", maxLength: 200 }, location: { type: "string", nullable: true, maxLength: 200 }, jobUrl: { type: "string", format: "uri", pattern: "^https?://", description: "Absolute HTTP or HTTPS job URL." }, jobDescription: { type: "string", maxLength: 50000 }, skills: { type: "array", maxItems: 50, items: { type: "string", maxLength: 100 } }, experienceRequirements: { type: "string", nullable: true, maxLength: 5000 }, salaryMin: { type: "number", minimum: 0, nullable: true }, salaryMax: { type: "number", minimum: 0, nullable: true }, salaryCurrency: { type: "string", pattern: "^[A-Z]{3}$", nullable: true }, salaryPeriod: { type: "string", enum: ["HOUR", "DAY", "WEEK", "MONTH", "YEAR"], nullable: true }, workMode: { type: "string", enum: ["REMOTE", "HYBRID", "ONSITE"], nullable: true } } } } } }, responses: { "201": { description: "Captured application with structured posting fields." }, "400": { description: "Invalid reviewed posting or salary range." }, "401": { description: "Token invalid, expired, or revoked." } } } },
    "/api/notifications/settings": {
      get: { tags: ["Notifications"], summary: "Get reminder notification settings", description: "Returns the signed-in user's enabled channels and server delivery capabilities.", security: [{ sessionCookie: [] }], responses: { "200": { description: "Notification settings.", content: { "application/json": { schema: { $ref: "#/components/schemas/NotificationSettings" } } } } } },
      patch: { tags: ["Notifications"], summary: "Choose reminder notification channels", security: [{ sessionCookie: [] }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["emailEnabled", "browserPushEnabled"], properties: { emailEnabled: { type: "boolean" }, browserPushEnabled: { type: "boolean" } } } } } }, responses: { "200": { description: "Updated settings." }, "400": { description: "Invalid preferences." } } },
    },
    "/api/notifications/subscriptions": {
      post: { tags: ["Notifications"], summary: "Register this browser for Web Push", security: [{ sessionCookie: [] }], responses: { "204": { description: "Subscription registered." }, "400": { description: "Invalid subscription." } } },
      delete: { tags: ["Notifications"], summary: "Remove this browser's Web Push subscription", security: [{ sessionCookie: [] }], responses: { "204": { description: "Subscription removed." } } },
    },
  },
};

// Route-level JSDoc is merged into the central document so descriptions stay close
// to the handlers while shared schemas and security definitions remain centralized.
export const generatedOpenApiDocument = swaggerJSDoc({
  definition: openApiDocument,
  apis: ["**/src/routes/*.ts", "**/dist/routes/*.js"],
}) as OpenAPIV3.Document;

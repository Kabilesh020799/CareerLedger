import { beforeAll, describe, expect, it, vi } from "vitest";
import request from "supertest";

vi.hoisted(() => {
  process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/test";
  process.env.NODE_ENV = "test";
  process.env.ENABLE_PASSWORD_LOGIN = "true";
  delete process.env.GOOGLE_CLIENT_ID;
  delete process.env.GOOGLE_CLIENT_SECRET;
});

const prismaMock = vi.hoisted(() => ({
    user: { create: vi.fn(), findUnique: vi.fn() },
    session: {
      findUnique: vi.fn().mockResolvedValue(null),
      deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
      upsert: vi.fn().mockResolvedValue({}),
      updateMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
}));

vi.mock("./config/prisma", () => ({ prisma: prismaMock }));

vi.mock("./services/login-abuse-protection.service", () => ({
  loginAbuseProtectionService: {
    begin: vi.fn().mockResolvedValue({
      allowed: true,
      delayMs: 0,
      attempt: {
        accountKey: "account-key",
        accountReference: "account-reference",
        ipReference: "ip-reference",
      },
    }),
    recordFailure: vi.fn().mockResolvedValue(undefined),
    recordSuccess: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock("./services/signup-abuse-protection.service", () => ({
  signupAbuseProtectionService: {
    begin: vi.fn().mockResolvedValue({
      allowed: true,
      delayMs: 0,
      attempt: {
        accountKey: "signup-account-key",
        accountReference: "signup-account-reference",
        ipReference: "signup-ip-reference",
      },
    }),
    recordFailure: vi.fn().mockResolvedValue(undefined),
    recordSuccess: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock("./services/auth-recovery-abuse-protection.service", () => ({
  authRecoveryAbuseProtectionService: {
    begin: vi.fn().mockResolvedValue({
      allowed: true,
      delayMs: 0,
      attempt: {
        accountKey: "recovery-account-key",
        ipKey: "recovery-ip-key",
        accountReference: "recovery-account-reference",
        ipReference: "recovery-ip-reference",
      },
    }),
    recordFailure: vi.fn().mockResolvedValue(undefined),
    recordSuccess: vi.fn().mockResolvedValue(undefined),
  },
}));

import { createApp } from "./app";
import { credentialAuthService } from "./services/credential-auth.service";
import { authRecoveryAbuseProtectionService } from "./services/auth-recovery-abuse-protection.service";
import { loginAbuseProtectionService } from "./services/login-abuse-protection.service";
import { signupAbuseProtectionService } from "./services/signup-abuse-protection.service";

describe("authentication API boundary", () => {
  const app = createApp();

  beforeAll(() => vi.spyOn(console, "error").mockImplementation(() => undefined));

  it("keeps the health endpoint public", async () => {
    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
    expect(response.headers["server-timing"]).toMatch(/^total;dur=\d+\.\d$/);
    expect(response.headers["x-response-time-ms"]).toMatch(/^\d+\.\d$/);
  });

  it("allows browser-extension origins without exposing application sessions", async () => {
    const response = await request(app)
      .get("/api/health")
      .set("origin", "chrome-extension://extension-id");
    expect(response.status).toBe(200);
    expect(response.headers["access-control-allow-origin"]).toBe("chrome-extension://extension-id");
  });

  it("reports an anonymous session without exposing protected data", async () => {
    const response = await request(app).get("/api/auth/session");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ user: null });
  });

  it("returns 401 before an unauthenticated request reaches application routes", async () => {
    const response = await request(app).get("/api/applications");
    const resume = await request(app).get(
      "/api/applications/application-1/resume",
    );

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Authentication required" });
    expect(resume.status).toBe(401);
  });

  it("protects dashboard analytics from unauthenticated requests", async () => {
    const response = await request(app).get("/api/dashboard/summary");

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Authentication required" });
  });

  it("protects account administration from unauthenticated requests", async () => {
    const response = await request(app).get("/api/admin/users");
    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Authentication required" });
  });

  it("protects reminders from unauthenticated requests", async () => {
    const response = await request(app).get("/api/reminders");

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Authentication required" });
  });

  it("protects resume versions from unauthenticated requests", async () => {
    const response = await request(app).get("/api/resumes");
    expect(response.status).toBe(401);
  });

  it("protects Gmail synchronization from unauthenticated requests", async () => {
    const synchronization = await request(app).post("/api/gmail/sync");
    const schedule = await request(app).patch("/api/gmail/schedule");
    const reviews = await request(app).get("/api/gmail/reviews");
    expect(synchronization.status).toBe(401);
    expect(schedule.status).toBe(401);
    expect(reviews.status).toBe(401);
  });

  it("fails closed when Google credentials are missing", async () => {
    const response = await request(app).get("/api/auth/google");

    expect(response.status).toBe(503);
    expect(response.body).toEqual({ error: "Google authentication is not configured" });
  });

  it("rejects invalid password credentials without identifying the incorrect field", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({ username: "demo", password: "incorrect" });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Invalid username or password" });
  });

  it("creates an account and starts an authenticated session", async () => {
    prismaMock.user.create.mockResolvedValueOnce({
      id: "user-1",
      username: "new_user",
      email: "person@example.com",
      name: "New User",
      avatarUrl: null,
    });

    const response = await request(app).post("/api/auth/signup").send({
      name: "New User",
      username: "New_User",
      email: "person@example.com",
      password: "SecurePassword1",
    });

    expect(response.status).toBe(201);
    expect(response.body.user).toMatchObject({ username: "new_user", email: "person@example.com" });
    expect(response.headers["set-cookie"]?.[0]).toContain("job-tracker-session");
  });

  describe("remember me sign-in", () => {
    const authenticatedUser: NonNullable<Awaited<ReturnType<typeof credentialAuthService.authenticate>>> = {
      id: "user-1",
      username: "demo",
      email: "demo@example.com",
      name: "Demo User",
      avatarUrl: null,
      emailVerifiedAt: null,
      gmailSyncEnabled: false,
    };

    function sessionCookie(setCookie: string[] | string | undefined) {
      const cookies = Array.isArray(setCookie) ? setCookie : [setCookie ?? ""];
      return cookies.find((cookie) => cookie.startsWith("job-tracker-session=")) ?? "";
    }

    it("keeps the session cookie across browser restarts when remember me is selected", async () => {
      vi.spyOn(credentialAuthService, "authenticate").mockResolvedValueOnce(authenticatedUser);

      const response = await request(app)
        .post("/api/auth/login")
        .send({ username: "demo", password: "ValidTestPassword1", rememberMe: true });

      expect(response.status).toBe(200);
      const cookie = sessionCookie(response.headers["set-cookie"]);
      const expires = /Expires=([^;]+)/.exec(cookie)?.[1];
      expect(expires).toBeDefined();
      const daysUntilExpiry = (new Date(expires!).getTime() - Date.now()) / (24 * 60 * 60 * 1000);
      expect(daysUntilExpiry).toBeGreaterThan(29);
      expect(daysUntilExpiry).toBeLessThanOrEqual(30);
    });

    it.each([
      ["unchecked", { rememberMe: false }],
      ["omitted", {}],
    ])("ends the session cookie with the browser session when remember me is %s", async (_label, options) => {
      vi.spyOn(credentialAuthService, "authenticate").mockResolvedValueOnce(authenticatedUser);

      const response = await request(app)
        .post("/api/auth/login")
        .send({ username: "demo", password: "ValidTestPassword1", ...options });

      expect(response.status).toBe(200);
      const cookie = sessionCookie(response.headers["set-cookie"]);
      expect(cookie).toContain("job-tracker-session=");
      expect(cookie).not.toContain("Max-Age=");
      expect(cookie).not.toContain("Expires=");
    });

    it("rejects a non-boolean remember me value as invalid credentials input", async () => {
      const response = await request(app)
        .post("/api/auth/login")
        .send({ username: "demo", password: "ValidTestPassword1", rememberMe: "yes" });

      expect(response.status).toBe(401);
      expect(response.body).toEqual({ error: "Invalid username or password" });
    });
  });

  it("rejects invalid signup details before creating an account", async () => {
    const response = await request(app).post("/api/auth/signup").send({
      name: "N",
      username: "bad username",
      email: "invalid",
      password: "short",
    });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe("Invalid account details");
  });

  it("returns a controlled conflict for duplicate signup details", async () => {
    prismaMock.user.create.mockRejectedValueOnce({ code: "P2002" });

    const response = await request(app).post("/api/auth/signup").send({
      name: "Existing User",
      username: "existing_user",
      email: "existing@example.com",
      password: "SecurePassword1",
    });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: "An account already exists with that username or email",
    });
  });

  it("returns the same failure for malformed password credentials", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({ username: "demo" });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Invalid username or password" });
  });

  it("returns a retry interval when login protection blocks an attempt", async () => {
    vi.mocked(loginAbuseProtectionService.begin).mockResolvedValueOnce({
      allowed: false,
      delayMs: 0,
      retryAfterSeconds: 600,
      attempt: {
        accountKey: "account-key",
        accountReference: "account-reference",
        ipReference: "ip-reference",
      },
    });

    const response = await request(app)
      .post("/api/auth/login")
      .send({ username: "demo", password: "incorrect" });

    expect(response.status).toBe(429);
    expect(response.headers["retry-after"]).toBe("600");
    expect(response.body).toEqual({
      error: "Too many login attempts. Try again later.",
    });
  });

  it("fails closed before credential work when login protection is unavailable", async () => {
    vi.mocked(loginAbuseProtectionService.begin).mockResolvedValueOnce({
      allowed: false,
      delayMs: 0,
      retryAfterSeconds: 30,
      protectionUnavailable: true,
      attempt: {
        accountKey: "account-key",
        ipKey: "ip-key",
        accountReference: "account-reference",
        ipReference: "ip-reference",
      },
    });
    prismaMock.user.findUnique.mockClear();

    const response = await request(app)
      .post("/api/auth/login")
      .send({ username: "demo", password: "correct" });

    expect(response.status).toBe(503);
    expect(response.headers["retry-after"]).toBe("30");
    expect(response.body).toEqual({
      error: "Authentication is temporarily unavailable. Try again later.",
    });
    expect(prismaMock.user.findUnique).not.toHaveBeenCalled();
  });

  it("fails closed before account creation when signup protection is unavailable", async () => {
    vi.mocked(signupAbuseProtectionService.begin).mockResolvedValueOnce({
      allowed: false,
      delayMs: 0,
      retryAfterSeconds: 30,
      protectionUnavailable: true,
      attempt: {
        accountKey: "signup-account-key",
        ipKey: "signup-ip-key",
        accountReference: "signup-account-reference",
        ipReference: "signup-ip-reference",
      },
    });
    prismaMock.user.create.mockClear();

    const response = await request(app).post("/api/auth/signup").send({
      name: "New User",
      username: "new_user_2",
      email: "person2@example.com",
      password: "SecurePassword1",
    });

    expect(response.status).toBe(503);
    expect(response.headers["retry-after"]).toBe("30");
    expect(response.body).toEqual({
      error: "Authentication is temporarily unavailable. Try again later.",
    });
    expect(prismaMock.user.create).not.toHaveBeenCalled();
  });

  it.each([
    ["/api/auth/forgot-password", { error: "Too many recovery requests. Try again later." }],
    ["/api/auth/resend-verification", { error: "Too many recovery requests. Try again later." }],
  ])("limits repeated recovery requests at %s", async (path, body) => {
    vi.mocked(authRecoveryAbuseProtectionService.begin).mockResolvedValueOnce({
      allowed: false,
      delayMs: 0,
      retryAfterSeconds: 600,
      attempt: {
        accountKey: "recovery-account-key",
        ipKey: "recovery-ip-key",
        accountReference: "recovery-account-reference",
        ipReference: "recovery-ip-reference",
      },
    });
    prismaMock.user.findUnique.mockClear();

    const response = await request(app).post(path).send({ email: "person@example.com" });

    expect(response.status).toBe(429);
    expect(response.headers["retry-after"]).toBe("600");
    expect(response.body).toEqual(body);
    expect(prismaMock.user.findUnique).not.toHaveBeenCalled();
  });

  it("fails closed before sending recovery mail when protection is unavailable", async () => {
    vi.mocked(authRecoveryAbuseProtectionService.begin).mockResolvedValueOnce({
      allowed: false,
      delayMs: 0,
      retryAfterSeconds: 30,
      protectionUnavailable: true,
      attempt: {
        accountKey: "recovery-account-key",
        ipKey: "recovery-ip-key",
        accountReference: "recovery-account-reference",
        ipReference: "recovery-ip-reference",
      },
    });

    const response = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email: "person@example.com" });

    expect(response.status).toBe(503);
    expect(response.headers["retry-after"]).toBe("30");
    expect(response.body).toEqual({
      error: "Authentication is temporarily unavailable. Try again later.",
    });
  });

  it("keeps allowed recovery responses non-disclosing", async () => {
    const resetResponse = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email: "unknown@example.com" });
    const verificationResponse = await request(app)
      .post("/api/auth/resend-verification")
      .send({ email: "unknown@example.com" });

    expect(resetResponse.status).toBe(202);
    expect(resetResponse.body).toEqual({
      message: "If that account can be recovered, a reset link will be sent.",
    });
    expect(verificationResponse.status).toBe(202);
    expect(verificationResponse.body).toEqual({
      message: "If verification is available, an email will be sent.",
    });
  });
});

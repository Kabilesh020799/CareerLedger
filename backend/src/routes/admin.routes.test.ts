import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const adminServiceMock = vi.hoisted(() => ({
  listUsers: vi.fn(),
  updateUser: vi.fn(),
  setPassword: vi.fn(),
  setGmailSyncAccess: vi.fn(),
}));
vi.mock("../services/admin.service", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../services/admin.service")>();
  return { ...actual, adminService: adminServiceMock };
});

import { AdminUserConflictError, AdminUserNotFoundError } from "../services/admin.service";
import { adminRouter } from "./admin.routes";

describe("admin API", () => {
  const app = express();
  app.use(express.json());
  app.use("/api/admin", adminRouter);

  beforeEach(() => vi.clearAllMocks());

  it("returns validated paginated user data", async () => {
    adminServiceMock.listUsers.mockResolvedValue({ users: [], summary: {}, pagination: {} });
    const response = await request(app).get("/api/admin/users?page=2&pageSize=10&search=alex");
    expect(response.status).toBe(200);
    expect(adminServiceMock.listUsers).toHaveBeenCalledWith({ page: 2, pageSize: 10, search: "alex" });
  });

  it("rejects invalid pagination", async () => {
    const response = await request(app).get("/api/admin/users?page=0");
    expect(response.status).toBe(400);
    expect(adminServiceMock.listUsers).not.toHaveBeenCalled();
  });

  it("updates a user's details through the administrator route", async () => {
    adminServiceMock.updateUser.mockResolvedValue({ id: "user-1", email: "new@example.com" });
    const response = await request(app)
      .patch("/api/admin/users/user-1")
      .send({ name: "New Name", username: "NewName", email: "New@Example.com" });

    expect(response.status).toBe(200);
    expect(adminServiceMock.updateUser).toHaveBeenCalledWith("user-1", {
      name: "New Name",
      username: "newname",
      email: "new@example.com",
    });
  });

  it("sets Gmail sync access through the administrator route", async () => {
    adminServiceMock.setGmailSyncAccess.mockResolvedValue({ id: "user-1", gmailSyncEnabled: true });
    const response = await request(app).put("/api/admin/users/user-1/gmail-sync").send({ enabled: true });

    expect(response.status).toBe(200);
    expect(adminServiceMock.setGmailSyncAccess).toHaveBeenCalledWith("user-1", true);
  });

  it("rejects a Gmail sync access change without a boolean flag", async () => {
    const response = await request(app).put("/api/admin/users/user-1/gmail-sync").send({ enabled: "yes" });

    expect(response.status).toBe(400);
    expect(adminServiceMock.setGmailSyncAccess).not.toHaveBeenCalled();
  });

  it("clears the username when an empty username is submitted", async () => {
    adminServiceMock.updateUser.mockResolvedValue({ id: "user-1" });
    await request(app)
      .patch("/api/admin/users/user-1")
      .send({ name: "New Name", username: "", email: "new@example.com" });

    expect(adminServiceMock.updateUser).toHaveBeenCalledWith("user-1", expect.objectContaining({ username: null }));
  });

  it("rejects invalid user details before calling the service", async () => {
    const response = await request(app)
      .patch("/api/admin/users/user-1")
      .send({ name: "A", username: "x", email: "not-an-email" });

    expect(response.status).toBe(400);
    expect(adminServiceMock.updateUser).not.toHaveBeenCalled();
  });

  it("returns 404 when the edited user does not exist", async () => {
    adminServiceMock.updateUser.mockRejectedValue(new AdminUserNotFoundError("User not found"));
    const response = await request(app)
      .patch("/api/admin/users/missing")
      .send({ name: "Name", username: "", email: "a@example.com" });

    expect(response.status).toBe(404);
  });

  it("returns 409 when the username or email is already used", async () => {
    adminServiceMock.updateUser.mockRejectedValue(new AdminUserConflictError("Another account already uses that username or email"));
    const response = await request(app)
      .patch("/api/admin/users/user-1")
      .send({ name: "Name", username: "taken", email: "a@example.com" });

    expect(response.status).toBe(409);
    expect(response.body.error).toContain("Another account");
  });

  it("sets a user's password through the administrator route", async () => {
    adminServiceMock.setPassword.mockResolvedValue(undefined);
    const response = await request(app)
      .put("/api/admin/users/user-1/password")
      .send({ password: "NewSecurePassword1" });

    expect(response.status).toBe(204);
    expect(adminServiceMock.setPassword).toHaveBeenCalledWith("user-1", { password: "NewSecurePassword1" });
  });

  it("rejects weak passwords before calling the service", async () => {
    const response = await request(app)
      .put("/api/admin/users/user-1/password")
      .send({ password: "short" });

    expect(response.status).toBe(400);
    expect(adminServiceMock.setPassword).not.toHaveBeenCalled();
  });

  it("returns 404 when a password is set for a missing user", async () => {
    adminServiceMock.setPassword.mockRejectedValue(new AdminUserNotFoundError("User not found"));
    const response = await request(app)
      .put("/api/admin/users/missing/password")
      .send({ password: "NewSecurePassword1" });

    expect(response.status).toBe(404);
  });
});

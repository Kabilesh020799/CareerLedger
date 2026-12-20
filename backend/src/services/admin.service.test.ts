import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  user: { count: vi.fn(), findMany: vi.fn(), update: vi.fn() },
  gmailConnection: { updateMany: vi.fn() },
  session: { deleteMany: vi.fn() },
  passwordResetToken: { deleteMany: vi.fn() },
  $transaction: vi.fn(),
}));
vi.mock("../config/prisma", () => ({ prisma: prismaMock }));
const queueMock = vi.hoisted(() => ({ unschedule: vi.fn() }));
vi.mock("./gmail-sync-queue.service", () => ({ gmailSyncQueueService: queueMock }));

import { compare } from "bcryptjs";
import { AdminUserConflictError, AdminUserNotFoundError, adminService } from "./admin.service";

describe("adminService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.$transaction.mockImplementation((operations) => Promise.all(operations));
  });

  it("returns paginated non-sensitive user summaries and totals", async () => {
    prismaMock.user.count
      .mockResolvedValueOnce(10)
      .mockResolvedValueOnce(7)
      .mockResolvedValueOnce(8)
      .mockResolvedValueOnce(3)
      .mockResolvedValueOnce(1);
    prismaMock.user.findMany.mockResolvedValue([{
      id: "user-1",
      username: "person",
      email: "person@example.com",
      name: "Person",
      emailVerifiedAt: new Date("2026-08-01T00:00:00.000Z"),
      passwordHash: "private-hash",
      googleId: null,
      createdAt: new Date("2026-07-01T00:00:00.000Z"),
      _count: { applications: 4, workspaceMemberships: 2 },
    }]);

    const result = await adminService.listUsers({ page: 2, pageSize: 25, search: "person" });

    expect(prismaMock.user.findMany).toHaveBeenCalledWith(expect.objectContaining({
      skip: 25,
      take: 25,
    }));
    expect(result.summary).toEqual({ totalUsers: 10, verifiedUsers: 7, passwordUsers: 8, googleUsers: 3 });
    expect(result.users[0]).toEqual(expect.objectContaining({
      email: "person@example.com",
      authMethods: { password: true, google: false },
      applicationCount: 4,
      workspaceCount: 2,
    }));
    expect(result.users[0]).not.toHaveProperty("passwordHash");
    expect(result.users[0]).not.toHaveProperty("googleId");
    expect(result.pagination).toEqual({ page: 2, pageSize: 25, totalItems: 1, totalPages: 1 });
  });

  it("updates identity fields and returns a summary without credentials", async () => {
    prismaMock.user.update.mockResolvedValue({
      id: "user-1",
      username: null,
      email: "new@example.com",
      name: "New Name",
      emailVerifiedAt: null,
      passwordHash: "private-hash",
      googleId: "google-1",
      createdAt: new Date("2026-07-01T00:00:00.000Z"),
      _count: { applications: 0, workspaceMemberships: 1 },
    });

    const result = await adminService.updateUser("user-1", {
      name: "New Name",
      username: null,
      email: "new@example.com",
    });

    expect(prismaMock.user.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "user-1" },
      data: { name: "New Name", username: null, email: "new@example.com" },
    }));
    expect(result).toEqual(expect.objectContaining({
      email: "new@example.com",
      username: null,
      authMethods: { password: true, google: true },
      workspaceCount: 1,
    }));
    expect(result).not.toHaveProperty("passwordHash");
    expect(result).not.toHaveProperty("googleId");
  });

  it("grants Gmail sync access without touching existing schedules", async () => {
    prismaMock.$transaction.mockImplementationOnce((callback: (tx: unknown) => unknown) => callback({
      user: { update: prismaMock.user.update },
      gmailConnection: prismaMock.gmailConnection,
    }));
    prismaMock.user.update.mockResolvedValue({
      id: "user-1",
      username: null,
      email: "user@example.com",
      name: "User",
      emailVerifiedAt: null,
      gmailSyncEnabled: true,
      passwordHash: null,
      googleId: null,
      createdAt: new Date("2026-07-01T00:00:00.000Z"),
      _count: { applications: 0, workspaceMemberships: 0 },
    });

    const result = await adminService.setGmailSyncAccess("user-1", true);

    expect(prismaMock.user.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "user-1" },
      data: { gmailSyncEnabled: true },
    }));
    expect(prismaMock.gmailConnection.updateMany).not.toHaveBeenCalled();
    expect(queueMock.unschedule).not.toHaveBeenCalled();
    expect(result).toEqual(expect.objectContaining({ gmailSyncEnabled: true }));
  });

  it("removes Gmail sync access, turns off automatic sync, and unschedules the account", async () => {
    prismaMock.$transaction.mockImplementationOnce((callback: (tx: unknown) => unknown) => callback({
      user: { update: prismaMock.user.update },
      gmailConnection: prismaMock.gmailConnection,
    }));
    prismaMock.user.update.mockResolvedValue({
      id: "user-1",
      username: null,
      email: "user@example.com",
      name: "User",
      emailVerifiedAt: null,
      gmailSyncEnabled: false,
      passwordHash: null,
      googleId: null,
      createdAt: new Date("2026-07-01T00:00:00.000Z"),
      _count: { applications: 0, workspaceMemberships: 0 },
    });
    queueMock.unschedule.mockResolvedValue(undefined);

    const result = await adminService.setGmailSyncAccess("user-1", false);

    expect(prismaMock.gmailConnection.updateMany).toHaveBeenCalledWith({
      where: { userId: "user-1" },
      data: { autoSyncEnabled: false, lastAutoSyncError: null },
    });
    expect(queueMock.unschedule).toHaveBeenCalledWith("user-1");
    expect(result).toEqual(expect.objectContaining({ gmailSyncEnabled: false }));
  });

  it("maps a missing user to a not-found error when updating", async () => {
    prismaMock.user.update.mockRejectedValue(Object.assign(new Error("missing"), { code: "P2025" }));
    await expect(adminService.updateUser("missing", { name: "Name", username: null, email: "a@example.com" }))
      .rejects.toBeInstanceOf(AdminUserNotFoundError);
  });

  it("maps duplicate usernames or emails to a conflict error", async () => {
    prismaMock.user.update.mockRejectedValue(Object.assign(new Error("duplicate"), { code: "P2002" }));
    await expect(adminService.updateUser("user-1", { name: "Name", username: "taken", email: "a@example.com" }))
      .rejects.toBeInstanceOf(AdminUserConflictError);
  });

  it("stores a hashed password, signs the user out, and voids pending reset links", async () => {
    prismaMock.$transaction.mockResolvedValue([]);
    prismaMock.user.update.mockReturnValue("update-operation");
    prismaMock.session.deleteMany.mockReturnValue("session-operation");
    prismaMock.passwordResetToken.deleteMany.mockReturnValue("reset-operation");

    await adminService.setPassword("user-1", { password: "NewSecurePassword1" });

    const updateArguments = prismaMock.user.update.mock.calls[0][0];
    expect(updateArguments.where).toEqual({ id: "user-1" });
    expect(updateArguments.data.passwordHash).not.toBe("NewSecurePassword1");
    await expect(compare("NewSecurePassword1", updateArguments.data.passwordHash)).resolves.toBe(true);
    expect(prismaMock.session.deleteMany).toHaveBeenCalledWith({ where: { userId: "user-1" } });
    expect(prismaMock.passwordResetToken.deleteMany).toHaveBeenCalledWith({
      where: { userId: "user-1", consumedAt: null },
    });
    expect(prismaMock.$transaction).toHaveBeenCalledWith([
      "update-operation",
      "session-operation",
      "reset-operation",
    ]);
  });

  it("maps a missing user to a not-found error when setting a password", async () => {
    prismaMock.$transaction.mockRejectedValue(Object.assign(new Error("missing"), { code: "P2025" }));
    await expect(adminService.setPassword("missing", { password: "NewSecurePassword1" }))
      .rejects.toBeInstanceOf(AdminUserNotFoundError);
  });
});

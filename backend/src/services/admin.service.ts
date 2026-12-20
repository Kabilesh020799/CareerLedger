import { hash } from "bcryptjs";
import type { Prisma } from "../generated/prisma/client";
import { prisma } from "../config/prisma";
import { gmailSyncQueueService } from "./gmail-sync-queue.service";
import type {
  AdminSetPasswordInput,
  AdminUpdateUserInput,
  AdminUserListQuery,
} from "../validators/admin.validator";

/** Raised when an administrator targets an account that does not exist. */
export class AdminUserNotFoundError extends Error {}

/** Raised when an edited username or email is already used by another account. */
export class AdminUserConflictError extends Error {}

const userSummarySelect = {
  id: true,
  username: true,
  email: true,
  name: true,
  emailVerifiedAt: true,
  gmailSyncEnabled: true,
  passwordHash: true,
  googleId: true,
  createdAt: true,
  _count: {
    select: { applications: true, workspaceMemberships: true },
  },
} as const;

type UserSummaryRecord = Prisma.UserGetPayload<{ select: typeof userSummarySelect }>;

function isPrismaError(error: unknown, code: string) {
  return typeof error === "object" && error !== null && "code" in error && error.code === code;
}

function toUserSummary(user: UserSummaryRecord) {
  const { passwordHash, googleId, _count, ...summary } = user;
  return {
    ...summary,
    emailVerifiedAt: summary.emailVerifiedAt?.toISOString() ?? null,
    createdAt: summary.createdAt.toISOString(),
    authMethods: { password: Boolean(passwordHash), google: Boolean(googleId) },
    applicationCount: _count.applications,
    workspaceCount: _count.workspaceMemberships,
  };
}

function userFilter(search: string | undefined): Prisma.UserWhereInput {
  if (!search) return {};
  return {
    OR: ["email", "username", "name"].map((field) => ({
      [field]: { contains: search, mode: "insensitive" },
    })),
  };
}

export const adminService = {
  async listUsers(query: AdminUserListQuery) {
    const where = userFilter(query.search);
    const [totalUsers, verifiedUsers, passwordUsers, googleUsers, filteredUsers, users] =
      await prisma.$transaction([
        prisma.user.count(),
        prisma.user.count({ where: { emailVerifiedAt: { not: null } } }),
        prisma.user.count({ where: { passwordHash: { not: null } } }),
        prisma.user.count({ where: { googleId: { not: null } } }),
        prisma.user.count({ where }),
        prisma.user.findMany({
          where,
          select: userSummarySelect,
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          skip: (query.page - 1) * query.pageSize,
          take: query.pageSize,
        }),
      ]);

    return {
      summary: { totalUsers, verifiedUsers, passwordUsers, googleUsers },
      users: users.map(toUserSummary),
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        totalItems: filteredUsers,
        totalPages: Math.ceil(filteredUsers / query.pageSize),
      },
    };
  },

  /** Updates identity fields. Username and email uniqueness is enforced by the database. */
  async updateUser(userId: string, input: AdminUpdateUserInput) {
    try {
      const user = await prisma.user.update({
        where: { id: userId },
        data: {
          name: input.name,
          username: input.username,
          email: input.email,
        },
        select: userSummarySelect,
      });
      return toUserSummary(user);
    } catch (error) {
      if (isPrismaError(error, "P2025")) throw new AdminUserNotFoundError("User not found");
      if (isPrismaError(error, "P2002")) {
        throw new AdminUserConflictError("Another account already uses that username or email");
      }
      throw error;
    }
  },

  /**
   * Grants or removes Gmail sync for an account. Removing access also turns off the
   * account's automatic synchronization and removes its queued schedule.
   */
  async setGmailSyncAccess(userId: string, enabled: boolean) {
    try {
      const user = await prisma.$transaction(async (transaction) => {
        const updated = await transaction.user.update({
          where: { id: userId },
          data: { gmailSyncEnabled: enabled },
          select: userSummarySelect,
        });
        if (!enabled) {
          await transaction.gmailConnection.updateMany({
            where: { userId },
            data: { autoSyncEnabled: false, lastAutoSyncError: null },
          });
        }
        return updated;
      });
      if (!enabled) {
        // Best-effort: the worker also skips accounts without access if removal fails.
        await gmailSyncQueueService.unschedule(userId).catch(() => undefined);
      }
      return toUserSummary(user);
    } catch (error) {
      if (isPrismaError(error, "P2025")) throw new AdminUserNotFoundError("User not found");
      throw error;
    }
  },

  /**
   * Replaces the user's password, signs them out of every session, and voids
   * outstanding password reset links so the previous credentials cannot be reused.
   */
  async setPassword(userId: string, input: AdminSetPasswordInput) {
    const passwordHash = await hash(input.password, 12);
    try {
      await prisma.$transaction([
        prisma.user.update({
          where: { id: userId },
          data: { passwordHash },
          select: { id: true },
        }),
        prisma.session.deleteMany({ where: { userId } }),
        prisma.passwordResetToken.deleteMany({ where: { userId, consumedAt: null } }),
      ]);
    } catch (error) {
      if (isPrismaError(error, "P2025")) throw new AdminUserNotFoundError("User not found");
      throw error;
    }
  },
};

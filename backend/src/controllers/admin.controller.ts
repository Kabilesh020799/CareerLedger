import type { NextFunction, Request, Response } from "express";
import {
  AdminUserConflictError,
  AdminUserNotFoundError,
  adminService,
} from "../services/admin.service";
import {
  adminGmailSyncAccessSchema,
  adminSetPasswordSchema,
  adminUpdateUserSchema,
  adminUserIdSchema,
  adminUserListQuerySchema,
} from "../validators/admin.validator";

export const adminController = {
  async listUsers(req: Request, res: Response, next: NextFunction) {
    const parsed = adminUserListQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid user list query", issues: parsed.error.issues });
      return;
    }
    try {
      res.json(await adminService.listUsers(parsed.data));
    } catch (error) {
      next(error);
    }
  },

  async updateUser(req: Request, res: Response, next: NextFunction) {
    const userId = adminUserIdSchema.safeParse(req.params.userId);
    if (!userId.success) {
      res.status(400).json({ error: "Invalid user identifier" });
      return;
    }
    const parsed = adminUpdateUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid user details", issues: parsed.error.issues });
      return;
    }
    try {
      res.json(await adminService.updateUser(userId.data, parsed.data));
    } catch (error) {
      if (error instanceof AdminUserNotFoundError) {
        res.status(404).json({ error: "User not found" });
        return;
      }
      if (error instanceof AdminUserConflictError) {
        res.status(409).json({ error: error.message });
        return;
      }
      next(error);
    }
  },

  async setGmailSyncAccess(req: Request, res: Response, next: NextFunction) {
    const userId = adminUserIdSchema.safeParse(req.params.userId);
    if (!userId.success) {
      res.status(400).json({ error: "Invalid user identifier" });
      return;
    }
    const parsed = adminGmailSyncAccessSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid Gmail sync access", issues: parsed.error.issues });
      return;
    }
    try {
      res.json(await adminService.setGmailSyncAccess(userId.data, parsed.data.enabled));
    } catch (error) {
      if (error instanceof AdminUserNotFoundError) {
        res.status(404).json({ error: "User not found" });
        return;
      }
      next(error);
    }
  },

  async setPassword(req: Request, res: Response, next: NextFunction) {
    const userId = adminUserIdSchema.safeParse(req.params.userId);
    if (!userId.success) {
      res.status(400).json({ error: "Invalid user identifier" });
      return;
    }
    const parsed = adminSetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid password", issues: parsed.error.issues });
      return;
    }
    try {
      await adminService.setPassword(userId.data, parsed.data);
      res.status(204).send();
    } catch (error) {
      if (error instanceof AdminUserNotFoundError) {
        res.status(404).json({ error: "User not found" });
        return;
      }
      next(error);
    }
  },
};

import { Router } from "express";
import { adminController } from "../controllers/admin.controller";

export const adminRouter = Router();

/** Lists paginated account metadata for a server-authorized administrator. */
adminRouter.get("/users", adminController.listUsers);
/** Updates a user's name, username, and email. */
adminRouter.patch("/users/:userId", adminController.updateUser);
/** Replaces a user's password and signs them out of existing sessions. */
adminRouter.put("/users/:userId/password", adminController.setPassword);
/** Enables or disables Gmail sync for a user's account. */
adminRouter.put("/users/:userId/gmail-sync", adminController.setGmailSyncAccess);

-- Gmail sync is off for every account until an administrator enables it.
ALTER TABLE "User" ADD COLUMN "gmailSyncEnabled" BOOLEAN NOT NULL DEFAULT false;

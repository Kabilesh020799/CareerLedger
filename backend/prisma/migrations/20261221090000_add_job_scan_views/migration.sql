-- Job Scan postings each user has opened, keyed by a hash of the posting URL.
CREATE TABLE "JobScanView" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "urlHash" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "viewedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JobScanView_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "JobScanView_userId_urlHash_key" ON "JobScanView"("userId", "urlHash");

-- CreateIndex
CREATE INDEX "JobScanView_userId_viewedAt_idx" ON "JobScanView"("userId", "viewedAt");

-- AddForeignKey
ALTER TABLE "JobScanView" ADD CONSTRAINT "JobScanView_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

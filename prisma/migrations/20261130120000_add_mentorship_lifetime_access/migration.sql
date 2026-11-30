-- CreateTable
CREATE TABLE "MentorshipLifetimeAccess" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "paidMonths" INTEGER NOT NULL DEFAULT 0,
    "firstPaidAt" TIMESTAMP(3),
    "contentCutoff" TIMESTAMP(3),
    "cohort" TEXT,
    "grantedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "note" TEXT,
    "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MentorshipLifetimeAccess_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MentorshipLifetimeAccess_userId_key" ON "MentorshipLifetimeAccess"("userId");

-- CreateIndex
CREATE INDEX "MentorshipLifetimeAccess_grantedAt_idx" ON "MentorshipLifetimeAccess"("grantedAt");

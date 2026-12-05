-- CreateTable
CREATE TABLE "EventTicket" (
    "id" TEXT NOT NULL,
    "eventSlug" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "stripeSessionId" TEXT,
    "checkoutUrl" TEXT,
    "stripePaymentIntentId" TEXT,
    "amountTotal" INTEGER,
    "currency" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EventTicket_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EventTicket_stripeSessionId_key" ON "EventTicket"("stripeSessionId");

-- CreateIndex
CREATE UNIQUE INDEX "EventTicket_stripePaymentIntentId_key" ON "EventTicket"("stripePaymentIntentId");

-- CreateIndex
CREATE INDEX "EventTicket_eventSlug_status_idx" ON "EventTicket"("eventSlug", "status");

-- CreateIndex
CREATE INDEX "EventTicket_eventSlug_userId_idx" ON "EventTicket"("eventSlug", "userId");

-- One paid ticket per member and event.
CREATE UNIQUE INDEX "EventTicket_one_paid_per_user" ON "EventTicket"("eventSlug", "userId") WHERE "status" = 'paid';

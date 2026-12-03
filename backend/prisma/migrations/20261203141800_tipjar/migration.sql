-- CreateEnum
CREATE TYPE "EventSource" AS ENUM ('WEBHOOK', 'RECONCILER');

-- CreateTable
CREATE TABLE "ChainEvent" (
    "id" TEXT NOT NULL,
    "eventName" TEXT NOT NULL,
    "blockNumber" INTEGER NOT NULL,
    "blockHash" TEXT NOT NULL,
    "blockTimestamp" TIMESTAMP(3) NOT NULL,
    "txHash" TEXT NOT NULL,
    "logIndex" INTEGER NOT NULL,
    "args" JSONB NOT NULL,
    "source" "EventSource" NOT NULL,
    "confirmed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChainEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Creator" (
    "address" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "registeredAt" TIMESTAMP(3) NOT NULL,
    "eventId" TEXT NOT NULL,

    CONSTRAINT "Creator_pkey" PRIMARY KEY ("address")
);

-- CreateTable
CREATE TABLE "CreatorRename" (
    "id" TEXT NOT NULL,
    "creator" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "renamedAt" TIMESTAMP(3) NOT NULL,
    "blockNumber" INTEGER NOT NULL,
    "logIndex" INTEGER NOT NULL,

    CONSTRAINT "CreatorRename_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Tip" (
    "id" TEXT NOT NULL,
    "creator" TEXT NOT NULL,
    "fan" TEXT NOT NULL,
    "amountWei" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "txHash" TEXT NOT NULL,
    "tippedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Tip_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Withdrawal" (
    "id" TEXT NOT NULL,
    "creator" TEXT NOT NULL,
    "amountWei" TEXT NOT NULL,
    "txHash" TEXT NOT NULL,
    "withdrawnAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Withdrawal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WebhookDelivery" (
    "id" TEXT NOT NULL,
    "webhookId" TEXT NOT NULL,
    "logCount" INTEGER NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WebhookDelivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SyncState" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "lastConfirmedBlock" INTEGER NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SyncState_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ChainEvent_blockNumber_idx" ON "ChainEvent"("blockNumber");

-- CreateIndex
CREATE INDEX "ChainEvent_confirmed_blockNumber_idx" ON "ChainEvent"("confirmed", "blockNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Creator_eventId_key" ON "Creator"("eventId");

-- CreateIndex
CREATE INDEX "CreatorRename_creator_idx" ON "CreatorRename"("creator");

-- CreateIndex
CREATE INDEX "Tip_creator_idx" ON "Tip"("creator");

-- CreateIndex
CREATE INDEX "Tip_fan_idx" ON "Tip"("fan");

-- CreateIndex
CREATE INDEX "Withdrawal_creator_idx" ON "Withdrawal"("creator");

-- AddForeignKey
ALTER TABLE "Creator" ADD CONSTRAINT "Creator_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "ChainEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CreatorRename" ADD CONSTRAINT "CreatorRename_id_fkey" FOREIGN KEY ("id") REFERENCES "ChainEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CreatorRename" ADD CONSTRAINT "CreatorRename_creator_fkey" FOREIGN KEY ("creator") REFERENCES "Creator"("address") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tip" ADD CONSTRAINT "Tip_id_fkey" FOREIGN KEY ("id") REFERENCES "ChainEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tip" ADD CONSTRAINT "Tip_creator_fkey" FOREIGN KEY ("creator") REFERENCES "Creator"("address") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Withdrawal" ADD CONSTRAINT "Withdrawal_id_fkey" FOREIGN KEY ("id") REFERENCES "ChainEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Withdrawal" ADD CONSTRAINT "Withdrawal_creator_fkey" FOREIGN KEY ("creator") REFERENCES "Creator"("address") ON DELETE CASCADE ON UPDATE CASCADE;

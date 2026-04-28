-- CreateEnum
CREATE TYPE "InviteStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED');

-- CreateTable
CREATE TABLE "PrivateEvent" (
    "id" TEXT NOT NULL,
    "hostId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3),
    "imageUrl" TEXT,
    "inviteCode" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PrivateEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrivateEventInvite" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "name" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "status" "InviteStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "respondedAt" TIMESTAMP(3),

    CONSTRAINT "PrivateEventInvite_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PrivateEvent_inviteCode_key" ON "PrivateEvent"("inviteCode");

-- CreateIndex
CREATE INDEX "PrivateEvent_hostId_createdAt_idx" ON "PrivateEvent"("hostId", "createdAt");

-- CreateIndex
CREATE INDEX "PrivateEvent_inviteCode_idx" ON "PrivateEvent"("inviteCode");

-- CreateIndex
CREATE INDEX "PrivateEventInvite_eventId_idx" ON "PrivateEventInvite"("eventId");

-- CreateIndex
CREATE UNIQUE INDEX "PrivateEventInvite_eventId_email_key" ON "PrivateEventInvite"("eventId", "email");

-- CreateIndex
CREATE UNIQUE INDEX "PrivateEventInvite_eventId_phone_key" ON "PrivateEventInvite"("eventId", "phone");

-- AddForeignKey
ALTER TABLE "PrivateEvent" ADD CONSTRAINT "PrivateEvent_hostId_fkey" FOREIGN KEY ("hostId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrivateEventInvite" ADD CONSTRAINT "PrivateEventInvite_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "PrivateEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

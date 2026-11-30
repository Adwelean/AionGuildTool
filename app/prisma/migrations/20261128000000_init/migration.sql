-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'RAID_LEADER', 'MEMBER', 'PENDING');

-- CreateEnum
CREATE TYPE "MemberStatus" AS ENUM ('ACTIVE', 'PAUSED', 'INACTIVE');

-- CreateEnum
CREATE TYPE "CombatRole" AS ENUM ('TANK', 'HEAL', 'DPS', 'SUPPORT');

-- CreateEnum
CREATE TYPE "RaidStatus" AS ENUM ('DRAFT', 'OPEN', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "SignupStatus" AS ENUM ('AVAILABLE', 'MAYBE', 'UNAVAILABLE');

-- CreateTable
CREATE TABLE "GuildSettings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "guildName" TEXT NOT NULL DEFAULT 'Guilde Aion 2',
    "discordWebhookUrl" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GuildSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "discordId" TEXT,
    "discordUsername" TEXT,
    "displayName" TEXT NOT NULL,
    "avatarUrl" TEXT,
    "role" "UserRole" NOT NULL DEFAULT 'PENDING',
    "status" "MemberStatus" NOT NULL DEFAULT 'ACTIVE',
    "isShadow" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GameClass" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT '#6366f1',
    "allowedRoles" "CombatRole"[],
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "GameClass_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Character" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "gameClassId" TEXT NOT NULL,
    "primaryRole" "CombatRole" NOT NULL,
    "secondaryRole" "CombatRole",
    "isMain" BOOLEAN NOT NULL DEFAULT false,
    "gearScore" INTEGER,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Character_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeeklyAvailability" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WeeklyAvailability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RaidTemplate" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "groupCount" INTEGER NOT NULL DEFAULT 2,
    "groupSize" INTEGER NOT NULL DEFAULT 5,
    "targetTanks" INTEGER NOT NULL DEFAULT 2,
    "targetHeals" INTEGER NOT NULL DEFAULT 2,
    "targetDps" INTEGER NOT NULL DEFAULT 6,
    "targetSupport" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RaidTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Raid" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "instanceName" TEXT,
    "description" TEXT,
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "durationMinutes" INTEGER NOT NULL DEFAULT 120,
    "groupCount" INTEGER NOT NULL DEFAULT 2,
    "groupSize" INTEGER NOT NULL DEFAULT 5,
    "targetTanks" INTEGER NOT NULL DEFAULT 2,
    "targetHeals" INTEGER NOT NULL DEFAULT 2,
    "targetDps" INTEGER NOT NULL DEFAULT 6,
    "targetSupport" INTEGER NOT NULL DEFAULT 0,
    "status" "RaidStatus" NOT NULL DEFAULT 'OPEN',
    "createdById" TEXT NOT NULL,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Raid_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RaidSignup" (
    "id" TEXT NOT NULL,
    "raidId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "characterId" TEXT,
    "status" "SignupStatus" NOT NULL DEFAULT 'AVAILABLE',
    "comment" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RaidSignup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RaidSlot" (
    "id" TEXT NOT NULL,
    "raidId" TEXT NOT NULL,
    "groupIndex" INTEGER NOT NULL,
    "slotIndex" INTEGER NOT NULL,
    "characterId" TEXT NOT NULL,
    "roleOverride" "CombatRole",

    CONSTRAINT "RaidSlot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_discordId_key" ON "User"("discordId");

-- CreateIndex
CREATE UNIQUE INDEX "User_discordUsername_key" ON "User"("discordUsername");

-- CreateIndex
CREATE UNIQUE INDEX "GameClass_name_key" ON "GameClass"("name");

-- CreateIndex
CREATE INDEX "Character_userId_idx" ON "Character"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "WeeklyAvailability_userId_dayOfWeek_key" ON "WeeklyAvailability"("userId", "dayOfWeek");

-- CreateIndex
CREATE UNIQUE INDEX "RaidTemplate_name_key" ON "RaidTemplate"("name");

-- CreateIndex
CREATE INDEX "Raid_scheduledAt_idx" ON "Raid"("scheduledAt");

-- CreateIndex
CREATE UNIQUE INDEX "RaidSignup_raidId_userId_key" ON "RaidSignup"("raidId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "RaidSlot_raidId_groupIndex_slotIndex_key" ON "RaidSlot"("raidId", "groupIndex", "slotIndex");

-- CreateIndex
CREATE UNIQUE INDEX "RaidSlot_raidId_characterId_key" ON "RaidSlot"("raidId", "characterId");

-- AddForeignKey
ALTER TABLE "Character" ADD CONSTRAINT "Character_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Character" ADD CONSTRAINT "Character_gameClassId_fkey" FOREIGN KEY ("gameClassId") REFERENCES "GameClass"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeeklyAvailability" ADD CONSTRAINT "WeeklyAvailability_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Raid" ADD CONSTRAINT "Raid_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RaidSignup" ADD CONSTRAINT "RaidSignup_raidId_fkey" FOREIGN KEY ("raidId") REFERENCES "Raid"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RaidSignup" ADD CONSTRAINT "RaidSignup_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RaidSignup" ADD CONSTRAINT "RaidSignup_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RaidSlot" ADD CONSTRAINT "RaidSlot_raidId_fkey" FOREIGN KEY ("raidId") REFERENCES "Raid"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RaidSlot" ADD CONSTRAINT "RaidSlot_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

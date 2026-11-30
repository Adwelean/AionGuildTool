-- CreateEnum
CREATE TYPE "RaidRecurrence" AS ENUM ('NONE', 'WEEKLY', 'BIWEEKLY');

-- CreateEnum
CREATE TYPE "PresetScope" AS ENUM ('SQUAD', 'RAID');

-- AlterTable
ALTER TABLE "Raid" ADD COLUMN     "archivedAt" TIMESTAMP(3),
ADD COLUMN     "copyCompositionOnRepeat" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "recurrence" "RaidRecurrence" NOT NULL DEFAULT 'NONE',
ADD COLUMN     "recurrenceSeriesId" TEXT,
ADD COLUMN     "resultNote" TEXT;

-- CreateTable
CREATE TABLE "CompositionPreset" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "scope" "PresetScope" NOT NULL DEFAULT 'SQUAD',
    "groupCount" INTEGER NOT NULL DEFAULT 1,
    "groupSize" INTEGER NOT NULL DEFAULT 5,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CompositionPreset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompositionPresetSlot" (
    "id" TEXT NOT NULL,
    "presetId" TEXT NOT NULL,
    "groupIndex" INTEGER NOT NULL DEFAULT 0,
    "slotIndex" INTEGER NOT NULL,
    "characterId" TEXT NOT NULL,
    "roleOverride" "CombatRole",

    CONSTRAINT "CompositionPresetSlot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CompositionPreset_scope_idx" ON "CompositionPreset"("scope");

-- CreateIndex
CREATE UNIQUE INDEX "CompositionPresetSlot_presetId_groupIndex_slotIndex_key" ON "CompositionPresetSlot"("presetId", "groupIndex", "slotIndex");

-- CreateIndex
CREATE UNIQUE INDEX "CompositionPresetSlot_presetId_characterId_key" ON "CompositionPresetSlot"("presetId", "characterId");

-- CreateIndex
CREATE INDEX "Raid_recurrenceSeriesId_scheduledAt_idx" ON "Raid"("recurrenceSeriesId", "scheduledAt");

-- AddForeignKey
ALTER TABLE "CompositionPreset" ADD CONSTRAINT "CompositionPreset_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompositionPresetSlot" ADD CONSTRAINT "CompositionPresetSlot_presetId_fkey" FOREIGN KEY ("presetId") REFERENCES "CompositionPreset"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompositionPresetSlot" ADD CONSTRAINT "CompositionPresetSlot_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

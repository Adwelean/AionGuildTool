-- AlterTable
ALTER TABLE "GuildSettings" ADD COLUMN     "discordBotChannelId" TEXT,
ADD COLUMN     "discordBotGuildId" TEXT;

-- AlterTable
ALTER TABLE "Raid" ADD COLUMN     "discordAutoPublishHours" INTEGER,
ADD COLUMN     "discordChannelId" TEXT,
ADD COLUMN     "discordConfirmedAt" TIMESTAMP(3),
ADD COLUMN     "discordMessageId" TEXT,
ADD COLUMN     "discordPublishedAt" TIMESTAMP(3);

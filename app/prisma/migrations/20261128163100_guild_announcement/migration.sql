-- AlterTable
ALTER TABLE "GuildSettings" ADD COLUMN     "announcementBody" TEXT,
ADD COLUMN     "announcementTitle" TEXT,
ADD COLUMN     "announcementUpdatedAt" TIMESTAMP(3),
ADD COLUMN     "announcementVariant" TEXT NOT NULL DEFAULT 'INFO';

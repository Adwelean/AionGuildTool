import { MemberStatus, RaidStatus, UserRole } from "@/generated/prisma/enums";
import { notFound } from "next/navigation";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { isDiscordBotConfigured } from "@/lib/discord-bot";
import { canManageRaids } from "@/lib/permissions";
import { PRESET_INCLUDE } from "@/lib/presets";
import { RaidDetailClient } from "./raid-detail-client";

export const dynamic = "force-dynamic";

export default async function RaidDetailPage(context: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  const isOfficer = canManageRaids(session!.user.role);
  const { id } = await context.params;

  const [raid, rosterMembers, myCharacters, presets, guildSettings] = await Promise.all([
    prisma.raid.findUnique({
      where: { id },
      include: {
        createdBy: { select: { id: true, displayName: true } },
        signups: {
          include: {
            user: {
              select: { id: true, displayName: true, avatarUrl: true, isShadow: true },
            },
            character: {
              include: { gameClass: true },
            },
          },
        },
        slots: {
          orderBy: [{ groupIndex: "asc" }, { slotIndex: "asc" }],
          include: {
            character: {
              include: {
                gameClass: true,
                user: {
                  select: {
                    id: true,
                    displayName: true,
                    avatarUrl: true,
                    isShadow: true,
                    discordId: true,
                  },
                },
              },
            },
          },
        },
      },
    }),
    prisma.user.findMany({
      where: {
        role: { not: UserRole.PENDING },
        status: MemberStatus.ACTIVE,
      },
      orderBy: [{ isShadow: "asc" }, { displayName: "asc" }],
      include: {
        characters: {
          orderBy: [{ isMain: "desc" }, { name: "asc" }],
          include: { gameClass: true },
        },
        weeklyAvailabilities: {
          orderBy: { dayOfWeek: "asc" },
        },
      },
    }),
    prisma.character.findMany({
      where: { userId: session!.user.id },
      orderBy: [{ isMain: "desc" }, { name: "asc" }],
      include: { gameClass: true },
    }),
    isOfficer
      ? prisma.compositionPreset.findMany({
          orderBy: [{ scope: "asc" }, { updatedAt: "desc" }, { name: "asc" }],
          include: PRESET_INCLUDE,
        })
      : Promise.resolve([]),
    isOfficer
      ? prisma.guildSettings.findUnique({
          where: { id: "default" },
          select: { discordBotChannelId: true },
        })
      : Promise.resolve(null),
  ]);

  if (!raid) {
    notFound();
  }

  if (raid.status === RaidStatus.DRAFT && !isOfficer) {
    notFound();
  }

  return (
    <RaidDetailClient
      initialRaid={{
        ...raid,
        scheduledAt: raid.scheduledAt.toISOString(),
        publishedAt: raid.publishedAt?.toISOString() ?? null,
        archivedAt: raid.archivedAt?.toISOString() ?? null,
        discordPublishedAt: raid.discordPublishedAt?.toISOString() ?? null,
        discordConfirmedAt: raid.discordConfirmedAt?.toISOString() ?? null,
      }}
      rosterMembers={rosterMembers}
      myCharacters={myCharacters}
      initialPresets={presets}
      discordBotConfigured={isDiscordBotConfigured()}
      defaultDiscordChannelId={guildSettings?.discordBotChannelId ?? null}
      currentUserId={session!.user.id}
      isOfficer={isOfficer}
    />
  );
}

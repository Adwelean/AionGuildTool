import { RaidStatus } from "@/generated/prisma/enums";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  isDiscordBotConfigured,
  publishOrUpdateRaidDiscordMessage,
  syncExistingRaidDiscordMessage,
} from "@/lib/discord-bot";
import { sendRaidWebhook } from "@/lib/discord-webhook";
import { requireApiSession } from "@/lib/permissions";
import { formatZodError, saveRaidSlotsSchema } from "@/lib/validators/schemas";

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiSession({ minRole: "RAID_LEADER" });
  if (errorResponse) return errorResponse;

  const { id: raidId } = await context.params;
  const raid = await prisma.raid.findUnique({ where: { id: raidId } });
  if (!raid) {
    return NextResponse.json({ error: "Raid introuvable" }, { status: 404 });
  }

  const body = await request.json();
  const parsed = saveRaidSlotsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Données invalides", details: formatZodError(parsed.error) },
      { status: 400 }
    );
  }

  const { slots, publish, sendWebhook } = parsed.data;
  const seenChars = new Set<string>();
  const seenPositions = new Set<string>();

  for (const slot of slots) {
    if (slot.groupIndex >= raid.groupCount || slot.slotIndex >= raid.groupSize) {
      return NextResponse.json(
        { error: "Position de slot hors limites pour ce format de raid" },
        { status: 400 }
      );
    }
    if (seenChars.has(slot.characterId)) {
      return NextResponse.json(
        { error: "Un personnage ne peut être placé qu'une seule fois" },
        { status: 400 }
      );
    }
    const posKey = `${slot.groupIndex}:${slot.slotIndex}`;
    if (seenPositions.has(posKey)) {
      return NextResponse.json(
        { error: "Deux personnages occupent la même place" },
        { status: 400 }
      );
    }
    seenChars.add(slot.characterId);
    seenPositions.add(posKey);
  }

  const updatedRaid = await prisma.$transaction(async (tx) => {
    await tx.raidSlot.deleteMany({ where: { raidId } });

    if (slots.length > 0) {
      await tx.raidSlot.createMany({
        data: slots.map((s) => ({
          raidId,
          groupIndex: s.groupIndex,
          slotIndex: s.slotIndex,
          characterId: s.characterId,
          roleOverride: s.roleOverride ?? null,
        })),
      });
    }

    if (publish) {
      await tx.raid.update({
        where: { id: raidId },
        data: {
          status: RaidStatus.PUBLISHED,
          publishedAt: new Date(),
        },
      });
    }

    return tx.raid.findUniqueOrThrow({
      where: { id: raidId },
      include: {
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
    });
  });

  let webhookResult: { sent: boolean; ok?: boolean; error?: string; viaBot?: boolean } = {
    sent: false,
  };
  if (sendWebhook) {
    const settings = await prisma.guildSettings.findUnique({ where: { id: "default" } });
    const hasBotChannel = Boolean(
      isDiscordBotConfigured() && (updatedRaid.discordChannelId || settings?.discordBotChannelId)
    );

    if (hasBotChannel) {
      const botResult = await publishOrUpdateRaidDiscordMessage(raidId);
      webhookResult = botResult.ok
        ? { sent: true, ok: true, viaBot: true }
        : { sent: true, ok: false, error: botResult.error, viaBot: true };
    } else if (settings?.discordWebhookUrl) {
      const result = await sendRaidWebhook(settings.discordWebhookUrl, updatedRaid);
      webhookResult = { sent: true, ...result };
    } else {
      webhookResult = {
        sent: false,
        ok: false,
        error: "Aucun Bot Discord ou Webhook configuré dans Admin",
      };
    }
  } else {
    await syncExistingRaidDiscordMessage(raidId);
  }

  return NextResponse.json({
    raid: updatedRaid,
    webhook: webhookResult,
  });
}

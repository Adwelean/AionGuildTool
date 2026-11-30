import { RaidRecurrence, RaidStatus } from "@/generated/prisma/enums";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  isDiscordBotConfigured,
  publishOrUpdateRaidDiscordMessage,
  syncExistingRaidDiscordMessage,
} from "@/lib/discord-bot";
import { canManageRaids, requireApiSession } from "@/lib/permissions";
import { formatZodError, updateRaidSchema } from "@/lib/validators/schemas";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireApiSession({ minRole: "MEMBER" });
  if (errorResponse || !session) return errorResponse;

  const { id } = await context.params;
  const raid = await prisma.raid.findUnique({
    where: { id },
    include: {
      createdBy: { select: { id: true, displayName: true } },
      signups: {
        include: {
          user: { select: { id: true, displayName: true, avatarUrl: true, isShadow: true } },
          character: { include: { gameClass: true } },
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
  });

  if (!raid) {
    return NextResponse.json({ error: "Raid introuvable" }, { status: 404 });
  }

  if (raid.status === RaidStatus.DRAFT && !canManageRaids(session.user.role)) {
    return NextResponse.json({ error: "Ce raid est encore en brouillon" }, { status: 403 });
  }

  return NextResponse.json({ raid });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiSession({ minRole: "RAID_LEADER" });
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const existing = await prisma.raid.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Raid introuvable" }, { status: 404 });
  }

  const body = await request.json();
  const parsed = updateRaidSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Données invalides", details: formatZodError(parsed.error) },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const nextGroupCount = data.groupCount ?? existing.groupCount;
  const nextGroupSize = data.groupSize ?? existing.groupSize;

  const updated = await prisma.$transaction(async (tx) => {
    if (nextGroupCount < existing.groupCount || nextGroupSize < existing.groupSize) {
      await tx.raidSlot.deleteMany({
        where: {
          raidId: id,
          OR: [
            { groupIndex: { gte: nextGroupCount } },
            { slotIndex: { gte: nextGroupSize } },
          ],
        },
      });
    }

    return tx.raid.update({
      where: { id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.instanceName !== undefined ? { instanceName: data.instanceName } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.scheduledAt !== undefined
          ? { scheduledAt: new Date(data.scheduledAt) }
          : {}),
        ...(data.durationMinutes !== undefined
          ? { durationMinutes: data.durationMinutes }
          : {}),
        ...(data.groupCount !== undefined ? { groupCount: data.groupCount } : {}),
        ...(data.groupSize !== undefined ? { groupSize: data.groupSize } : {}),
        ...(data.targetTanks !== undefined ? { targetTanks: data.targetTanks } : {}),
        ...(data.targetHeals !== undefined ? { targetHeals: data.targetHeals } : {}),
        ...(data.targetDps !== undefined ? { targetDps: data.targetDps } : {}),
        ...(data.targetSupport !== undefined ? { targetSupport: data.targetSupport } : {}),
        ...(data.recurrence !== undefined
          ? {
              recurrence: data.recurrence,
              recurrenceSeriesId:
                data.recurrence !== RaidRecurrence.NONE
                  ? existing.recurrenceSeriesId ?? crypto.randomUUID()
                  : existing.recurrenceSeriesId,
            }
          : {}),
        ...(data.copyCompositionOnRepeat !== undefined
          ? { copyCompositionOnRepeat: data.copyCompositionOnRepeat }
          : {}),
        ...(data.resultNote !== undefined ? { resultNote: data.resultNote } : {}),
        ...(data.discordChannelId !== undefined
          ? { discordChannelId: data.discordChannelId }
          : {}),
        ...(data.discordAutoPublishHours !== undefined
          ? { discordAutoPublishHours: data.discordAutoPublishHours }
          : {}),
        ...(data.status !== undefined
          ? {
              status: data.status,
              publishedAt:
                data.status === RaidStatus.PUBLISHED && !existing.publishedAt
                  ? new Date()
                  : existing.publishedAt,
              archivedAt:
                data.status === RaidStatus.ARCHIVED
                  ? existing.archivedAt ?? new Date()
                  : null,
            }
          : {}),
      },
    });
  });

  if (
    updated.discordAutoPublishHours === 0 &&
    !updated.discordMessageId &&
    updated.status !== RaidStatus.DRAFT &&
    updated.status !== RaidStatus.ARCHIVED &&
    isDiscordBotConfigured()
  ) {
    await publishOrUpdateRaidDiscordMessage(id);
  } else {
    await syncExistingRaidDiscordMessage(id);
  }

  return NextResponse.json({ raid: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiSession({ minRole: "RAID_LEADER" });
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  await prisma.raid.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

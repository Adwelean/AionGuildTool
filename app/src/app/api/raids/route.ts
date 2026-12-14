import { CombatRole, RaidRecurrence, RaidStatus } from "@/generated/prisma/enums";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isDiscordBotConfigured, publishOrUpdateRaidDiscordMessage } from "@/lib/discord-bot";
import { canManageRaids, requireApiSession } from "@/lib/permissions";
import { ensureUpcomingRecurringRaids } from "@/lib/raid-recurrence";
import { createRaidSchema, formatZodError } from "@/lib/validators/schemas";

export const dynamic = "force-dynamic";

interface InitialRaidSlotSeed {
  groupIndex: number;
  slotIndex: number;
  characterId: string;
  roleOverride: CombatRole | null;
}

async function resolveInitialRaidSlots(params: {
  groupCount: number;
  groupSize: number;
  sourceRaidId?: string;
  sourcePresetId?: string;
  groupAssignments?: Array<{ groupIndex: number; presetId: string }>;
}): Promise<InitialRaidSlotSeed[]> {
  if (params.sourceRaidId) {
    const raidSlots = await prisma.raidSlot.findMany({
      where: {
        raidId: params.sourceRaidId,
        groupIndex: { lt: params.groupCount },
        slotIndex: { lt: params.groupSize },
      },
      orderBy: [{ groupIndex: "asc" }, { slotIndex: "asc" }],
    });
    return raidSlots.map((s) => ({
      groupIndex: s.groupIndex,
      slotIndex: s.slotIndex,
      characterId: s.characterId,
      roleOverride: s.roleOverride,
    }));
  }

  if (params.sourcePresetId) {
    const presetSlots = await prisma.compositionPresetSlot.findMany({
      where: {
        presetId: params.sourcePresetId,
        groupIndex: { lt: params.groupCount },
        slotIndex: { lt: params.groupSize },
      },
      orderBy: [{ groupIndex: "asc" }, { slotIndex: "asc" }],
    });
    return presetSlots.map((s) => ({
      groupIndex: s.groupIndex,
      slotIndex: s.slotIndex,
      characterId: s.characterId,
      roleOverride: s.roleOverride,
    }));
  }

  if (!params.groupAssignments || params.groupAssignments.length === 0) {
    return [];
  }

  const presetIds = Array.from(new Set(params.groupAssignments.map((a) => a.presetId)));
  const presets = await prisma.compositionPreset.findMany({
    where: { id: { in: presetIds } },
    include: {
      slots: {
        orderBy: [{ groupIndex: "asc" }, { slotIndex: "asc" }],
      },
    },
  });
  const presetMap = new Map(presets.map((p) => [p.id, p]));

  const seenCharIds = new Set<string>();
  const seenPositions = new Set<string>();
  const resolved: InitialRaidSlotSeed[] = [];

  for (const assignment of params.groupAssignments) {
    if (assignment.groupIndex < 0 || assignment.groupIndex >= params.groupCount) {
      continue;
    }
    const preset = presetMap.get(assignment.presetId);
    if (!preset) continue;

    // Si le groupe est mono-escouade, on place ses membres dans l'escouade cible
    const squadSlots =
      preset.groupCount > 1
        ? preset.slots.filter((s) => s.groupIndex === 0)
        : preset.slots;

    for (const s of squadSlots) {
      if (s.slotIndex < 0 || s.slotIndex >= params.groupSize) continue;
      const posKey = `${assignment.groupIndex}:${s.slotIndex}`;
      if (seenCharIds.has(s.characterId) || seenPositions.has(posKey)) continue;
      seenCharIds.add(s.characterId);
      seenPositions.add(posKey);
      resolved.push({
        groupIndex: assignment.groupIndex,
        slotIndex: s.slotIndex,
        characterId: s.characterId,
        roleOverride: s.roleOverride,
      });
    }
  }

  return resolved;
}

export async function GET() {
  const { session, errorResponse } = await requireApiSession({ minRole: "MEMBER" });
  if (errorResponse || !session) return errorResponse;

  await ensureUpcomingRecurringRaids();

  const isOfficer = canManageRaids(session.user.role);

  const raids = await prisma.raid.findMany({
    where: isOfficer
      ? {}
      : {
          status: {
            not: RaidStatus.DRAFT,
          },
        },
    orderBy: [{ scheduledAt: "asc" }],
    include: {
      createdBy: {
        select: { id: true, displayName: true },
      },
      _count: {
        select: {
          slots: true,
        },
      },
      signups: {
        select: {
          userId: true,
          status: true,
        },
      },
    },
  });

  return NextResponse.json({ raids });
}

export async function POST(request: Request) {
  const { session, errorResponse } = await requireApiSession({ minRole: "RAID_LEADER" });
  if (errorResponse || !session) return errorResponse;

  const body = await request.json();
  const parsed = createRaidSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Données invalides", details: formatZodError(parsed.error) },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const scheduledDate = new Date(data.scheduledAt);
  if (Number.isNaN(scheduledDate.getTime())) {
    return NextResponse.json({ error: "Date de raid invalide" }, { status: 400 });
  }

  const sourceSlots = await resolveInitialRaidSlots({
    groupCount: data.groupCount,
    groupSize: data.groupSize,
    sourceRaidId: data.sourceRaidId,
    sourcePresetId: data.sourcePresetId,
    groupAssignments: data.groupAssignments,
  });

  const raid = await prisma.raid.create({
    data: {
      title: data.title,
      instanceName: data.instanceName ?? null,
      description: data.description ?? null,
      scheduledAt: scheduledDate,
      durationMinutes: data.durationMinutes,
      groupCount: data.groupCount,
      groupSize: data.groupSize,
      targetTanks: data.targetTanks,
      targetHeals: data.targetHeals,
      targetDps: data.targetDps,
      targetSupport: data.targetSupport,
      status: data.status,
      recurrence: data.recurrence,
      recurrenceSeriesId:
        data.recurrence !== RaidRecurrence.NONE ? crypto.randomUUID() : null,
      copyCompositionOnRepeat: data.copyCompositionOnRepeat,
      resultNote: data.resultNote ?? null,
      discordChannelId: data.discordChannelId ?? null,
      discordAutoPublishHours: data.discordAutoPublishHours ?? null,
      createdById: session.user.id,
      publishedAt: data.status === RaidStatus.PUBLISHED ? new Date() : null,
      archivedAt: data.status === RaidStatus.ARCHIVED ? new Date() : null,
      ...(sourceSlots.length > 0
        ? {
            slots: {
              create: sourceSlots.map((slot) => ({
                groupIndex: slot.groupIndex,
                slotIndex: slot.slotIndex,
                characterId: slot.characterId,
                roleOverride: slot.roleOverride,
              })),
            },
          }
        : {}),
    },
  });

  if (
    raid.discordAutoPublishHours === 0 &&
    raid.status !== RaidStatus.DRAFT &&
    raid.status !== RaidStatus.ARCHIVED &&
    isDiscordBotConfigured()
  ) {
    await publishOrUpdateRaidDiscordMessage(raid.id);
  }

  return NextResponse.json({ raid }, { status: 201 });
}

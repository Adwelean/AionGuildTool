import { RaidRecurrence, RaidStatus } from "@/generated/prisma/enums";
import { prisma } from "@/lib/db";
import { isDiscordBotConfigured, publishOrUpdateRaidDiscordMessage } from "@/lib/discord-bot";

const STEP_DAYS_BY_RECURRENCE: Record<RaidRecurrence, number> = {
  NONE: 0,
  WEEKLY: 7,
  BIWEEKLY: 14,
};

function getTimeZoneOffsetMinutes(date: Date, timeZone = "Europe/Paris"): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    timeZoneName: "shortOffset",
  }).formatToParts(date);
  const tzPart = parts.find((p) => p.type === "timeZoneName")?.value ?? "GMT";
  const match = tzPart.match(/GMT([+-])(\d{1,2})(?::?(\d{2}))?/);
  if (!match) return 0;
  const sign = match[1] === "-" ? -1 : 1;
  const hours = Number(match[2]);
  const minutes = Number(match[3] ?? "0");
  return sign * (hours * 60 + minutes);
}

export function addRecurrenceStep(from: Date, stepDays: number): Date {
  const candidate = new Date(from.getTime() + stepDays * 24 * 60 * 60 * 1000);
  // Conserve l'heure locale Europe/Paris malgré les changements d'heure été/hiver
  const offsetBefore = getTimeZoneOffsetMinutes(from);
  const offsetAfter = getTimeZoneOffsetMinutes(candidate);
  const deltaMs = (offsetBefore - offsetAfter) * 60 * 1000;
  return new Date(candidate.getTime() + deltaMs);
}

export function computeNextOccurrenceDate(
  from: Date,
  recurrence: RaidRecurrence,
  minAfter?: Date
): Date | null {
  const stepDays = STEP_DAYS_BY_RECURRENCE[recurrence];
  if (!stepDays) return null;

  let next = addRecurrenceStep(from, stepDays);
  if (minAfter) {
    let guard = 0;
    while (next.getTime() <= minAfter.getTime() && guard < 104) {
      next = addRecurrenceStep(next, stepDays);
      guard++;
    }
  }
  return next;
}

export async function createNextOccurrenceForRaid(
  sourceRaidId: string,
  options?: {
    archiveSource?: boolean;
    resultNote?: string | null;
    stopSourceRecurrence?: boolean;
    minAfter?: Date;
    createdByIdOverride?: string;
  }
) {
  const source = await prisma.raid.findUnique({
    where: { id: sourceRaidId },
    include: { slots: true },
  });
  if (!source) return null;

  const seriesId = source.recurrenceSeriesId ?? source.id;
  const effectiveRecurrence =
    source.recurrence === RaidRecurrence.NONE ? RaidRecurrence.WEEKLY : source.recurrence;

  const latestInSeries = await prisma.raid.findFirst({
    where: {
      OR: [{ id: source.id }, { recurrenceSeriesId: seriesId }],
    },
    orderBy: { scheduledAt: "desc" },
    include: { slots: true },
  });

  const anchor = latestInSeries ?? source;
  const nextDate = computeNextOccurrenceDate(
    anchor.scheduledAt,
    effectiveRecurrence,
    options?.minAfter
  );
  if (!nextDate) return null;

  const existingSameSlot = await prisma.raid.findFirst({
    where: {
      recurrenceSeriesId: seriesId,
      scheduledAt: nextDate,
    },
  });
  if (existingSameSlot) {
    if (options?.archiveSource && source.status !== RaidStatus.ARCHIVED) {
      await prisma.raid.update({
        where: { id: source.id },
        data: {
          status: RaidStatus.ARCHIVED,
          archivedAt: new Date(),
          ...(options.resultNote !== undefined ? { resultNote: options.resultNote } : {}),
          ...(options.stopSourceRecurrence ? { recurrence: RaidRecurrence.NONE } : {}),
        },
      });
    }
    return existingSameSlot;
  }

  const slotsToCopy =
    source.copyCompositionOnRepeat && anchor.slots.length > 0 ? anchor.slots : [];

  try {
    const created = await prisma.$transaction(async (tx) => {
      if (!source.recurrenceSeriesId || options?.archiveSource || options?.stopSourceRecurrence) {
        await tx.raid.update({
          where: { id: source.id },
          data: {
            recurrenceSeriesId: seriesId,
            ...(options?.archiveSource
              ? {
                  status: RaidStatus.ARCHIVED,
                  archivedAt: source.archivedAt ?? new Date(),
                  ...(options.resultNote !== undefined ? { resultNote: options.resultNote } : {}),
                }
              : {}),
            ...(options?.stopSourceRecurrence ? { recurrence: RaidRecurrence.NONE } : {}),
          },
        });
      }

      return tx.raid.create({
        data: {
          title: anchor.title,
          instanceName: anchor.instanceName,
          description: anchor.description,
          scheduledAt: nextDate,
          durationMinutes: anchor.durationMinutes,
          groupCount: anchor.groupCount,
          groupSize: anchor.groupSize,
          targetTanks: anchor.targetTanks,
          targetHeals: anchor.targetHeals,
          targetDps: anchor.targetDps,
          targetSupport: anchor.targetSupport,
          status: RaidStatus.OPEN,
          recurrence: effectiveRecurrence,
          recurrenceSeriesId: seriesId,
          copyCompositionOnRepeat: anchor.copyCompositionOnRepeat,
          discordChannelId: anchor.discordChannelId,
          discordAutoPublishHours: anchor.discordAutoPublishHours,
          createdById: options?.createdByIdOverride ?? anchor.createdById,
          ...(slotsToCopy.length > 0
            ? {
                slots: {
                  create: slotsToCopy.map((slot) => ({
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
    });

    if (created.discordAutoPublishHours === 0 && isDiscordBotConfigured()) {
      await publishOrUpdateRaidDiscordMessage(created.id);
    }

    return created;
  } catch {
    return prisma.raid.findFirst({
      where: {
        recurrenceSeriesId: seriesId,
        scheduledAt: nextDate,
      },
    });
  }
}

export async function ensureUpcomingRecurringRaids() {
  const now = new Date();
  const recurringRaids = await prisma.raid.findMany({
    where: {
      recurrence: { not: RaidRecurrence.NONE },
      status: { not: RaidStatus.DRAFT },
    },
    orderBy: { scheduledAt: "desc" },
    select: {
      id: true,
      recurrence: true,
      recurrenceSeriesId: true,
      scheduledAt: true,
      durationMinutes: true,
      status: true,
    },
  });

  if (recurringRaids.length === 0) return;

  const latestBySeries = new Map<string, (typeof recurringRaids)[number]>();
  for (const raid of recurringRaids) {
    const key = raid.recurrenceSeriesId ?? raid.id;
    if (!latestBySeries.has(key)) {
      latestBySeries.set(key, raid);
    }
  }

  for (const latest of latestBySeries.values()) {
    const endTimeMs = latest.scheduledAt.getTime() + latest.durationMinutes * 60 * 1000;
    const isFinishedOrArchived =
      endTimeMs < now.getTime() || latest.status === RaidStatus.ARCHIVED;

    if (isFinishedOrArchived && latest.recurrence !== RaidRecurrence.NONE) {
      await createNextOccurrenceForRaid(latest.id, { minAfter: now });
    }
  }
}

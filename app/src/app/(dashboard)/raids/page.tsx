import { RaidStatus } from "@/generated/prisma/enums";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { canManageRaids } from "@/lib/permissions";
import { ensureUpcomingRecurringRaids } from "@/lib/raid-recurrence";
import { RaidsClient } from "./raids-client";

export const dynamic = "force-dynamic";

function getCurrentEpochMs(): number {
  return Date.now();
}

export default async function RaidsPage() {
  const session = await getSession();
  const isOfficer = canManageRaids(session!.user.role);

  await ensureUpcomingRecurringRaids();

  const [raids, templates] = await Promise.all([
    prisma.raid.findMany({
      where: isOfficer
        ? {}
        : {
            status: {
              not: RaidStatus.DRAFT,
            },
          },
      orderBy: { scheduledAt: "asc" },
      include: {
        createdBy: { select: { id: true, displayName: true } },
        _count: { select: { slots: true } },
        slots: {
          select: {
            character: {
              select: { combatPower: true },
            },
          },
        },
        signups: {
          select: { userId: true, status: true },
        },
      },
    }),
    prisma.raidTemplate.findMany({
      orderBy: [{ groupCount: "asc" }, { groupSize: "asc" }, { name: "asc" }],
    }),
  ]);

  return (
    <RaidsClient
      initialRaids={raids.map((r) => ({
        ...r,
        scheduledAt: r.scheduledAt.toISOString(),
        archivedAt: r.archivedAt?.toISOString() ?? null,
        discordConfirmedAt: r.discordConfirmedAt?.toISOString() ?? null,
      }))}
      templates={templates}
      isOfficer={isOfficer}
      currentUserId={session!.user.id}
      initialNowMs={getCurrentEpochMs()}
    />
  );
}

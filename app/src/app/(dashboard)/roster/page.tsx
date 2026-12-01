import { getSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { PRESET_INCLUDE } from "@/lib/presets";
import { RosterClient } from "./roster-client";

export const dynamic = "force-dynamic";

export default async function RosterPage(context: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  const session = await getSession();
  const resolvedSearchParams = context.searchParams ? await context.searchParams : {};

  const [members, classes, groups] = await Promise.all([
    prisma.user.findMany({
      orderBy: [{ isShadow: "asc" }, { role: "asc" }, { displayName: "asc" }],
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
    prisma.gameClass.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.compositionPreset.findMany({
      orderBy: [{ scope: "asc" }, { updatedAt: "desc" }, { name: "asc" }],
      include: PRESET_INCLUDE,
    }),
  ]);

  return (
    <RosterClient
      initialMembers={members}
      initialGroups={groups}
      classes={classes}
      currentUserRole={session!.user.role}
      currentUserId={session!.user.id}
      initialTab={resolvedSearchParams.tab === "groups" ? "GROUPS" : "MEMBERS"}
    />
  );
}

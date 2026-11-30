import { getSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { RosterClient } from "./roster-client";

export const dynamic = "force-dynamic";

export default async function RosterPage() {
  const session = await getSession();

  const [members, classes] = await Promise.all([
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
  ]);

  return (
    <RosterClient
      initialMembers={members}
      classes={classes}
      currentUserRole={session!.user.role}
      currentUserId={session!.user.id}
    />
  );
}

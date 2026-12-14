import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { ProfileClient } from "./profile-client";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const session = await getSession();
  const userId = session!.user.id;

  const [user, classes] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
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

  if (!user) {
    redirect("/login");
  }

  return <ProfileClient initialUser={user} classes={classes} />;
}

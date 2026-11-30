import { UserRole } from "@/generated/prisma/enums";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { isDiscordBotConfigured } from "@/lib/discord-bot";
import { AdminClient } from "./admin-client";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getSession();
  if (session?.user.role !== UserRole.ADMIN) {
    redirect("/");
  }

  const [settings, templates, classes] = await Promise.all([
    prisma.guildSettings.upsert({
      where: { id: "default" },
      update: {},
      create: { id: "default", guildName: "Guilde Aion 2" },
    }),
    prisma.raidTemplate.findMany({
      orderBy: [{ groupCount: "asc" }, { groupSize: "asc" }, { name: "asc" }],
    }),
    prisma.gameClass.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
  ]);

  return (
    <AdminClient
      initialSettings={settings}
      initialTemplates={templates}
      initialClasses={classes}
      botTokenConfigured={isDiscordBotConfigured()}
    />
  );
}

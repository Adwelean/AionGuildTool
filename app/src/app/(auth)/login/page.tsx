import { redirect } from "next/navigation";
import { CustomBackgroundLayer } from "@/components/layout/guild-branding";
import { auth, isDevAuthEnabled, isDiscordAuthConfigured } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { LoginClient } from "./login-client";

export const dynamic = "force-dynamic";

export default async function LoginPage(context: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await auth();
  if (session?.user) {
    redirect("/");
  }

  const { error } = await context.searchParams;
  const devEnabled = isDevAuthEnabled();
  const discordEnabled = isDiscordAuthConfigured();

  const [settings, devUsers] = await Promise.all([
    prisma.guildSettings.findUnique({ where: { id: "default" } }),
    devEnabled
      ? prisma.user.findMany({
          where: { isShadow: false },
          orderBy: [{ role: "asc" }, { displayName: "asc" }],
          select: {
            id: true,
            displayName: true,
            discordUsername: true,
            avatarUrl: true,
            role: true,
          },
        })
      : Promise.resolve([]),
  ]);

  return (
    <>
      <CustomBackgroundLayer imageUrl={settings?.customBackgroundUrl} />
      <LoginClient
        guildName={settings?.guildName ?? "Guilde Aion 2"}
        guildLogoUrl={settings?.guildLogoUrl ?? null}
        discordEnabled={discordEnabled}
        devEnabled={devEnabled}
        devUsers={devUsers}
        authError={error ?? null}
      />
    </>
  );
}

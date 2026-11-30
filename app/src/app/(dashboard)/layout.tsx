import { UserRole } from "@/generated/prisma/enums";
import { Clock } from "lucide-react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { CustomBackgroundLayer } from "@/components/layout/guild-branding";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isDevAuthEnabled, signOut } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session?.user) {
    redirect("/login");
  }

  if (session.user.role === UserRole.PENDING) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <Card className="max-w-md border-amber-500/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-amber-700 dark:text-amber-300">
              <Clock className="h-5 w-5" />
              Compte en attente de validation
            </CardTitle>
            <CardDescription>
              Bienvenue <strong>{session.user.name}</strong> ! Votre compte Discord a bien été
              enregistré.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-slate-600 dark:text-slate-300">
            <p>
              Un chef de guilde ou chef de groupe doit encore valider votre accès (ou rattacher
              votre compte à votre fiche existante dans le Roster).
            </p>
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/login" });
              }}
            >
              <button
                type="submit"
                className="w-full rounded-lg border border-slate-300 bg-slate-100 px-4 py-2 text-sm font-medium text-slate-900 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                Se déconnecter / Changer de compte
              </button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  const settings = await prisma.guildSettings.findUnique({ where: { id: "default" } });

  return (
    <>
      <CustomBackgroundLayer imageUrl={settings?.customBackgroundUrl} />
      <AppShell
        guildName={settings?.guildName ?? "Guilde Aion 2"}
        guildLogoUrl={settings?.guildLogoUrl ?? null}
        user={{
          id: session.user.id,
          name: session.user.name ?? "Membre",
          role: session.user.role,
          image: session.user.image,
        }}
        isDevMode={isDevAuthEnabled()}
      >
        {children}
      </AppShell>
    </>
  );
}

"use client";

import { UserRole } from "@/generated/prisma/enums";
import { Terminal, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { useState } from "react";
import { GuildLogo } from "@/components/layout/guild-branding";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { UserAvatar } from "@/components/ui/user-avatar";
import { cn, USER_ROLE_COLORS, USER_ROLE_LABELS } from "@/lib/utils";

interface DevUserItem {
  id: string;
  displayName: string;
  discordUsername: string | null;
  avatarUrl: string | null;
  role: UserRole;
}

interface LoginClientProps {
  guildName: string;
  guildLogoUrl: string | null;
  discordEnabled: boolean;
  devEnabled: boolean;
  devUsers: DevUserItem[];
  authError?: string | null;
}

export function LoginClient({
  guildName,
  guildLogoUrl,
  discordEnabled,
  devEnabled,
  devUsers,
  authError,
}: LoginClientProps) {
  const router = useRouter();
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [quickName, setQuickName] = useState("");
  const [quickRole, setQuickRole] = useState<UserRole>(UserRole.MEMBER);
  const [error, setError] = useState<string | null>(null);

  async function handleDevUserLogin(userId: string) {
    setError(null);
    setLoadingId(userId);
    const res = await signIn("dev-login", {
      userId,
      redirect: false,
      callbackUrl: "/",
    });
    if (res?.error) {
      setError("Impossible de se connecter avec cet utilisateur dev.");
      setLoadingId(null);
      return;
    }
    router.push("/");
    router.refresh();
  }

  async function handleQuickCreateLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoadingId("quick");
    const res = await signIn("dev-login", {
      quickRole,
      displayName: quickName.trim() || `Test-${quickRole}`,
      redirect: false,
      callbackUrl: "/",
    });
    if (res?.error) {
      setError("Erreur lors de la connexion dev.");
      setLoadingId(null);
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-12">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-lg space-y-6">
        <div className="text-center">
          <div className="mx-auto mb-4 flex justify-center">
            <GuildLogo
              logoUrl={guildLogoUrl}
              guildName={guildName}
              size="lg"
              className="shadow-lg dark:shadow-[0_0_40px_rgba(99,102,241,0.3)]"
            />
          </div>
          <h1 className="bg-gradient-to-r from-slate-900 via-indigo-900 to-indigo-700 bg-clip-text text-3xl font-bold tracking-tight text-transparent dark:from-white dark:via-slate-100 dark:to-indigo-200">
            {guildName}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            GuildTool · Aion 2 — Organisation des raids, disponibilités et gestion du roster.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Connexion Discord</CardTitle>
            <CardDescription>
              Connectez-vous en un clic avec votre compte Discord pour gérer vos personnages et
              vos disponibilités.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {authError && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                La connexion Discord a échoué ({authError}). Vérifiez la configuration OAuth2 et
                réessayez.
              </div>
            )}
            {discordEnabled ? (
              <Button
                className="w-full bg-[#5865F2] hover:bg-[#4752C4]"
                size="lg"
                onClick={() => signIn("discord", { callbackUrl: "/" })}
              >
                Se connecter avec Discord
              </Button>
            ) : (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-400">
                Discord OAuth n&apos;est pas encore configuré (`AUTH_DISCORD_ID` /
                `AUTH_DISCORD_SECRET` manquants). Utilisez le mode dev local ci-dessous pour tester
                l&apos;application.
              </div>
            )}
          </CardContent>
        </Card>

        {devEnabled && (
          <Card className="border-amber-500/35 bg-amber-50/60 dark:border-amber-500/30 dark:bg-slate-900/90">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-amber-800 dark:text-amber-300">
                  <Terminal className="h-4 w-4" />
                  Mode Dev Local (Bypass Discord)
                </CardTitle>
                <Badge className="border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300">
                  Hors Prod uniquement
                </Badge>
              </div>
              <CardDescription>
                Choisissez un compte existant ou créez un profil de test pour vérifier les
                permissions (Admin, Chef de groupe, Membre, En attente).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {error && (
                <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                  {error}
                </div>
              )}

              {devUsers.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Comptes existants
                  </div>
                  <div className="grid gap-2">
                    {devUsers.map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        disabled={loadingId !== null}
                        onClick={() => handleDevUserLogin(u.id)}
                        className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-left transition hover:border-indigo-400 hover:bg-indigo-50/40 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-950/70 dark:hover:border-indigo-500/50 dark:hover:bg-slate-800/70"
                      >
                        <div className="flex items-center gap-2.5">
                          <UserAvatar name={u.displayName} image={u.avatarUrl} size="sm" />
                          <div>
                            <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                              {u.displayName}
                            </div>
                            {u.discordUsername && (
                              <div className="text-xs text-slate-500 dark:text-slate-400">
                                @{u.discordUsername}
                              </div>
                            )}
                          </div>
                        </div>
                        <Badge className={cn(USER_ROLE_COLORS[u.role])}>
                          {USER_ROLE_LABELS[u.role]}
                        </Badge>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <form
                onSubmit={handleQuickCreateLogin}
                className="space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800"
              >
                <div className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Créer et connecter un compte de test
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    placeholder="Pseudo (ex: Tester)"
                    value={quickName}
                    onChange={(e) => setQuickName(e.target.value)}
                  />
                  <Select
                    value={quickRole}
                    onChange={(e) => setQuickRole(e.target.value as UserRole)}
                    className="sm:w-44"
                  >
                    <option value={UserRole.ADMIN}>Chef de guilde (Admin)</option>
                    <option value={UserRole.RAID_LEADER}>Chef de groupe</option>
                    <option value={UserRole.MEMBER}>Membre</option>
                    <option value={UserRole.PENDING}>En attente</option>
                  </Select>
                  <Button type="submit" variant="secondary" disabled={loadingId !== null}>
                    <UserPlus className="h-4 w-4" />
                    Entrer
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

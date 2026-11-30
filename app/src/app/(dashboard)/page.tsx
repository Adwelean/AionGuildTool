import { CombatRole, MemberStatus, RaidStatus, SignupStatus, UserRole } from "@/generated/prisma/enums";
import {
  AlertTriangle,
  Calendar,
  CalendarClock,
  ChevronRight,
  Clock,
  Shield,
  Sparkles,
  Swords,
  UserCheck,
  Users,
} from "lucide-react";
import Link from "next/link";
import { GuildAnnouncementBanner } from "@/components/dashboard/guild-announcement-banner";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/db";
import { canManageRaids, isAdmin } from "@/lib/permissions";
import { ensureUpcomingRecurringRaids } from "@/lib/raid-recurrence";
import { getSession } from "@/lib/session";
import {
  cn,
  COMBAT_ROLE_COLORS,
  COMBAT_ROLE_LABELS,
  DAYS_OF_WEEK,
  formatRaidDate,
  RAID_STATUS_LABELS,
  SIGNUP_STATUS_LABELS,
} from "@/lib/utils";

export const dynamic = "force-dynamic";

function formatCountdownBadge(date: Date): string {
  const diffMs = date.getTime() - Date.now();
  const diffHours = Math.round(diffMs / (1000 * 60 * 60));
  if (diffHours < 0) return "En cours / Passé";
  if (diffHours < 24) return `Dans ${Math.max(1, diffHours)}h`;
  const diffDays = Math.round(diffHours / 24);
  return `J-${diffDays}`;
}

function getUpcomingCutoff(): Date {
  return new Date(Date.now() - 3 * 60 * 60 * 1000);
}

export default async function DashboardPage() {
  const session = await getSession();
  const userId = session!.user.id;
  const isOfficer = canManageRaids(session!.user.role);
  const isGuildMaster = isAdmin(session!.user.role);

  await ensureUpcomingRecurringRaids();

  const upcomingCutoff = getUpcomingCutoff();

  const [
    guildSettings,
    activeMembersCount,
    shadowMembersCount,
    pendingMembersCount,
    myCharacters,
    myAvailabilities,
    mainCharactersByRole,
    upcomingRaids,
  ] = await Promise.all([
    prisma.guildSettings.findUnique({ where: { id: "default" } }),
    prisma.user.count({
      where: { status: MemberStatus.ACTIVE, role: { not: UserRole.PENDING } },
    }),
    prisma.user.count({ where: { isShadow: true } }),
    isOfficer ? prisma.user.count({ where: { role: UserRole.PENDING } }) : Promise.resolve(0),
    prisma.character.findMany({
      where: { userId },
      include: { gameClass: true },
      orderBy: [{ isMain: "desc" }, { name: "asc" }],
    }),
    prisma.weeklyAvailability.findMany({
      where: { userId },
      orderBy: { dayOfWeek: "asc" },
    }),
    prisma.character.groupBy({
      by: ["primaryRole"],
      where: {
        isMain: true,
        user: { status: MemberStatus.ACTIVE, role: { not: UserRole.PENDING } },
      },
      _count: { _all: true },
    }),
    prisma.raid.findMany({
      where: {
        status: isOfficer
          ? { not: RaidStatus.ARCHIVED }
          : { in: [RaidStatus.OPEN, RaidStatus.PUBLISHED] },
        scheduledAt: { gte: upcomingCutoff },
      },
      orderBy: { scheduledAt: "asc" },
      take: 6,
      include: {
        signups: {
          select: { userId: true, status: true },
        },
        _count: {
          select: { slots: true },
        },
      },
    }),
  ]);

  const roleTotals: Record<CombatRole, number> = {
    TANK: 0,
    HEAL: 0,
    DPS: 0,
    SUPPORT: 0,
  };
  for (const row of mainCharactersByRole) {
    roleTotals[row.primaryRole] = row._count._all;
  }

  return (
    <div className="space-y-6">
      {/* Bannière d'accueil */}
      <div className="relative overflow-hidden rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-amber-50/70 p-6 shadow-md backdrop-blur-md dark:border-indigo-500/30 dark:from-indigo-950/90 dark:via-slate-900/90 dark:to-amber-950/75 dark:shadow-xl">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 dark:border-amber-400/25 dark:text-amber-300">
              <Sparkles className="h-3 w-3" />
              Quartier Général de Guilde
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Bonjour, {session!.user.name}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300/90">
              Consultez les prochains raids, confirmez vos disponibilités et suivez l&apos;équilibre
              du roster.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/profile"
              className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-xl border border-slate-300 bg-white/80 px-4 text-sm font-medium text-slate-800 transition hover:bg-slate-100 dark:border-white/15 dark:bg-white/[0.08] dark:text-slate-100 dark:hover:bg-white/[0.15]"
            >
              <CalendarClock className="h-4 w-4 text-emerald-600 dark:text-emerald-300" />
              Mes dispos
            </Link>
            <Link
              href="/raids"
              className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 text-sm font-medium text-white shadow-lg shadow-indigo-500/20 ring-1 ring-inset ring-white/15 transition hover:from-indigo-500 hover:to-violet-500 dark:from-indigo-500 dark:shadow-indigo-950/50 dark:hover:from-indigo-400"
            >
              <Swords className="h-4 w-4" />
              Planificateur de raids
            </Link>
          </div>
        </div>
      </div>

      <GuildAnnouncementBanner
        initialTitle={guildSettings?.announcementTitle ?? null}
        initialBody={guildSettings?.announcementBody ?? null}
        initialVariant={guildSettings?.announcementVariant ?? "INFO"}
        initialUpdatedAt={guildSettings?.announcementUpdatedAt?.toISOString() ?? null}
        canManage={isGuildMaster}
      />

      {isOfficer && pendingMembersCount > 0 && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-400/50 bg-amber-50 p-4 backdrop-blur-md dark:border-amber-500/40 dark:bg-slate-900/90 dark:bg-gradient-to-r dark:from-amber-950/85 dark:to-slate-900/90 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-300">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="text-sm text-amber-950 dark:text-amber-100">
              <strong>{pendingMembersCount}</strong> compte(s) Discord en attente de validation ou
              de fusion avec une fiche Shadow Roster.
            </div>
          </div>
          <Link
            href="/roster"
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-amber-400"
          >
            Valider dans le Roster
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {myCharacters.length === 0 && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-indigo-300 bg-indigo-50 p-4 backdrop-blur-md dark:border-indigo-500/40 dark:bg-slate-900/90 dark:bg-gradient-to-r dark:from-indigo-950/85 dark:to-slate-900/90 sm:flex-row sm:items-center">
          <div className="text-sm text-indigo-950 dark:text-indigo-100">
            Vous n&apos;avez pas encore ajouté de personnage. Créez votre personnage principal pour
            apparaître dans les compositions de raid.
          </div>
          <Link
            href="/profile"
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            Ajouter mon perso
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* 4 KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="transition hover:border-slate-300 dark:hover:border-white/15">
          <CardContent className="flex items-center justify-between pt-5">
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Membres actifs
              </div>
              <div className="mt-1 text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                {activeMembersCount}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Dont {shadowMembersCount} fiche(s) Shadow
              </div>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-600 ring-1 ring-indigo-500/25 dark:text-indigo-300 dark:ring-indigo-400/25">
              <Users className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="transition hover:border-slate-300 dark:hover:border-white/15">
          <CardContent className="flex items-center justify-between pt-5">
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Raids planifiés
              </div>
              <div className="mt-1 text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                {upcomingRaids.length}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Inscriptions & compos en cours
              </div>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 ring-1 ring-emerald-500/25 dark:text-emerald-300 dark:ring-emerald-400/25">
              <Swords className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="transition hover:border-slate-300 dark:hover:border-white/15">
          <CardContent className="flex items-center justify-between pt-5">
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Mes personnages
              </div>
              <div className="mt-1 text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                {myCharacters.length}
              </div>
              <Link
                href="/profile"
                className="mt-1 inline-block text-xs text-sky-600 hover:underline dark:text-sky-300"
              >
                Gérer Main & Rerolls →
              </Link>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 ring-1 ring-sky-500/25 dark:text-sky-300 dark:ring-sky-400/25">
              <UserCheck className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="transition hover:border-slate-300 dark:hover:border-white/15">
          <CardContent className="flex items-center justify-between pt-5">
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Dispos hebdo
              </div>
              <div className="mt-1 text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                {myAvailabilities.length}{" "}
                <span className="text-base font-normal text-slate-500 dark:text-slate-400">
                  / 7j
                </span>
              </div>
              <Link
                href="/profile"
                className="mt-1 inline-block text-xs text-amber-700 hover:underline dark:text-amber-300"
              >
                Modifier ma semaine type →
              </Link>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 ring-1 ring-amber-500/25 dark:text-amber-300 dark:ring-amber-400/25">
              <Calendar className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Grille principale : Prochains raids + Équilibre du roster & Mes dispos */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Prochains raids</CardTitle>
              <CardDescription>
                Cliquez sur un raid pour vous inscrire ou consulter les escouades.
              </CardDescription>
            </div>
            <Link
              href="/raids"
              className="text-xs font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-300 dark:hover:text-indigo-200"
            >
              Tout voir →
            </Link>
          </CardHeader>
          <CardContent>
            {upcomingRaids.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
                Aucun raid planifié pour le moment.
              </div>
            ) : (
              <div className="grid gap-3.5 sm:grid-cols-2">
                {upcomingRaids.map((raid) => {
                  const mySignup = raid.signups.find((s) => s.userId === userId);
                  const availableCount = raid.signups.filter(
                    (s) => s.status === SignupStatus.AVAILABLE
                  ).length;
                  const totalCapacity = raid.groupCount * raid.groupSize;
                  const fillPercent = Math.min(
                    100,
                    Math.round((raid._count.slots / Math.max(1, totalCapacity)) * 100)
                  );

                  return (
                    <Link
                      key={raid.id}
                      href={`/raids/${raid.id}`}
                      className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/75 p-4 transition-all hover:border-indigo-400 hover:bg-white dark:border-white/[0.08] dark:bg-slate-950/60 dark:hover:border-indigo-400/45 dark:hover:bg-slate-900/90"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <Badge className="border-indigo-500/30 bg-indigo-500/15 text-[11px] text-indigo-800 dark:border-indigo-400/30 dark:text-indigo-200">
                            <Clock className="h-3 w-3" />
                            {formatCountdownBadge(raid.scheduledAt)}
                          </Badge>
                          <Badge className="text-[11px]">
                            {RAID_STATUS_LABELS[raid.status]}
                          </Badge>
                        </div>

                        <div className="mt-3 font-semibold text-slate-900 transition-colors group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-300">
                          {raid.title}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {formatRaidDate(raid.scheduledAt)} · {raid.groupCount}×{raid.groupSize} (
                          {totalCapacity} places)
                        </div>
                      </div>

                      <div className="mt-4 space-y-2.5">
                        <div>
                          <div className="mb-1 flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                            <span>Escouades</span>
                            <span className="tabular-nums text-slate-700 dark:text-slate-200">
                              {raid._count.slots}/{totalCapacity} placés
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-400 transition-all"
                              style={{ width: `${fillPercent}%` }}
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-1 text-xs">
                          <span className="text-slate-500 dark:text-slate-400">
                            {availableCount} dispo(s)
                          </span>
                          {mySignup ? (
                            <Badge className="border-emerald-500/35 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300">
                              {SIGNUP_STATUS_LABELS[mySignup.status]}
                            </Badge>
                          ) : (
                            <span className="font-medium text-amber-700 dark:text-amber-300">
                              Répondre →
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6 lg:col-span-4">
          {/* Équilibre des rôles (Mains actifs) */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Shield className="h-4 w-4 text-indigo-600 dark:text-indigo-300" />
                Équilibre du Roster (Mains)
              </CardTitle>
              <CardDescription className="text-xs">
                Répartition des personnages principaux actifs.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-2.5">
              {(Object.values(CombatRole) as CombatRole[]).map((role) => (
                <div
                  key={role}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/90 px-3 py-2.5 dark:border-white/[0.06] dark:bg-slate-950/60"
                >
                  <Badge className={cn("text-[11px]", COMBAT_ROLE_COLORS[role])}>
                    {COMBAT_ROLE_LABELS[role]}
                  </Badge>
                  <span className="text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                    {roleTotals[role]}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Aperçu dispos hebdomadaires */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 text-amber-600 dark:text-amber-300" />
                  Ma semaine type
                </span>
                <Link
                  href="/profile"
                  className="text-xs font-normal text-indigo-600 hover:underline dark:text-indigo-300"
                >
                  Éditer
                </Link>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1.5">
              {DAYS_OF_WEEK.map((day, idx) => {
                const slot = myAvailabilities.find((a) => a.dayOfWeek === idx);
                return (
                  <div
                    key={day}
                    className={cn(
                      "flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs",
                      slot
                        ? "border border-emerald-500/25 bg-emerald-500/10 text-emerald-900 dark:border-emerald-500/20 dark:text-emerald-200"
                        : "bg-slate-100/80 text-slate-500 dark:bg-slate-950/40 dark:text-slate-500"
                    )}
                  >
                    <span className="font-medium">{day}</span>
                    <span className="tabular-nums">
                      {slot ? `${slot.startTime} – ${slot.endTime}` : "Indisponible"}
                    </span>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

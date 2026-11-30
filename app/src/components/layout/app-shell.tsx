"use client";

import { UserRole } from "@/generated/prisma/enums";
import {
  CalendarClock,
  LayoutDashboard,
  LogOut,
  Sliders,
  Sparkles,
  Swords,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { GuildLogo } from "@/components/layout/guild-branding";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/user-avatar";
import { cn, USER_ROLE_COLORS, USER_ROLE_LABELS } from "@/lib/utils";

interface AppShellProps {
  guildName: string;
  guildLogoUrl?: string | null;
  user: {
    id: string;
    name: string;
    role: UserRole;
    image?: string | null;
  };
  isDevMode: boolean;
  children: React.ReactNode;
}

export function AppShell({
  guildName,
  guildLogoUrl,
  user,
  isDevMode,
  children,
}: AppShellProps) {
  const pathname = usePathname();

  const navItems = [
    { href: "/", label: "Tableau de bord", icon: LayoutDashboard },
    { href: "/raids", label: "Raids & Compos", icon: Swords },
    { href: "/roster", label: "Roster Guilde", icon: Users },
    { href: "/profile", label: "Mes Persos & Dispos", icon: CalendarClock },
    ...(user.role === UserRole.ADMIN
      ? [{ href: "/admin", label: "Administration", icon: Sliders }]
      : []),
  ];

  return (
    <div className="flex min-h-screen flex-col text-slate-900 dark:text-slate-100 lg:flex-row">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-slate-200/90 lg:bg-white/85 lg:backdrop-blur-xl dark:lg:border-white/10 dark:lg:bg-slate-950/85">
        <div className="flex h-16 items-center gap-3 border-b border-slate-200/80 px-5 dark:border-white/[0.06]">
          <Link href="/" className="flex min-w-0 items-center gap-3">
            <GuildLogo logoUrl={guildLogoUrl} guildName={guildName} size="md" />
            <div className="min-w-0">
              <div className="truncate text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                {guildName}
              </div>
              <div className="flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-300/90">
                <Sparkles className="h-3 w-3" />
                Aion 2 · GuildTool
              </div>
            </div>
          </Link>
        </div>

        <nav className="flex-1 space-y-1.5 px-3 py-5">
          <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500">
            Commandement
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "group relative flex items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
                  isActive
                    ? "bg-gradient-to-r from-indigo-500/15 to-violet-500/10 text-indigo-950 ring-1 ring-inset ring-indigo-500/25 shadow-sm dark:from-indigo-500/20 dark:to-violet-500/10 dark:text-white dark:ring-indigo-400/30"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.05] dark:hover:text-slate-100"
                )}
              >
                {isActive && (
                  <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-indigo-500 dark:bg-indigo-400" />
                )}
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0 transition-colors",
                    isActive
                      ? "text-indigo-600 dark:text-indigo-300"
                      : "text-slate-400 group-hover:text-slate-700 dark:text-slate-500 dark:group-hover:text-slate-300"
                  )}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="space-y-2.5 border-t border-slate-200/80 p-4 dark:border-white/[0.06]">
          {isDevMode && (
            <div className="flex items-center justify-center rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
              Mode Dev Local actif
            </div>
          )}

          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/90 p-2.5 dark:border-white/[0.07] dark:bg-white/[0.03]">
            <UserAvatar name={user.name} image={user.image} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                {user.name}
              </div>
              <Badge className={cn("mt-0.5 text-[10px]", USER_ROLE_COLORS[user.role])}>
                {USER_ROLE_LABELS[user.role]}
              </Badge>
            </div>
          </div>

          <ThemeToggle />

          <Button
            variant="outline"
            size="sm"
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="w-full justify-center"
          >
            <LogOut className="h-3.5 w-3.5" />
            Déconnexion
          </Button>
        </div>
      </aside>

      {/* Header Mobile & Tablette */}
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/85 backdrop-blur-xl dark:border-white/[0.08] dark:bg-slate-950/85 lg:hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <Link href="/" className="flex min-w-0 items-center gap-2.5">
            <GuildLogo logoUrl={guildLogoUrl} guildName={guildName} size="sm" />
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-slate-900 dark:text-white">
                {guildName}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                GuildTool · Aion 2
              </div>
            </div>
          </Link>

          <div className="flex shrink-0 items-center gap-2">
            {isDevMode && (
              <Badge className="border-amber-500/35 bg-amber-500/10 text-[10px] text-amber-800 dark:text-amber-300">
                Dev
              </Badge>
            )}
            <Badge className={cn("text-[10px]", USER_ROLE_COLORS[user.role])}>
              {USER_ROLE_LABELS[user.role]}
            </Badge>
            <ThemeToggle compact />
            <Button
              variant="outline"
              size="sm"
              onClick={() => signOut({ callbackUrl: "/login" })}
              title="Se déconnecter"
            >
              <LogOut className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        <nav className="flex gap-1.5 overflow-x-auto border-t border-slate-200/80 px-4 py-2 dark:border-white/[0.06]">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium",
                  isActive
                    ? "bg-indigo-500/15 text-indigo-800 ring-1 ring-indigo-500/30 dark:bg-indigo-500/20 dark:text-indigo-200 dark:ring-indigo-400/30"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.05] dark:hover:text-slate-200"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>

      {/* Contenu principal */}
      <div className="flex-1">
        <main className="mx-auto max-w-6xl px-4 py-7 sm:px-8">{children}</main>
      </div>
    </div>
  );
}

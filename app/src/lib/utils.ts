import {
  CombatRole,
  MemberStatus,
  RaidRecurrence,
  RaidStatus,
  SignupStatus,
  UserRole,
} from "@/generated/prisma/enums";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const DAYS_OF_WEEK = [
  "Lundi",
  "Mardi",
  "Mercredi",
  "Jeudi",
  "Vendredi",
  "Samedi",
  "Dimanche",
] as const;

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: "Chef de guilde",
  RAID_LEADER: "Chef de groupe",
  MEMBER: "Membre",
  PENDING: "En attente",
};

export const USER_ROLE_COLORS: Record<UserRole, string> = {
  ADMIN:
    "bg-amber-500/15 text-amber-800 border-amber-500/35 dark:text-amber-300 dark:border-amber-500/30",
  RAID_LEADER:
    "bg-indigo-500/15 text-indigo-800 border-indigo-500/35 dark:text-indigo-300 dark:border-indigo-500/30",
  MEMBER:
    "bg-emerald-500/15 text-emerald-800 border-emerald-500/35 dark:text-emerald-300 dark:border-emerald-500/30",
  PENDING:
    "bg-zinc-500/15 text-zinc-700 border-zinc-400/40 dark:text-zinc-300 dark:border-zinc-500/30",
};

export const MEMBER_STATUS_LABELS: Record<MemberStatus, string> = {
  ACTIVE: "Actif",
  PAUSED: "En pause",
  INACTIVE: "Inactif",
};

export const COMBAT_ROLE_LABELS: Record<CombatRole, string> = {
  TANK: "Tank",
  HEAL: "Heal",
  DPS: "DPS",
  SUPPORT: "Support",
};

export const COMBAT_ROLE_COLORS: Record<CombatRole, string> = {
  TANK: "bg-sky-500/15 text-sky-800 border-sky-500/35 dark:text-sky-300 dark:border-sky-500/30",
  HEAL:
    "bg-emerald-500/15 text-emerald-800 border-emerald-500/35 dark:text-emerald-300 dark:border-emerald-500/30",
  DPS: "bg-rose-500/15 text-rose-800 border-rose-500/35 dark:text-rose-300 dark:border-rose-500/30",
  SUPPORT:
    "bg-amber-500/15 text-amber-800 border-amber-500/35 dark:text-amber-300 dark:border-amber-500/30",
};

export const RAID_STATUS_LABELS: Record<RaidStatus, string> = {
  DRAFT: "Brouillon",
  OPEN: "Inscriptions ouvertes",
  PUBLISHED: "Compo publiée",
  ARCHIVED: "Archivé",
};

export const RAID_RECURRENCE_LABELS: Record<RaidRecurrence, string> = {
  NONE: "Ponctuel",
  WEEKLY: "Chaque semaine",
  BIWEEKLY: "Toutes les 2 sem.",
};

export const SIGNUP_STATUS_LABELS: Record<SignupStatus, string> = {
  AVAILABLE: "Dispo",
  MAYBE: "Peut-être",
  UNAVAILABLE: "Absent",
};

export const SIGNUP_STATUS_COLORS: Record<SignupStatus, string> = {
  AVAILABLE:
    "bg-emerald-500/15 text-emerald-800 border-emerald-500/35 dark:text-emerald-300 dark:border-emerald-500/30",
  MAYBE:
    "bg-amber-500/15 text-amber-800 border-amber-500/35 dark:text-amber-300 dark:border-amber-500/30",
  UNAVAILABLE:
    "bg-rose-500/15 text-rose-800 border-rose-500/35 dark:text-rose-300 dark:border-rose-500/30",
};

/**
 * Convertit JS Date.getDay() (0=Dimanche..6=Samedi) vers notre index 0=Lundi..6=Dimanche.
 */
export function toFrenchWeekdayIndex(date: Date): number {
  const jsDay = date.getDay();
  return jsDay === 0 ? 6 : jsDay - 1;
}

export function formatRaidDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function computeAverageCombatPower(
  values: Array<number | null | undefined>
): { avg: number | null; count: number } {
  const valid = values.filter((v): v is number => typeof v === "number" && v > 0);
  if (valid.length === 0) return { avg: null, count: 0 };
  const sum = valid.reduce((acc, n) => acc + n, 0);
  return { avg: Math.round(sum / valid.length), count: valid.length };
}

export function formatCombatPower(value: number): string {
  return new Intl.NumberFormat("fr-FR").format(value);
}

function normalizeCharacterLinkParts(params: {
  name: string;
  region?: string | null;
  serverName?: string | null;
}): { region: string; server: string; name: string } | null {
  const region = params.region?.trim().toLowerCase();
  const server = params.serverName
    ?.trim()
    .toLowerCase()
    .replace(/\s+/g, "-");
  const name = params.name.trim();
  if (!region || !server || !name) return null;
  return { region, server, name };
}

export function buildKiskCharacterUrl(params: {
  name: string;
  region?: string | null;
  serverName?: string | null;
}): string | null {
  const parts = normalizeCharacterLinkParts(params);
  if (!parts) return null;
  return `https://kisk.app/c/${encodeURIComponent(parts.region)}/${encodeURIComponent(parts.server)}/${encodeURIComponent(parts.name)}`;
}

export function buildShugoCharacterUrl(params: {
  name: string;
  region?: string | null;
  serverName?: string | null;
}): string | null {
  const parts = normalizeCharacterLinkParts(params);
  if (!parts) return null;
  return `https://shugo.gg/fr/character/global/${encodeURIComponent(`${parts.region}-${parts.server}`)}/${encodeURIComponent(parts.name)}`;
}

export async function readApiJson<T = Record<string, unknown>>(
  res: Response
): Promise<T | null> {
  const text = await res.text();
  if (!text.trim()) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

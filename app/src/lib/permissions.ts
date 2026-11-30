import { UserRole } from "@/generated/prisma/enums";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

export function isAdmin(role?: UserRole | null): boolean {
  return role === UserRole.ADMIN;
}

export function canManageRaids(role?: UserRole | null): boolean {
  return role === UserRole.ADMIN || role === UserRole.RAID_LEADER;
}

export function isApprovedMember(role?: UserRole | null): boolean {
  return role === UserRole.ADMIN || role === UserRole.RAID_LEADER || role === UserRole.MEMBER;
}

export async function requireApiSession(options?: {
  minRole?: "MEMBER" | "RAID_LEADER" | "ADMIN";
}) {
  const session = await auth();
  if (!session?.user?.id) {
    return {
      session: null,
      errorResponse: NextResponse.json({ error: "Non authentifié" }, { status: 401 }),
    };
  }

  const role = session.user.role;
  const minRole = options?.minRole ?? "MEMBER";

  if (!isApprovedMember(role)) {
    return {
      session: null,
      errorResponse: NextResponse.json(
        { error: "Compte en attente de validation par un officier" },
        { status: 403 }
      ),
    };
  }

  if (minRole === "RAID_LEADER" && !canManageRaids(role)) {
    return {
      session: null,
      errorResponse: NextResponse.json(
        { error: "Accès réservé aux chefs de groupe et admins" },
        { status: 403 }
      ),
    };
  }

  if (minRole === "ADMIN" && !isAdmin(role)) {
    return {
      session: null,
      errorResponse: NextResponse.json(
        { error: "Accès réservé au chef de guilde (Admin)" },
        { status: 403 }
      ),
    };
  }

  return { session, errorResponse: null };
}

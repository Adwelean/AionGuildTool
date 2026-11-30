import { UserRole } from "@/generated/prisma/enums";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireApiSession } from "@/lib/permissions";
import { claimShadowSchema } from "@/lib/validators/schemas";

/**
 * Permet à un officier de fusionner un compte nouvellement connecté (PENDING)
 * avec une fiche Shadow Roster existante.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiSession({ minRole: "RAID_LEADER" });
  if (errorResponse) return errorResponse;

  const { id: pendingUserId } = await context.params;
  const body = await request.json();
  const parsed = claimShadowSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Données invalides" }, { status: 400 });
  }

  const { shadowUserId } = parsed.data;
  if (pendingUserId === shadowUserId) {
    return NextResponse.json({ error: "Identifiants identiques" }, { status: 400 });
  }

  const [pendingUser, shadowUser] = await Promise.all([
    prisma.user.findUnique({ where: { id: pendingUserId } }),
    prisma.user.findUnique({ where: { id: shadowUserId } }),
  ]);

  if (!pendingUser || !shadowUser) {
    return NextResponse.json({ error: "Utilisateur introuvable" }, { status: 404 });
  }

  if (!shadowUser.isShadow || shadowUser.discordId) {
    return NextResponse.json(
      { error: "La fiche cible n'est pas une fiche Shadow disponible" },
      { status: 400 }
    );
  }

  const merged = await prisma.$transaction(async (tx) => {
    const discordId = pendingUser.discordId;
    const discordUsername = pendingUser.discordUsername ?? shadowUser.discordUsername;
    const avatarUrl = pendingUser.avatarUrl ?? shadowUser.avatarUrl;

    await tx.user.delete({ where: { id: pendingUser.id } });

    return tx.user.update({
      where: { id: shadowUser.id },
      data: {
        discordId,
        discordUsername,
        avatarUrl,
        isShadow: false,
        role: shadowUser.role === UserRole.PENDING ? UserRole.MEMBER : shadowUser.role,
      },
      include: {
        characters: { include: { gameClass: true } },
        weeklyAvailabilities: true,
      },
    });
  });

  return NextResponse.json({ member: merged });
}

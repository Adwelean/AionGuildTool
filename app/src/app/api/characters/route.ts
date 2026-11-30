import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { canManageRaids, requireApiSession } from "@/lib/permissions";
import { characterSchema, formatZodError } from "@/lib/validators/schemas";

export async function POST(request: Request) {
  const { session, errorResponse } = await requireApiSession({ minRole: "MEMBER" });
  if (errorResponse || !session) return errorResponse;

  const body = await request.json();
  const parsed = characterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Données invalides", details: formatZodError(parsed.error) },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const targetUserId = data.userId ?? session.user.id;
  if (targetUserId !== session.user.id && !canManageRaids(session.user.role)) {
    return NextResponse.json(
      { error: "Vous ne pouvez créer des personnages que pour votre compte" },
      { status: 403 }
    );
  }

  const character = await prisma.$transaction(async (tx) => {
    if (data.isMain) {
      await tx.character.updateMany({
        where: { userId: targetUserId },
        data: { isMain: false },
      });
    }

    return tx.character.create({
      data: {
        userId: targetUserId,
        name: data.name,
        avatarUrl: data.avatarUrl ?? null,
        region: data.region ?? null,
        serverName: data.serverName ?? null,
        gameClassId: data.gameClassId,
        primaryRole: data.primaryRole,
        secondaryRole: data.secondaryRole ?? null,
        isMain: data.isMain,
        gearScore: data.gearScore ?? null,
        combatPower: data.combatPower ?? null,
        notes: data.notes ?? null,
      },
      include: { gameClass: true },
    });
  });

  return NextResponse.json({ character }, { status: 201 });
}

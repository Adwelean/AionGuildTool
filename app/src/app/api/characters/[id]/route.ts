import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { canManageRaids, requireApiSession } from "@/lib/permissions";
import { characterSchema, formatZodError } from "@/lib/validators/schemas";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireApiSession({ minRole: "MEMBER" });
  if (errorResponse || !session) return errorResponse;

  const { id } = await context.params;
  const existing = await prisma.character.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Personnage introuvable" }, { status: 404 });
  }

  if (existing.userId !== session.user.id && !canManageRaids(session.user.role)) {
    return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = characterSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Données invalides", details: formatZodError(parsed.error) },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const updated = await prisma.$transaction(async (tx) => {
    if (data.isMain) {
      await tx.character.updateMany({
        where: { userId: existing.userId, NOT: { id } },
        data: { isMain: false },
      });
    }

    return tx.character.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.avatarUrl !== undefined ? { avatarUrl: data.avatarUrl } : {}),
        ...(data.region !== undefined ? { region: data.region } : {}),
        ...(data.serverName !== undefined ? { serverName: data.serverName } : {}),
        ...(data.gameClassId !== undefined ? { gameClassId: data.gameClassId } : {}),
        ...(data.primaryRole !== undefined ? { primaryRole: data.primaryRole } : {}),
        ...(data.secondaryRole !== undefined ? { secondaryRole: data.secondaryRole } : {}),
        ...(data.isMain !== undefined ? { isMain: data.isMain } : {}),
        ...(data.gearScore !== undefined ? { gearScore: data.gearScore } : {}),
        ...(data.combatPower !== undefined ? { combatPower: data.combatPower } : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
      },
      include: { gameClass: true },
    });
  });

  return NextResponse.json({ character: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireApiSession({ minRole: "MEMBER" });
  if (errorResponse || !session) return errorResponse;

  const { id } = await context.params;
  const existing = await prisma.character.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Personnage introuvable" }, { status: 404 });
  }

  if (existing.userId !== session.user.id && !canManageRaids(session.user.role)) {
    return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
  }

  await prisma.character.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireApiSession } from "@/lib/permissions";
import { gameClassSchema } from "@/lib/validators/schemas";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiSession({ minRole: "ADMIN" });
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const body = await request.json();
  const parsed = gameClassSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Données invalides" }, { status: 400 });
  }

  const gameClass = await prisma.gameClass.update({
    where: { id },
    data: parsed.data,
  });
  return NextResponse.json({ gameClass });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiSession({ minRole: "ADMIN" });
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const usedCount = await prisma.character.count({ where: { gameClassId: id } });
  if (usedCount > 0) {
    return NextResponse.json(
      { error: "Impossible de supprimer une classe utilisée par des personnages" },
      { status: 409 }
    );
  }

  await prisma.gameClass.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

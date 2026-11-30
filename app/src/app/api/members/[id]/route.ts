import { UserRole } from "@/generated/prisma/enums";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isAdmin, requireApiSession } from "@/lib/permissions";
import { formatZodError, updateMemberSchema } from "@/lib/validators/schemas";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireApiSession({ minRole: "RAID_LEADER" });
  if (errorResponse || !session) return errorResponse;

  const { id } = await context.params;
  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) {
    return NextResponse.json({ error: "Membre introuvable" }, { status: 404 });
  }

  const body = await request.json();
  const parsed = updateMemberSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Données invalides", details: formatZodError(parsed.error) },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const callerIsAdmin = isAdmin(session.user.role);

  if (data.role !== undefined && data.role !== target.role) {
    if (!callerIsAdmin) {
      // Un RAID_LEADER peut valider un PENDING en MEMBER, mais pas gérer ADMIN / RAID_LEADER
      const allowedPromotion =
        target.role === UserRole.PENDING && data.role === UserRole.MEMBER;
      if (!allowedPromotion) {
        return NextResponse.json(
          { error: "Seul le chef de guilde peut modifier les rôles d'officiers/admins" },
          { status: 403 }
        );
      }
    }
    if (target.id === session.user.id && data.role !== UserRole.ADMIN) {
      return NextResponse.json(
        { error: "Vous ne pouvez pas retirer votre propre rôle Admin" },
        { status: 400 }
      );
    }
  }

  if (data.discordUsername) {
    const conflict = await prisma.user.findFirst({
      where: {
        discordUsername: data.discordUsername,
        NOT: { id },
      },
    });
    if (conflict) {
      return NextResponse.json(
        { error: "Ce pseudo Discord est déjà associé à un autre membre" },
        { status: 409 }
      );
    }
  }

  const updated = await prisma.user.update({
    where: { id },
    data: {
      ...(data.displayName !== undefined ? { displayName: data.displayName } : {}),
      ...(data.discordUsername !== undefined
        ? { discordUsername: data.discordUsername }
        : {}),
      ...(data.role !== undefined ? { role: data.role } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
      ...(data.notes !== undefined ? { notes: data.notes } : {}),
    },
    include: {
      characters: {
        orderBy: [{ isMain: "desc" }, { name: "asc" }],
        include: { gameClass: true },
      },
      weeklyAvailabilities: {
        orderBy: { dayOfWeek: "asc" },
      },
    },
  });

  return NextResponse.json({ member: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireApiSession({ minRole: "RAID_LEADER" });
  if (errorResponse || !session) return errorResponse;

  const { id } = await context.params;
  if (id === session.user.id) {
    return NextResponse.json(
      { error: "Vous ne pouvez pas supprimer votre propre compte" },
      { status: 400 }
    );
  }

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) {
    return NextResponse.json({ error: "Membre introuvable" }, { status: 404 });
  }

  if (!target.isShadow && !isAdmin(session.user.role)) {
    return NextResponse.json(
      { error: "Seul le chef de guilde peut supprimer un compte connecté" },
      { status: 403 }
    );
  }

  if (target.role === UserRole.ADMIN && !isAdmin(session.user.role)) {
    return NextResponse.json({ error: "Action interdite" }, { status: 403 });
  }

  await prisma.user.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

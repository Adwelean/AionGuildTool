import { UserRole } from "@/generated/prisma/enums";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isAdmin, requireApiSession } from "@/lib/permissions";
import { createShadowMemberSchema, formatZodError } from "@/lib/validators/schemas";

export const dynamic = "force-dynamic";

export async function GET() {
  const { errorResponse } = await requireApiSession({ minRole: "MEMBER" });
  if (errorResponse) return errorResponse;

  const members = await prisma.user.findMany({
    orderBy: [{ isShadow: "asc" }, { role: "asc" }, { displayName: "asc" }],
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

  return NextResponse.json({ members });
}

export async function POST(request: Request) {
  const { session, errorResponse } = await requireApiSession({ minRole: "RAID_LEADER" });
  if (errorResponse || !session) return errorResponse;

  const body = await request.json();
  const parsed = createShadowMemberSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Données invalides", details: formatZodError(parsed.error) },
      { status: 400 }
    );
  }

  const data = parsed.data;
  if (data.role === UserRole.ADMIN && !isAdmin(session.user.role)) {
    return NextResponse.json(
      { error: "Seul un chef de guilde peut attribuer le rôle Admin" },
      { status: 403 }
    );
  }

  if (data.discordUsername) {
    const existing = await prisma.user.findUnique({
      where: { discordUsername: data.discordUsername },
    });
    if (existing) {
      return NextResponse.json(
        { error: "Un membre avec ce pseudo Discord existe déjà" },
        { status: 409 }
      );
    }
  }

  const created = await prisma.user.create({
    data: {
      displayName: data.displayName,
      discordUsername: data.discordUsername ?? null,
      role: data.role === UserRole.PENDING ? UserRole.MEMBER : data.role,
      status: data.status,
      isShadow: true,
      notes: data.notes ?? null,
      ...(data.character
        ? {
            characters: {
              create: {
                name: data.character.name,
                avatarUrl: data.character.avatarUrl ?? null,
                region: data.character.region ?? null,
                serverName: data.character.serverName ?? null,
                gameClassId: data.character.gameClassId,
                primaryRole: data.character.primaryRole,
                secondaryRole: data.character.secondaryRole ?? null,
                gearScore: data.character.gearScore ?? null,
                combatPower: data.character.combatPower ?? null,
                isMain: true,
              },
            },
          }
        : {}),
    },
    include: {
      characters: { include: { gameClass: true } },
      weeklyAvailabilities: true,
    },
  });

  return NextResponse.json({ member: created }, { status: 201 });
}

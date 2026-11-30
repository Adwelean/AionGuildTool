import { RaidStatus } from "@/generated/prisma/enums";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { syncExistingRaidDiscordMessage } from "@/lib/discord-bot";
import { canManageRaids, requireApiSession } from "@/lib/permissions";
import { formatZodError, raidSignupSchema } from "@/lib/validators/schemas";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireApiSession({ minRole: "MEMBER" });
  if (errorResponse || !session) return errorResponse;

  const { id: raidId } = await context.params;
  const raid = await prisma.raid.findUnique({ where: { id: raidId } });
  if (!raid) {
    return NextResponse.json({ error: "Raid introuvable" }, { status: 404 });
  }

  if (raid.status === RaidStatus.ARCHIVED && !canManageRaids(session.user.role)) {
    return NextResponse.json({ error: "Ce raid est archivé" }, { status: 400 });
  }

  const body = await request.json();
  const targetUserId =
    typeof body?.userId === "string" && body.userId ? body.userId : session.user.id;

  if (targetUserId !== session.user.id && !canManageRaids(session.user.role)) {
    return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
  }

  const parsed = raidSignupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Données invalides", details: formatZodError(parsed.error) },
      { status: 400 }
    );
  }

  const signup = await prisma.raidSignup.upsert({
    where: {
      raidId_userId: {
        raidId,
        userId: targetUserId,
      },
    },
    update: {
      status: parsed.data.status,
      characterId: parsed.data.characterId ?? null,
      comment: parsed.data.comment ?? null,
    },
    create: {
      raidId,
      userId: targetUserId,
      status: parsed.data.status,
      characterId: parsed.data.characterId ?? null,
      comment: parsed.data.comment ?? null,
    },
    include: {
      user: { select: { id: true, displayName: true, avatarUrl: true, isShadow: true } },
      character: { include: { gameClass: true } },
    },
  });

  await syncExistingRaidDiscordMessage(raidId);

  return NextResponse.json({ signup });
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { canManageRaids, requireApiSession } from "@/lib/permissions";
import { formatZodError, weeklyAvailabilitySchema } from "@/lib/validators/schemas";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { session, errorResponse } = await requireApiSession({ minRole: "MEMBER" });
  if (errorResponse || !session) return errorResponse;

  const { searchParams } = new URL(request.url);
  const requestedUserId = searchParams.get("userId");
  const targetUserId = requestedUserId ?? session.user.id;

  if (targetUserId !== session.user.id && !canManageRaids(session.user.role)) {
    return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
  }

  const slots = await prisma.weeklyAvailability.findMany({
    where: { userId: targetUserId },
    orderBy: { dayOfWeek: "asc" },
  });

  return NextResponse.json({ slots });
}

export async function PUT(request: Request) {
  const { session, errorResponse } = await requireApiSession({ minRole: "MEMBER" });
  if (errorResponse || !session) return errorResponse;

  const body = await request.json();
  const targetUserId =
    typeof body?.userId === "string" && body.userId ? body.userId : session.user.id;

  if (targetUserId !== session.user.id && !canManageRaids(session.user.role)) {
    return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
  }

  const parsed = weeklyAvailabilitySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Données invalides", details: formatZodError(parsed.error) },
      { status: 400 }
    );
  }

  const uniqueDays = new Set(parsed.data.slots.map((s) => s.dayOfWeek));
  if (uniqueDays.size !== parsed.data.slots.length) {
    return NextResponse.json(
      { error: "Un seul créneau par jour est autorisé" },
      { status: 400 }
    );
  }

  const slots = await prisma.$transaction(async (tx) => {
    await tx.weeklyAvailability.deleteMany({ where: { userId: targetUserId } });
    if (parsed.data.slots.length > 0) {
      await tx.weeklyAvailability.createMany({
        data: parsed.data.slots.map((s) => ({
          userId: targetUserId,
          dayOfWeek: s.dayOfWeek,
          startTime: s.startTime,
          endTime: s.endTime,
          note: s.note ?? null,
        })),
      });
    }
    return tx.weeklyAvailability.findMany({
      where: { userId: targetUserId },
      orderBy: { dayOfWeek: "asc" },
    });
  });

  return NextResponse.json({ slots });
}

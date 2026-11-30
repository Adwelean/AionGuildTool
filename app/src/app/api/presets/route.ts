import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireApiSession } from "@/lib/permissions";
import { PRESET_INCLUDE } from "@/lib/presets";
import { compositionPresetSchema, formatZodError } from "@/lib/validators/schemas";

export const dynamic = "force-dynamic";

export async function GET() {
  const { errorResponse } = await requireApiSession({ minRole: "MEMBER" });
  if (errorResponse) return errorResponse;

  const presets = await prisma.compositionPreset.findMany({
    orderBy: [{ scope: "asc" }, { updatedAt: "desc" }, { name: "asc" }],
    include: PRESET_INCLUDE,
  });

  return NextResponse.json({ presets });
}

export async function POST(request: Request) {
  const { session, errorResponse } = await requireApiSession({ minRole: "RAID_LEADER" });
  if (errorResponse || !session) return errorResponse;

  const body = await request.json();
  const parsed = compositionPresetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Données de preset invalides", details: formatZodError(parsed.error) },
      { status: 400 }
    );
  }

  const { name, scope, groupCount, groupSize, slots } = parsed.data;
  const seenChars = new Set<string>();
  const seenPositions = new Set<string>();

  for (const s of slots) {
    if (s.groupIndex >= groupCount || s.slotIndex >= groupSize) {
      return NextResponse.json(
        { error: "Position hors limites dans le preset" },
        { status: 400 }
      );
    }
    const pos = `${s.groupIndex}:${s.slotIndex}`;
    if (seenChars.has(s.characterId) || seenPositions.has(pos)) {
      return NextResponse.json(
        { error: "Doublon de personnage ou de place dans le preset" },
        { status: 400 }
      );
    }
    seenChars.add(s.characterId);
    seenPositions.add(pos);
  }

  const preset = await prisma.compositionPreset.create({
    data: {
      name,
      scope,
      groupCount,
      groupSize,
      createdById: session.user.id,
      slots: {
        create: slots.map((s) => ({
          groupIndex: s.groupIndex,
          slotIndex: s.slotIndex,
          characterId: s.characterId,
          roleOverride: s.roleOverride ?? null,
        })),
      },
    },
    include: PRESET_INCLUDE,
  });

  return NextResponse.json({ preset }, { status: 201 });
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireApiSession } from "@/lib/permissions";
import { PRESET_INCLUDE, validatePresetSlots } from "@/lib/presets";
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide" }, { status: 400 });
  }

  const parsed = compositionPresetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Données de groupe invalides", details: formatZodError(parsed.error) },
      { status: 400 }
    );
  }

  const { name, scope, groupCount, groupSize, slots } = parsed.data;
  const validationError = validatePresetSlots({ slots, groupCount, groupSize });
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 });
  }

  try {
    const charIds = Array.from(new Set(slots.map((s) => s.characterId)));
    const [author, existingChars] = await Promise.all([
      prisma.user.findUnique({
        where: { id: session.user.id },
        select: { id: true },
      }),
      prisma.character.findMany({
        where: { id: { in: charIds } },
        select: { id: true },
      }),
    ]);

    if (!author) {
      return NextResponse.json(
        { error: "Session expirée ou compte introuvable. Veuillez vous reconnecter." },
        { status: 401 }
      );
    }

    if (existingChars.length !== charIds.length) {
      return NextResponse.json(
        { error: "Un ou plusieurs personnages sélectionnés sont introuvables" },
        { status: 400 }
      );
    }

    const preset = await prisma.compositionPreset.create({
      data: {
        name,
        scope,
        groupCount,
        groupSize,
        createdById: author.id,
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
  } catch (err) {
    console.error("[POST /api/presets]", err);
    return NextResponse.json(
      { error: "Erreur serveur lors de la création du groupe" },
      { status: 500 }
    );
  }
}

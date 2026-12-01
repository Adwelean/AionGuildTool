import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireApiSession } from "@/lib/permissions";
import { PRESET_INCLUDE, validatePresetSlots } from "@/lib/presets";
import { compositionPresetSchema, formatZodError } from "@/lib/validators/schemas";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiSession({ minRole: "RAID_LEADER" });
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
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
    const existing = await prisma.compositionPreset.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Groupe introuvable" }, { status: 404 });
    }

    const charIds = Array.from(new Set(slots.map((s) => s.characterId)));
    const existingChars = await prisma.character.findMany({
      where: { id: { in: charIds } },
      select: { id: true },
    });
    if (existingChars.length !== charIds.length) {
      return NextResponse.json(
        { error: "Un ou plusieurs personnages sélectionnés sont introuvables" },
        { status: 400 }
      );
    }

    const preset = await prisma.$transaction(async (tx) => {
      await tx.compositionPresetSlot.deleteMany({ where: { presetId: id } });
      return tx.compositionPreset.update({
        where: { id },
        data: {
          name,
          scope,
          groupCount,
          groupSize,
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
    });

    return NextResponse.json({ preset });
  } catch (err) {
    console.error("[PATCH /api/presets/[id]]", err);
    return NextResponse.json(
      { error: "Erreur serveur lors de la mise à jour du groupe" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiSession({ minRole: "RAID_LEADER" });
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const existing = await prisma.compositionPreset.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Groupe introuvable" }, { status: 404 });
  }

  await prisma.compositionPreset.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiSession } from "@/lib/permissions";
import { createNextOccurrenceForRaid } from "@/lib/raid-recurrence";

export const dynamic = "force-dynamic";

const nextOccurrenceBodySchema = z
  .object({
    archiveCurrent: z.boolean().optional(),
    resultNote: z.string().trim().max(500).nullable().optional(),
    stopSeries: z.boolean().optional(),
  })
  .optional();

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireApiSession({ minRole: "RAID_LEADER" });
  if (errorResponse || !session) return errorResponse;

  const { id } = await context.params;
  let body: unknown = undefined;
  try {
    const raw = await request.text();
    if (raw.trim()) body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide" }, { status: 400 });
  }

  const parsed = nextOccurrenceBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Paramètres invalides" }, { status: 400 });
  }

  const nextRaid = await createNextOccurrenceForRaid(id, {
    archiveSource: parsed.data?.archiveCurrent,
    resultNote: parsed.data?.resultNote,
    stopSourceRecurrence: parsed.data?.stopSeries,
    createdByIdOverride: session.user.id,
  });

  if (!nextRaid) {
    return NextResponse.json({ error: "Raid source introuvable" }, { status: 404 });
  }

  return NextResponse.json({ raid: nextRaid }, { status: 201 });
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireApiSession } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiSession({ minRole: "RAID_LEADER" });
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  await prisma.compositionPreset.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

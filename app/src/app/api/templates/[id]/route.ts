import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireApiSession } from "@/lib/permissions";
import { raidTemplateSchema } from "@/lib/validators/schemas";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiSession({ minRole: "ADMIN" });
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const body = await request.json();
  const parsed = raidTemplateSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Données invalides" }, { status: 400 });
  }

  const template = await prisma.raidTemplate.update({
    where: { id },
    data: parsed.data,
  });
  return NextResponse.json({ template });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiSession({ minRole: "ADMIN" });
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  await prisma.raidTemplate.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

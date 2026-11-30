import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireApiSession } from "@/lib/permissions";
import { formatZodError, raidTemplateSchema } from "@/lib/validators/schemas";

export const dynamic = "force-dynamic";

export async function GET() {
  const { errorResponse } = await requireApiSession({ minRole: "MEMBER" });
  if (errorResponse) return errorResponse;

  const templates = await prisma.raidTemplate.findMany({
    orderBy: [{ groupCount: "asc" }, { groupSize: "asc" }, { name: "asc" }],
  });
  return NextResponse.json({ templates });
}

export async function POST(request: Request) {
  const { errorResponse } = await requireApiSession({ minRole: "ADMIN" });
  if (errorResponse) return errorResponse;

  const body = await request.json();
  const parsed = raidTemplateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Données invalides", details: formatZodError(parsed.error) },
      { status: 400 }
    );
  }

  const template = await prisma.raidTemplate.create({ data: parsed.data });
  return NextResponse.json({ template }, { status: 201 });
}

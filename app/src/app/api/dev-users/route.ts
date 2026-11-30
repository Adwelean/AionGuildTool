import { NextResponse } from "next/server";
import { isDevAuthEnabled } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isDevAuthEnabled()) {
    return NextResponse.json({ error: "Not available" }, { status: 404 });
  }

  const users = await prisma.user.findMany({
    where: { isShadow: false },
    orderBy: [{ role: "asc" }, { displayName: "asc" }],
    select: {
      id: true,
      displayName: true,
      discordUsername: true,
      role: true,
    },
  });

  return NextResponse.json({ users });
}

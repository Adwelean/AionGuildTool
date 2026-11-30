import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireApiSession } from "@/lib/permissions";
import { formatZodError, guildAnnouncementSchema } from "@/lib/validators/schemas";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request) {
  const { errorResponse } = await requireApiSession({ minRole: "ADMIN" });
  if (errorResponse) return errorResponse;

  const body = await request.json();
  const parsed = guildAnnouncementSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Données invalides", details: formatZodError(parsed.error) },
      { status: 400 }
    );
  }

  const { announcementTitle, announcementBody, announcementVariant } = parsed.data;
  const hasContent = Boolean(announcementTitle || announcementBody);

  const payload = {
    announcementTitle: hasContent ? announcementTitle : null,
    announcementBody: hasContent ? announcementBody : null,
    announcementVariant,
    announcementUpdatedAt: hasContent ? new Date() : null,
  };

  const settings = await prisma.guildSettings.upsert({
    where: { id: "default" },
    update: payload,
    create: {
      id: "default",
      guildName: "Guilde Aion 2",
      ...payload,
    },
  });

  return NextResponse.json({ settings });
}

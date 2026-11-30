import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireApiSession } from "@/lib/permissions";
import { formatZodError, guildSettingsSchema } from "@/lib/validators/schemas";

export const dynamic = "force-dynamic";

export async function GET() {
  const { errorResponse } = await requireApiSession({ minRole: "ADMIN" });
  if (errorResponse) return errorResponse;

  const settings = await prisma.guildSettings.upsert({
    where: { id: "default" },
    update: {},
    create: { id: "default", guildName: "Guilde Aion 2" },
  });

  return NextResponse.json({ settings });
}

export async function PATCH(request: Request) {
  const { errorResponse } = await requireApiSession({ minRole: "ADMIN" });
  if (errorResponse) return errorResponse;

  const body = await request.json();
  const parsed = guildSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Données invalides", details: formatZodError(parsed.error) },
      { status: 400 }
    );
  }

  const {
    announcementTitle,
    announcementBody,
    announcementVariant,
    ...generalData
  } = parsed.data;

  const existing = await prisma.guildSettings.findUnique({ where: { id: "default" } });
  const announcementChanged =
    (announcementTitle !== undefined && announcementTitle !== existing?.announcementTitle) ||
    (announcementBody !== undefined && announcementBody !== existing?.announcementBody) ||
    (announcementVariant !== undefined && announcementVariant !== existing?.announcementVariant);

  const hasAnnouncementContent = Boolean(
    (announcementTitle !== undefined ? announcementTitle : existing?.announcementTitle) ||
      (announcementBody !== undefined ? announcementBody : existing?.announcementBody)
  );

  const announcementPatch =
    announcementTitle !== undefined ||
    announcementBody !== undefined ||
    announcementVariant !== undefined
      ? {
          announcementTitle:
            announcementTitle !== undefined ? announcementTitle : existing?.announcementTitle ?? null,
          announcementBody:
            announcementBody !== undefined ? announcementBody : existing?.announcementBody ?? null,
          announcementVariant:
            announcementVariant ?? existing?.announcementVariant ?? "INFO",
          ...(announcementChanged
            ? { announcementUpdatedAt: hasAnnouncementContent ? new Date() : null }
            : {}),
        }
      : {};

  const settings = await prisma.guildSettings.upsert({
    where: { id: "default" },
    update: { ...generalData, ...announcementPatch },
    create: { id: "default", ...generalData, ...announcementPatch },
  });

  return NextResponse.json({ settings });
}

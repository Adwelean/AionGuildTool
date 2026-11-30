import { NextResponse } from "next/server";
import {
  ArmoryFetchError,
  fetchArmoryCharacterProfile,
  matchGuildClass,
  normalizeArmoryRegion,
} from "@/lib/armory";
import { prisma } from "@/lib/db";
import { requireApiSession } from "@/lib/permissions";

export const dynamic = "force-dynamic";

function sanitizeFallbackImageUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048 || /[\s"'()\\<>]/.test(trimmed)) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? trimmed : null;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const { errorResponse } = await requireApiSession({ minRole: "MEMBER" });
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const characterId = (searchParams.get("characterId") ?? "").trim().slice(0, 64);
  const serverId = (searchParams.get("serverId") ?? "").trim().slice(0, 32);
  const source = (searchParams.get("source") ?? "global").trim().slice(0, 32) || "global";
  const region = normalizeArmoryRegion(searchParams.get("region"));
  const fallbackImage = sanitizeFallbackImageUrl(searchParams.get("profileImage") ?? "");

  if (!characterId || !serverId || !/^\d+$/.test(serverId)) {
    return NextResponse.json(
      { error: "Paramètres characterId et serverId requis" },
      { status: 400 }
    );
  }

  try {
    const [profile, guildClasses] = await Promise.all([
      fetchArmoryCharacterProfile({ characterId, serverId, source, region }),
      prisma.gameClass.findMany({
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      }),
    ]);

    const matchedClass = matchGuildClass(profile.classNameEn, guildClasses);

    return NextResponse.json({
      profile: {
        ...profile,
        region,
        avatarUrl: profile.avatarUrl ?? fallbackImage,
        matchedClassId: matchedClass?.id ?? null,
        suggestedRole: matchedClass?.allowedRoles[0] ?? null,
      },
    });
  } catch (err) {
    if (err instanceof ArmoryFetchError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Impossible de récupérer la fiche depuis AION2 Armory." },
      { status: 502 }
    );
  }
}

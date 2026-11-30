import { NextResponse } from "next/server";
import {
  ArmoryFetchError,
  fetchArmoryCharacterProfile,
  findBestArmoryMatch,
  normalizeArmoryRegion,
  searchArmoryCharacters,
} from "@/lib/armory";
import { prisma } from "@/lib/db";
import { canManageRaids, requireApiSession } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireApiSession({ minRole: "MEMBER" });
  if (errorResponse || !session) return errorResponse;

  const { id } = await context.params;
  const existing = await prisma.character.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Personnage introuvable" }, { status: 404 });
  }

  if (existing.userId !== session.user.id && !canManageRaids(session.user.role)) {
    return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
  }

  const region = normalizeArmoryRegion(existing.region);

  try {
    const { characters } = await searchArmoryCharacters(existing.name, region);
    const { match, ambiguous } = findBestArmoryMatch(
      characters,
      existing.name,
      existing.serverName
    );

    if (ambiguous) {
      return NextResponse.json(
        {
          error:
            "Plusieurs serveurs trouvés pour ce pseudo : renseignez le serveur (ex: Nezekan) dans Modifier.",
        },
        { status: 409 }
      );
    }

    if (!match) {
      return NextResponse.json(
        {
          error:
            "Personnage introuvable sur AION2 Armory (vérifiez le pseudo, la région et le serveur).",
        },
        { status: 404 }
      );
    }

    const matchRegion = normalizeArmoryRegion(match.region || region);
    const profile = await fetchArmoryCharacterProfile({
      characterId: match.characterId,
      serverId: match.serverId,
      source: match.source,
      region: matchRegion,
    });

    if (profile.combatScore === null) {
      return NextResponse.json(
        { error: "CP indisponible sur AION2 Armory pour ce personnage." },
        { status: 502 }
      );
    }

    const preserveCustomAvatar = existing.avatarUrl?.startsWith("data:") ?? false;
    const nextAvatarUrl = preserveCustomAvatar
      ? existing.avatarUrl
      : (profile.avatarUrl ?? match.profileImage ?? existing.avatarUrl);

    const updated = await prisma.character.update({
      where: { id },
      data: {
        combatPower: profile.combatScore,
        gearScore: profile.gearScore ?? existing.gearScore,
        region: existing.region || matchRegion,
        serverName: existing.serverName || profile.serverName || match.serverName,
        avatarUrl: nextAvatarUrl,
      },
      include: { gameClass: true },
    });

    return NextResponse.json({ character: updated });
  } catch (err) {
    if (err instanceof ArmoryFetchError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Impossible de rafraîchir le CP depuis AION2 Armory." },
      { status: 502 }
    );
  }
}

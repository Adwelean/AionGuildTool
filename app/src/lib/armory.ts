import { CombatRole } from "@/generated/prisma/enums";

export const ARMORY_REGIONS = [
  { value: "eu", label: "EU" },
  { value: "naw", label: "NA West" },
  { value: "nae", label: "NA East" },
  { value: "la", label: "South America" },
  { value: "as", label: "Asia" },
  { value: "tw", label: "Taiwan" },
] as const;

export type ArmoryRegion = (typeof ARMORY_REGIONS)[number]["value"];

const ALLOWED_ARMORY_REGIONS = new Set<string>(ARMORY_REGIONS.map((r) => r.value));

export function normalizeArmoryRegion(raw?: string | null): ArmoryRegion {
  const normalized = (raw ?? "eu").trim().toLowerCase();
  return ALLOWED_ARMORY_REGIONS.has(normalized)
    ? (normalized as ArmoryRegion)
    : "eu";
}

export class ArmoryFetchError extends Error {
  status: number;
  constructor(message: string, status = 502) {
    super(message);
    this.status = status;
  }
}

export interface ArmorySearchResult {
  characterId: string;
  name: string;
  level: number;
  serverId: number;
  serverName: string;
  profileImage: string | null;
  source: string;
  region: string;
}

export interface ArmoryCharacterProfile {
  name: string;
  avatarUrl: string | null;
  level: number | null;
  classNameEn: string | null;
  faction: string | null;
  serverName: string | null;
  gearScore: number | null;
  combatScore: number | null;
  armoryUrl: string;
}

const EN_TO_FR_CLASS_ALIASES: Record<string, string[]> = {
  templar: ["templier", "templar"],
  gladiator: ["gladiateur", "gladiator"],
  assassin: ["assassin"],
  ranger: ["rodeur", "rôdeur", "ranger"],
  sorcerer: ["sorcier", "sorcerer"],
  spiritmaster: ["spiritualiste", "spiritmaster", "elementalist"],
  elementalist: ["spiritualiste", "elementalist", "spiritmaster"],
  cleric: ["clerc", "cleric"],
  chanter: ["aede", "aède", "chanter"],
};

function normalizeLabel(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'");
}

function parseNumericScore(raw?: string | null): number | null {
  if (!raw) return null;
  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) return null;
  const n = Number(digits);
  return Number.isFinite(n) ? n : null;
}

export function matchGuildClass<
  T extends { id: string; name: string; allowedRoles: CombatRole[] },
>(classNameEn: string | null, guildClasses: T[]): T | null {
  if (!classNameEn) return null;
  const normalizedEn = normalizeLabel(classNameEn);
  const candidates = EN_TO_FR_CLASS_ALIASES[normalizedEn] ?? [normalizedEn];

  for (const candidate of candidates) {
    const found = guildClasses.find((c) => normalizeLabel(c.name) === normalizeLabel(candidate));
    if (found) return found;
  }
  return null;
}

export function parseArmoryCharacterHtml(
  html: string,
  armoryUrl: string
): ArmoryCharacterProfile {
  const nameMatch = html.match(/<div class="armory-character-copy">[\s\S]*?<h1>([^<]+)<\/h1>/i);
  const metaCopyMatch = html.match(
    /<div class="armory-character-copy">[\s\S]*?<h1>[^<]+<\/h1>\s*<p>([^<]+)<\/p>/i
  );
  const levelMatch = html.match(
    /<span class="armory-character-level">[\s\S]*?<strong>(\d+)<\/strong>/i
  );
  const gearScoreMatch = html.match(
    /<span>Gear Score<\/span>\s*<strong>([\d,.\s]+)<\/strong>/i
  );
  const combatScoreMatch = html.match(
    /<span>Combat Score<\/span>\s*<strong>([\d,.\s]+)<\/strong>/i
  );

  // Fallback via meta description: "KA — Level 45 Cleric on Zemurru. View equipment, Gear Score 2,695, Combat Score 129,393..."
  const descMatch = html.match(
    /<meta\s+name="description"\s+content="([^"]+)"/i
  );
  const descText = descMatch ? decodeHtmlEntities(descMatch[1]) : "";
  const ogImageMatch = html.match(
    /<meta\s+property="og:image"\s+content="([^"]+)"/i
  );
  const avatarUrl = ogImageMatch ? decodeHtmlEntities(ogImageMatch[1]).trim() : null;

  const copyParts = metaCopyMatch
    ? decodeHtmlEntities(metaCopyMatch[1])
        .split("·")
        .map((p) => p.trim())
        .filter(Boolean)
    : [];

  let name = nameMatch ? decodeHtmlEntities(nameMatch[1]).trim() : "";
  let level = levelMatch ? Number(levelMatch[1]) : null;
  let classNameEn = copyParts[0] ?? null;
  const faction = copyParts[1] ?? null;
  let serverName = copyParts[2] ?? null;

  if (!name || level === null || !classNameEn) {
    const fallbackSummary = descText.match(
      /^(.+?)\s+[—-]\s+Level\s+(\d+)\s+([A-Za-z]+)\s+on\s+([^.]+)\./i
    );
    if (fallbackSummary) {
      name = name || fallbackSummary[1].trim();
      level = level ?? Number(fallbackSummary[2]);
      classNameEn = classNameEn ?? fallbackSummary[3].trim();
      serverName = serverName ?? fallbackSummary[4].trim();
    }
  }

  let gearScore = parseNumericScore(gearScoreMatch?.[1]);
  if (gearScore === null) {
    const descGs = descText.match(/Gear Score\s+([\d,]+)/i);
    gearScore = parseNumericScore(descGs?.[1]);
  }

  let combatScore = parseNumericScore(combatScoreMatch?.[1]);
  if (combatScore === null) {
    const descCs = descText.match(/Combat Score\s+([\d,]+)/i);
    combatScore = parseNumericScore(descCs?.[1]);
  }

  return {
    name,
    avatarUrl,
    level: level !== null && Number.isFinite(level) ? level : null,
    classNameEn,
    faction,
    serverName,
    gearScore,
    combatScore,
    armoryUrl,
  };
}

export async function searchArmoryCharacters(
  query: string,
  rawRegion?: string | null
): Promise<{ region: ArmoryRegion; characters: ArmorySearchResult[] }> {
  const region = normalizeArmoryRegion(rawRegion);
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return { region, characters: [] };
  }

  const targetUrl = new URL("https://aion2-armory.com/search");
  targetUrl.searchParams.set("character", trimmed);
  targetUrl.searchParams.set("region", region);

  let res: Response;
  try {
    res = await fetch(targetUrl.toString(), {
      headers: {
        Accept: "application/json",
        "User-Agent": "GuildTool/1.0",
      },
      signal: AbortSignal.timeout(7000),
      cache: "no-store",
    });
  } catch {
    throw new ArmoryFetchError("Impossible de contacter AION2 Armory pour le moment.", 502);
  }

  if (!res.ok) {
    throw new ArmoryFetchError(`AION2 Armory indisponible (HTTP ${res.status})`, 502);
  }

  const data = (await res.json()) as {
    success?: boolean;
    characters?: ArmorySearchResult[];
  };

  const characters = Array.isArray(data.characters) ? data.characters.slice(0, 15) : [];
  return { region, characters };
}

export async function fetchArmoryCharacterProfile(params: {
  characterId: string;
  serverId: string | number;
  source?: string | null;
  region?: string | null;
}): Promise<ArmoryCharacterProfile> {
  const region = normalizeArmoryRegion(params.region);
  const source = (params.source ?? "global").trim() || "global";

  const targetUrl = new URL("https://aion2-armory.com/character");
  targetUrl.searchParams.set("characterId", String(params.characterId).trim());
  targetUrl.searchParams.set("serverId", String(params.serverId).trim());
  targetUrl.searchParams.set("source", source);
  targetUrl.searchParams.set("region", region);

  let res: Response;
  try {
    res = await fetch(targetUrl.toString(), {
      headers: {
        Accept: "text/html",
        "User-Agent": "GuildTool/1.0",
      },
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
  } catch {
    throw new ArmoryFetchError("Impossible de récupérer la fiche depuis AION2 Armory.", 502);
  }

  if (!res.ok) {
    throw new ArmoryFetchError(`Profil Armory introuvable (HTTP ${res.status})`, 502);
  }

  const html = await res.text();
  return parseArmoryCharacterHtml(html, targetUrl.toString());
}

export function findBestArmoryMatch(
  candidates: ArmorySearchResult[],
  name: string,
  serverName?: string | null
): { match: ArmorySearchResult | null; ambiguous: boolean } {
  const targetName = normalizeLabel(name);
  const exactNameMatches = candidates.filter((c) => normalizeLabel(c.name) === targetName);
  if (exactNameMatches.length === 0) {
    return { match: null, ambiguous: false };
  }

  const normalizedServer = serverName ? normalizeLabel(serverName) : "";
  if (normalizedServer) {
    const serverMatch = exactNameMatches.find(
      (c) => normalizeLabel(c.serverName) === normalizedServer
    );
    return { match: serverMatch ?? null, ambiguous: false };
  }

  if (exactNameMatches.length === 1) {
    return { match: exactNameMatches[0], ambiguous: false };
  }

  return { match: null, ambiguous: true };
}

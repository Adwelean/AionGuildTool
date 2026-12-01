import { CombatRole, RaidRecurrence, RaidStatus, SignupStatus, UserRole } from "@/generated/prisma/enums";
import { prisma } from "@/lib/db";
import {
  COMBAT_ROLE_LABELS,
  computeAverageCombatPower,
  formatCombatPower,
  RAID_RECURRENCE_LABELS,
  RAID_STATUS_LABELS,
  SIGNUP_STATUS_LABELS,
} from "@/lib/utils";

const DISCORD_API_BASE = "https://discord.com/api/v10";

export const DISCORD_RAID_INCLUDE = {
  slots: {
    orderBy: [{ groupIndex: "asc" as const }, { slotIndex: "asc" as const }],
    include: {
      character: {
        include: {
          gameClass: true,
          user: {
            select: {
              id: true,
              displayName: true,
              discordId: true,
              discordUsername: true,
              isShadow: true,
            },
          },
        },
      },
    },
  },
  signups: {
    orderBy: [{ updatedAt: "asc" as const }],
    include: {
      user: {
        select: {
          id: true,
          displayName: true,
          discordId: true,
          discordUsername: true,
          isShadow: true,
        },
      },
      character: {
        include: {
          gameClass: true,
        },
      },
    },
  },
};

export function isDiscordBotConfigured(): boolean {
  return Boolean(process.env.DISCORD_BOT_TOKEN?.trim());
}

function getBotToken(): string | null {
  const token = process.env.DISCORD_BOT_TOKEN?.trim();
  return token ? token : null;
}

function getPublicAppUrl(): string | null {
  const raw = process.env.AUTH_URL?.trim() || process.env.NEXTAUTH_URL?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (
      parsed.hostname === "localhost" ||
      parsed.hostname === "127.0.0.1" ||
      parsed.hostname === "0.0.0.0"
    ) {
      return null;
    }
    return raw.replace(/\/$/, "");
  } catch {
    return null;
  }
}

async function discordRest<T>(
  path: string,
  init?: RequestInit & { token?: string }
): Promise<{ ok: true; data: T; status: number } | { ok: false; error: string; status: number }> {
  const token = init?.token ?? getBotToken();
  if (!token) {
    return { ok: false, status: 400, error: "DISCORD_BOT_TOKEN non configuré dans .env" };
  }

  try {
    const res = await fetch(`${DISCORD_API_BASE}${path}`, {
      ...init,
      headers: {
        Authorization: `Bot ${token}`,
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });

    if (!res.ok) {
      let detail = "";
      try {
        const errJson = (await res.json()) as { message?: string };
        if (errJson?.message) detail = errJson.message;
      } catch {
        // ignore non-json error body
      }
      return {
        ok: false,
        status: res.status,
        error: `Discord HTTP ${res.status}${detail ? ` : ${detail}` : ""}`,
      };
    }

    const data = (res.status === 204 ? undefined : await res.json()) as T;
    return { ok: true, data, status: res.status };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      error: err instanceof Error ? err.message : "Erreur réseau API Discord",
    };
  }
}

export interface DiscordGuildChannelSummary {
  id: string;
  name: string;
  channels: Array<{ id: string; name: string }>;
}

export async function fetchDiscordBotGuildsAndChannels(): Promise<{
  configured: boolean;
  botUsername: string | null;
  guilds: DiscordGuildChannelSummary[];
  error?: string;
}> {
  const token = getBotToken();
  if (!token) {
    return { configured: false, botUsername: null, guilds: [] };
  }

  const [meRes, guildsRes] = await Promise.all([
    discordRest<{ id: string; username: string }>("/users/@me", { token }),
    discordRest<Array<{ id: string; name: string }>>("/users/@me/guilds", { token }),
  ]);

  if (!meRes.ok || !guildsRes.ok) {
    return {
      configured: true,
      botUsername: null,
      guilds: [],
      error: !meRes.ok ? meRes.error : !guildsRes.ok ? guildsRes.error : undefined,
    };
  }

  const guilds = await Promise.all(
    guildsRes.data.slice(0, 10).map(async (g) => {
      const chRes = await discordRest<
        Array<{ id: string; name: string; type: number; position?: number }>
      >(`/guilds/${g.id}/channels`, { token });

      const channels = chRes.ok
        ? chRes.data
            .filter((c) => c.type === 0 || c.type === 5)
            .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
            .map((c) => ({ id: c.id, name: c.name }))
        : [];

      return { id: g.id, name: g.name, channels };
    })
  );

  return {
    configured: true,
    botUsername: meRes.data.username,
    guilds,
  };
}

function truncateFieldValue(text: string, max = 1020): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 3)}...`;
}

export interface DiscordRaidLoaded {
  id: string;
  title: string;
  instanceName: string | null;
  description: string | null;
  scheduledAt: Date;
  durationMinutes: number;
  groupCount: number;
  groupSize: number;
  status: RaidStatus;
  recurrence: RaidRecurrence;
  discordChannelId: string | null;
  discordMessageId: string | null;
  discordConfirmedAt: Date | null;
  slots: Array<{
    groupIndex: number;
    slotIndex: number;
    roleOverride: CombatRole | null;
    character: {
      id: string;
      name: string;
      primaryRole: CombatRole;
      combatPower: number | null;
      gameClass: { name: string };
      user: {
        id: string;
        displayName: string;
        discordId: string | null;
        discordUsername: string | null;
        isShadow: boolean;
      };
    };
  }>;
  signups: Array<{
    userId: string;
    status: SignupStatus;
    comment: string | null;
    user: {
      id: string;
      displayName: string;
      discordId: string | null;
      discordUsername: string | null;
      isShadow: boolean;
    };
    character: {
      id: string;
      name: string;
      primaryRole: CombatRole;
      gameClass: { name: string };
    } | null;
  }>;
}

export function evaluateRaidConfirmation(raid: DiscordRaidLoaded) {
  const signupByUserId = new Map(raid.signups.map((s) => [s.userId, s]));
  const availableSignups = raid.signups.filter((s) => s.status === SignupStatus.AVAILABLE);
  const maybeSignups = raid.signups.filter((s) => s.status === SignupStatus.MAYBE);
  const unavailableSignups = raid.signups.filter(
    (s) => s.status === SignupStatus.UNAVAILABLE
  );

  const placedUserIds = Array.from(new Set(raid.slots.map((s) => s.character.user.id)));
  const confirmedPlacedUserCount = placedUserIds.filter(
    (uid) => signupByUserId.get(uid)?.status === SignupStatus.AVAILABLE
  ).length;

  const totalCapacity = raid.groupCount * raid.groupSize;
  const isGroupCompleteOrPublished =
    raid.slots.length > 0 &&
    (raid.slots.length >= totalCapacity || raid.status === RaidStatus.PUBLISHED);

  const isConfirmed =
    raid.status !== RaidStatus.ARCHIVED &&
    isGroupCompleteOrPublished &&
    placedUserIds.length > 0 &&
    confirmedPlacedUserCount === placedUserIds.length;

  return {
    signupByUserId,
    availableSignups,
    maybeSignups,
    unavailableSignups,
    placedUserIds,
    confirmedPlacedUserCount,
    isConfirmed,
  };
}

export function buildRaidDiscordMessagePayload(raid: DiscordRaidLoaded) {
  const unixTimestamp = Math.floor(raid.scheduledAt.getTime() / 1000);
  const {
    signupByUserId,
    availableSignups,
    maybeSignups,
    unavailableSignups,
    placedUserIds,
    confirmedPlacedUserCount,
    isConfirmed,
  } = evaluateRaidConfirmation(raid);

  const cpStats = computeAverageCombatPower(raid.slots.map((s) => s.character.combatPower));
  const totalCapacity = raid.groupCount * raid.groupSize;
  const publicUrl = getPublicAppUrl();

  const descParts: string[] = [];
  if (raid.instanceName) {
    descParts.push(`**Instance :** ${raid.instanceName}`);
  }
  descParts.push(`📅 <t:${unixTimestamp}:F> (<t:${unixTimestamp}:R>)`);
  descParts.push(
    `👥 **Format :** ${raid.groupCount}×${raid.groupSize} (${raid.slots.length}/${totalCapacity} placés)${
      raid.recurrence !== RaidRecurrence.NONE
        ? ` · 🔁 ${RAID_RECURRENCE_LABELS[raid.recurrence]}`
        : ""
    }${cpStats.avg !== null ? ` · ⚔️ CP moy. **${formatCombatPower(cpStats.avg)}**` : ""}`
  );
  if (raid.description) {
    const cleanDesc =
      raid.description.length > 350
        ? `${raid.description.slice(0, 347)}...`
        : raid.description;
    descParts.push(`📝 ${cleanDesc}`);
  }
  descParts.push("");

  if (isConfirmed) {
    descParts.push("🎉 **RAID CONFIRMÉ** — Tous les joueurs du groupe ont accepté !");
  } else if (placedUserIds.length > 0) {
    descParts.push(
      `⏳ **Validation du groupe :** ${confirmedPlacedUserCount}/${placedUserIds.length} joueur(s) confirmé(s)`
    );
  } else {
    descParts.push(
      `📣 **Statut :** ${RAID_STATUS_LABELS[raid.status]} — Cliquez ci-dessous pour répondre.`
    );
  }

  const fields: Array<{ name: string; value: string; inline?: boolean }> = [];

  if (raid.slots.length > 0) {
    for (let g = 0; g < raid.groupCount; g++) {
      const groupSlots = raid.slots
        .filter((s) => s.groupIndex === g)
        .sort((a, b) => a.slotIndex - b.slotIndex);

      const value =
        groupSlots.length === 0
          ? "*Vide*"
          : groupSlots
              .map((slot) => {
                const role = COMBAT_ROLE_LABELS[slot.roleOverride ?? slot.character.primaryRole];
                const signup = signupByUserId.get(slot.character.user.id);
                const statusIcon =
                  signup?.status === SignupStatus.AVAILABLE
                    ? "✅"
                    : signup?.status === SignupStatus.MAYBE
                      ? "❔"
                      : signup?.status === SignupStatus.UNAVAILABLE
                        ? "❌"
                        : "⏳";
                const mention = slot.character.user.discordId
                  ? ` <@${slot.character.user.discordId}>`
                  : "";
                return `${statusIcon} **${slot.character.name}** (${slot.character.gameClass.name} · ${role})${mention}`;
              })
              .join("\n");

      fields.push({
        name: `Escouade ${g + 1} (${groupSlots.length}/${raid.groupSize})`,
        value: truncateFieldValue(value),
        inline: raid.groupCount <= 3,
      });
    }
  }

  const formatSignupList = (
    list: DiscordRaidLoaded["signups"],
    emptyLabel: string
  ): string => {
    if (list.length === 0) return emptyLabel;
    return truncateFieldValue(
      list
        .map((s) => {
          const who = s.user.discordId ? `<@${s.user.discordId}>` : `**${s.user.displayName}**`;
          const charPart = s.character ? ` (${s.character.name})` : "";
          const notePart = s.comment ? ` — *${s.comment}*` : "";
          return `• ${who}${charPart}${notePart}`;
        })
        .join("\n")
    );
  };

  fields.push(
    {
      name: `✅ Dispos (${availableSignups.length})`,
      value: formatSignupList(availableSignups, "*Aucun*"),
      inline: true,
    },
    {
      name: `❔ Peut-être (${maybeSignups.length})`,
      value: formatSignupList(maybeSignups, "*Aucun*"),
      inline: true,
    },
    {
      name: `❌ Absents (${unavailableSignups.length})`,
      value: formatSignupList(unavailableSignups, "*Aucun*"),
      inline: true,
    }
  );

  const titlePrefix =
    raid.status === RaidStatus.ARCHIVED
      ? "📦 [ARCHIVÉ]"
      : isConfirmed
        ? "✅ [CONFIRMÉ]"
        : "🛡️";

  const embedColor =
    raid.status === RaidStatus.ARCHIVED
      ? 0x64748b
      : isConfirmed
        ? 0x10b981
        : 0x6366f1;

  const actionRowButtons: Array<Record<string, unknown>> = [
    {
      type: 2,
      style: 3,
      label: "Dispo",
      emoji: { name: "✅" },
      custom_id: `raid_signup:${raid.id}:AVAILABLE`,
    },
    {
      type: 2,
      style: 2,
      label: "Peut-être",
      emoji: { name: "❔" },
      custom_id: `raid_signup:${raid.id}:MAYBE`,
    },
    {
      type: 2,
      style: 4,
      label: "Absent",
      emoji: { name: "❌" },
      custom_id: `raid_signup:${raid.id}:UNAVAILABLE`,
    },
  ];

  if (publicUrl) {
    actionRowButtons.push({
      type: 2,
      style: 5,
      label: "Ouvrir GuildTool",
      url: `${publicUrl}/raids/${raid.id}`,
    });
  }

  return {
    embeds: [
      {
        title: `${titlePrefix} ${raid.title}`,
        description: descParts.join("\n"),
        color: embedColor,
        fields: fields.slice(0, 25),
        footer: {
          text: publicUrl
            ? `GuildTool · Cliquez sur un bouton pour répondre`
            : `GuildTool · http://localhost:3000/raids/${raid.id}`,
        },
        timestamp: new Date().toISOString(),
      },
    ],
    components:
      raid.status === RaidStatus.ARCHIVED
        ? []
        : [
            {
              type: 1,
              components: actionRowButtons,
            },
          ],
  };
}

async function syncConfirmationStateAndNotify(
  raid: DiscordRaidLoaded,
  channelId: string
): Promise<{ isConfirmed: boolean; justConfirmed: boolean }> {
  const { isConfirmed, placedUserIds } = evaluateRaidConfirmation(raid);

  if (isConfirmed && !raid.discordConfirmedAt) {
    const claimed = await prisma.raid.updateMany({
      where: { id: raid.id, discordConfirmedAt: null },
      data: { discordConfirmedAt: new Date() },
    });

    if (claimed.count === 1) {
      const unixTimestamp = Math.floor(raid.scheduledAt.getTime() / 1000);
      const pings = raid.slots
        .map((s) =>
          s.character.user.discordId
            ? `<@${s.character.user.discordId}>`
            : `**${s.character.name}**`
        )
        .filter((v, idx, arr) => arr.indexOf(v) === idx)
        .join(" ");

      const instancePart = raid.instanceName ? ` (${raid.instanceName})` : "";
      await discordRest(`/channels/${channelId}/messages`, {
        method: "POST",
        body: JSON.stringify({
          content: `🎉 **Raid confirmé : ${raid.title}**${instancePart}\n📅 <t:${unixTimestamp}:F> (<t:${unixTimestamp}:R>)\nTous les membres du groupe (${placedUserIds.length}/${placedUserIds.length}) ont accepté : ${pings}`,
        }),
      });

      return { isConfirmed: true, justConfirmed: true };
    }
  } else if (!isConfirmed && raid.discordConfirmedAt) {
    await prisma.raid.update({
      where: { id: raid.id },
      data: { discordConfirmedAt: null },
    });
  }

  return { isConfirmed, justConfirmed: false };
}

export async function publishOrUpdateRaidDiscordMessage(
  raidId: string,
  options?: { channelIdOverride?: string | null }
): Promise<
  | { ok: true; channelId: string; messageId: string; justConfirmed: boolean }
  | { ok: false; error: string }
> {
  if (!isDiscordBotConfigured()) {
    return { ok: false, error: "DISCORD_BOT_TOKEN non configuré dans .env" };
  }

  const [raid, settings] = await Promise.all([
    prisma.raid.findUnique({
      where: { id: raidId },
      include: DISCORD_RAID_INCLUDE,
    }),
    prisma.guildSettings.findUnique({ where: { id: "default" } }),
  ]);

  if (!raid) {
    return { ok: false, error: "Raid introuvable" };
  }

  const targetChannelId =
    options?.channelIdOverride?.trim() ||
    raid.discordChannelId ||
    settings?.discordBotChannelId;

  if (!targetChannelId) {
    return {
      ok: false,
      error: "Aucun salon Discord configuré (Admin → Bot Discord ou sur le raid).",
    };
  }

  const payload = buildRaidDiscordMessagePayload(raid);
  const canEditExisting =
    Boolean(raid.discordMessageId) && raid.discordChannelId === targetChannelId;

  let messageId = raid.discordMessageId;

  if (canEditExisting && raid.discordMessageId) {
    const patchRes = await discordRest<{ id: string }>(
      `/channels/${targetChannelId}/messages/${raid.discordMessageId}`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      }
    );

    if (patchRes.ok) {
      messageId = patchRes.data.id;
    } else if (patchRes.status === 404) {
      messageId = null;
    } else {
      return { ok: false, error: patchRes.error };
    }
  }

  if (!messageId || !canEditExisting) {
    const postRes = await discordRest<{ id: string; channel_id: string }>(
      `/channels/${targetChannelId}/messages`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
    if (!postRes.ok) {
      return { ok: false, error: postRes.error };
    }
    messageId = postRes.data.id;
  }

  await prisma.raid.update({
    where: { id: raid.id },
    data: {
      discordChannelId: targetChannelId,
      discordMessageId: messageId,
      discordPublishedAt: raid.discordPublishedAt ?? new Date(),
    },
  });

  const confirmRes = await syncConfirmationStateAndNotify(raid, targetChannelId);
  if (confirmRes.justConfirmed) {
    const refreshed = await prisma.raid.findUnique({
      where: { id: raid.id },
      include: DISCORD_RAID_INCLUDE,
    });
    if (refreshed) {
      await discordRest(`/channels/${targetChannelId}/messages/${messageId}`, {
        method: "PATCH",
        body: JSON.stringify(buildRaidDiscordMessagePayload(refreshed)),
      });
    }
  }

  return {
    ok: true,
    channelId: targetChannelId,
    messageId,
    justConfirmed: confirmRes.justConfirmed,
  };
}

export async function syncExistingRaidDiscordMessage(raidId: string): Promise<void> {
  if (!isDiscordBotConfigured()) return;
  try {
    const raid = await prisma.raid.findUnique({
      where: { id: raidId },
      select: { discordChannelId: true, discordMessageId: true },
    });
    if (!raid?.discordChannelId || !raid?.discordMessageId) return;
    await publishOrUpdateRaidDiscordMessage(raidId);
  } catch (err) {
    console.error("[Discord Sync]", err);
  }
}

export async function handleDiscordUserSignup(params: {
  raidId: string;
  discordUserId: string;
  discordUsername?: string | null;
  status?: SignupStatus;
  characterId?: string | null;
}): Promise<
  | {
      ok: true;
      status: SignupStatus;
      chosenCharacter: { id: string; name: string } | null;
      allCharacters: Array<{ id: string; name: string; isMain: boolean }>;
      discordChannelId: string | null;
      discordMessageId: string | null;
      messagePayload: ReturnType<typeof buildRaidDiscordMessagePayload>;
      justConfirmed: boolean;
    }
  | { ok: false; error: string }
> {
  const raid = await prisma.raid.findUnique({
    where: { id: params.raidId },
    select: { id: true, status: true, discordChannelId: true },
  });
  if (!raid) {
    return { ok: false, error: "Ce raid n'existe plus sur GuildTool." };
  }
  if (raid.status === RaidStatus.ARCHIVED) {
    return { ok: false, error: "Ce raid est archivé, les inscriptions sont closes." };
  }

  const normalizedUsername = params.discordUsername?.trim().toLowerCase() || null;

  let dbUser = await prisma.user.findUnique({
    where: { discordId: params.discordUserId },
    include: {
      characters: {
        orderBy: [{ isMain: "desc" }, { name: "asc" }],
        select: { id: true, name: true, isMain: true },
      },
    },
  });

  if (!dbUser && normalizedUsername) {
    const byUsername = await prisma.user.findFirst({
      where: { discordUsername: normalizedUsername, discordId: null },
      include: {
        characters: {
          orderBy: [{ isMain: "desc" }, { name: "asc" }],
          select: { id: true, name: true, isMain: true },
        },
      },
    });
    if (byUsername) {
      dbUser = await prisma.user.update({
        where: { id: byUsername.id },
        data: {
          discordId: params.discordUserId,
          isShadow: false,
        },
        include: {
          characters: {
            orderBy: [{ isMain: "desc" }, { name: "asc" }],
            select: { id: true, name: true, isMain: true },
          },
        },
      });
    }
  }

  if (!dbUser) {
    return {
      ok: false,
      error:
        "Ton compte Discord n'est pas encore enregistré sur GuildTool. Connecte-toi d'abord sur le site (ou demande à un officier de renseigner ton pseudo Discord dans le Roster).",
    };
  }

  if (dbUser.role === UserRole.PENDING) {
    return {
      ok: false,
      error:
        "Ton compte est encore en attente de validation par un officier sur GuildTool.",
    };
  }

  const existingSignup = await prisma.raidSignup.findUnique({
    where: {
      raidId_userId: {
        raidId: raid.id,
        userId: dbUser.id,
      },
    },
  });

  const nextStatus = params.status ?? existingSignup?.status ?? SignupStatus.AVAILABLE;
  const ownedCharacter =
    params.characterId && dbUser.characters.find((c) => c.id === params.characterId)
      ? params.characterId
      : existingSignup?.characterId &&
          dbUser.characters.some((c) => c.id === existingSignup.characterId)
        ? existingSignup.characterId
        : dbUser.characters[0]?.id ?? null;

  await prisma.raidSignup.upsert({
    where: {
      raidId_userId: {
        raidId: raid.id,
        userId: dbUser.id,
      },
    },
    update: {
      status: nextStatus,
      characterId: ownedCharacter,
    },
    create: {
      raidId: raid.id,
      userId: dbUser.id,
      status: nextStatus,
      characterId: ownedCharacter,
    },
  });

  const updatedRaid = await prisma.raid.findUniqueOrThrow({
    where: { id: raid.id },
    include: DISCORD_RAID_INCLUDE,
  });

  let justConfirmed = false;
  if (updatedRaid.discordChannelId) {
    const confirmRes = await syncConfirmationStateAndNotify(
      updatedRaid,
      updatedRaid.discordChannelId
    );
    justConfirmed = confirmRes.justConfirmed;
  }

  const latestForPayload = justConfirmed
    ? await prisma.raid.findUniqueOrThrow({
        where: { id: raid.id },
        include: DISCORD_RAID_INCLUDE,
      })
    : updatedRaid;

  const messagePayload = buildRaidDiscordMessagePayload(latestForPayload);

  if (latestForPayload.discordChannelId && latestForPayload.discordMessageId) {
    await discordRest(
      `/channels/${latestForPayload.discordChannelId}/messages/${latestForPayload.discordMessageId}`,
      {
        method: "PATCH",
        body: JSON.stringify(messagePayload),
      }
    );
  }

  const chosenCharacter =
    dbUser.characters.find((c) => c.id === ownedCharacter) ?? null;

  return {
    ok: true,
    status: nextStatus,
    chosenCharacter: chosenCharacter
      ? { id: chosenCharacter.id, name: chosenCharacter.name }
      : null,
    allCharacters: dbUser.characters,
    discordChannelId: latestForPayload.discordChannelId,
    discordMessageId: latestForPayload.discordMessageId,
    messagePayload,
    justConfirmed,
  };
}

export async function runAutoDiscordPublishTick(): Promise<{
  publishedIds: string[];
  errors: Array<{ raidId: string; error: string }>;
}> {
  if (!isDiscordBotConfigured()) {
    return { publishedIds: [], errors: [] };
  }

  const now = new Date();
  const candidates = await prisma.raid.findMany({
    where: {
      discordAutoPublishHours: { not: null },
      discordMessageId: null,
      status: { in: [RaidStatus.OPEN, RaidStatus.PUBLISHED] },
      scheduledAt: { gt: now },
    },
    select: {
      id: true,
      scheduledAt: true,
      discordAutoPublishHours: true,
    },
  });

  const publishedIds: string[] = [];
  const errors: Array<{ raidId: string; error: string }> = [];

  for (const raid of candidates) {
    const hours = raid.discordAutoPublishHours ?? 0;
    const triggerAtMs = raid.scheduledAt.getTime() - hours * 3_600_000;
    if (now.getTime() < triggerAtMs) continue;

    const res = await publishOrUpdateRaidDiscordMessage(raid.id);
    if (res.ok) {
      publishedIds.push(raid.id);
    } else {
      errors.push({ raidId: raid.id, error: res.error });
    }
  }

  return { publishedIds, errors };
}

export interface DiscordCharacterSelectOption {
  label: string;
  value: string;
  default: boolean;
}

export interface DiscordStringSelectActionRow {
  type: 1;
  components: Array<{
    type: 3;
    custom_id: string;
    placeholder: string;
    options: DiscordCharacterSelectOption[];
  }>;
}

export interface DiscordComponentReplyPayload {
  content: string;
  components: DiscordStringSelectActionRow[];
}

export function buildCharacterSelectComponentRow(
  raidId: string,
  characters: Array<{ id: string; name: string; isMain: boolean }>,
  selectedCharId?: string | null
): DiscordStringSelectActionRow | null {
  if (characters.length <= 1) return null;

  return {
    type: 1,
    components: [
      {
        type: 3,
        custom_id: `raid_char:${raidId}`,
        placeholder: "Changer le personnage pour ce raid",
        options: characters.slice(0, 25).map((ch) => ({
          label: ch.isMain ? `${ch.name} (Main)` : ch.name,
          value: ch.id,
          default: ch.id === selectedCharId,
        })),
      },
    ],
  };
}

export function parseDiscordComponentKind(
  customId: string
): "signup" | "character" | null {
  if (customId.startsWith("raid_signup:")) {
    const [, raidId, rawStatus] = customId.split(":");
    if (
      raidId &&
      (rawStatus === SignupStatus.AVAILABLE ||
        rawStatus === SignupStatus.MAYBE ||
        rawStatus === SignupStatus.UNAVAILABLE)
    ) {
      return "signup";
    }
    return null;
  }

  if (customId.startsWith("raid_char:")) {
    const [, raidId] = customId.split(":");
    return raidId ? "character" : null;
  }

  return null;
}

export async function executeDiscordComponentInteraction(params: {
  customId: string;
  values?: string[];
  discordUserId: string;
  discordUsername?: string | null;
}): Promise<DiscordComponentReplyPayload | null> {
  const kind = parseDiscordComponentKind(params.customId);
  if (!kind) return null;

  if (kind === "signup") {
    const [, raidId, rawStatus] = params.customId.split(":");
    const res = await handleDiscordUserSignup({
      raidId,
      discordUserId: params.discordUserId,
      discordUsername: params.discordUsername,
      status: rawStatus as SignupStatus,
    });

    if (!res.ok) {
      return { content: `❌ ${res.error}`, components: [] };
    }

    const charLabel = res.chosenCharacter
      ? ` avec **${res.chosenCharacter.name}**`
      : "";
    const confirmNote = res.justConfirmed
      ? "\n🎉 **Raid confirmé !** Tous les joueurs du groupe ont accepté."
      : "";
    const row = buildCharacterSelectComponentRow(
      raidId,
      res.allCharacters,
      res.chosenCharacter?.id
    );

    return {
      content: `✅ Disponibilité enregistrée : **${SIGNUP_STATUS_LABELS[res.status]}**${charLabel}.${confirmNote}`,
      components: row ? [row] : [],
    };
  }

  const [, raidId] = params.customId.split(":");
  const selectedCharId = params.values?.[0];
  if (!selectedCharId) return null;

  const res = await handleDiscordUserSignup({
    raidId,
    discordUserId: params.discordUserId,
    discordUsername: params.discordUsername,
    characterId: selectedCharId,
  });

  if (!res.ok) {
    return { content: `❌ ${res.error}`, components: [] };
  }

  const charLabel = res.chosenCharacter
    ? `**${res.chosenCharacter.name}**`
    : "aucun";
  const row = buildCharacterSelectComponentRow(
    raidId,
    res.allCharacters,
    res.chosenCharacter?.id
  );

  return {
    content: `✅ Personnage mis à jour : ${charLabel} (**${SIGNUP_STATUS_LABELS[res.status]}**).`,
    components: row ? [row] : [],
  };
}

export { SIGNUP_STATUS_LABELS };

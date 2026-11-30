import { CombatRole } from "@/generated/prisma/enums";
import { COMBAT_ROLE_LABELS } from "@/lib/utils";

export interface DiscordRaidSummaryInput {
  title: string;
  instanceName?: string | null;
  scheduledAt: Date;
  groupCount: number;
  groupSize: number;
  slots: Array<{
    groupIndex: number;
    slotIndex: number;
    roleOverride: CombatRole | null;
    character: {
      name: string;
      primaryRole: CombatRole;
      gameClass: { name: string };
      user: { displayName: string; discordId: string | null };
    };
  }>;
}

export function formatRaidForDiscordMarkdown(raid: DiscordRaidSummaryInput): string {
  const unixTimestamp = Math.floor(raid.scheduledAt.getTime() / 1000);
  const lines: string[] = [
    `**🛡️ ${raid.title}**${raid.instanceName ? ` — *${raid.instanceName}*` : ""}`,
    `📅 <t:${unixTimestamp}:F> (<t:${unixTimestamp}:R>)`,
    "",
  ];

  for (let g = 0; g < raid.groupCount; g++) {
    const groupSlots = raid.slots
      .filter((s) => s.groupIndex === g)
      .sort((a, b) => a.slotIndex - b.slotIndex);

    lines.push(`**Groupe ${g + 1}** (${groupSlots.length}/${raid.groupSize})`);

    if (groupSlots.length === 0) {
      lines.push("*(Aucun joueur assigné)*");
    } else {
      for (const slot of groupSlots) {
        const effectiveRole = slot.roleOverride ?? slot.character.primaryRole;
        const roleLabel = COMBAT_ROLE_LABELS[effectiveRole];
        const mention = slot.character.user.discordId
          ? ` (<@${slot.character.user.discordId}>)`
          : "";
        lines.push(
          `• **${slot.character.name}** — ${slot.character.gameClass.name} [${roleLabel}]${mention}`
        );
      }
    }
    lines.push("");
  }

  return lines.join("\n").trim();
}

export async function sendRaidWebhook(
  webhookUrl: string,
  raid: DiscordRaidSummaryInput
): Promise<{ ok: boolean; error?: string }> {
  const unixTimestamp = Math.floor(raid.scheduledAt.getTime() / 1000);

  const fields = Array.from({ length: raid.groupCount }, (_, g) => {
    const groupSlots = raid.slots
      .filter((s) => s.groupIndex === g)
      .sort((a, b) => a.slotIndex - b.slotIndex);

    const value =
      groupSlots.length === 0
        ? "*Vide*"
        : groupSlots
            .map((slot) => {
              const role = COMBAT_ROLE_LABELS[slot.roleOverride ?? slot.character.primaryRole];
              return `• **${slot.character.name}** (${slot.character.gameClass.name} · ${role})`;
            })
            .join("\n");

    return {
      name: `Escouade ${g + 1} (${groupSlots.length}/${raid.groupSize})`,
      value,
      inline: raid.groupCount <= 3,
    };
  });

  const mentions = Array.from(
    new Set(
      raid.slots
        .map((s) => s.character.user.discordId)
        .filter((id): id is string => Boolean(id))
        .map((id) => `<@${id}>`)
    )
  ).join(" ");

  const payload = {
    content: mentions ? `📣 Composition publiée : ${mentions}` : "📣 Composition de raid publiée !",
    embeds: [
      {
        title: `🛡️ ${raid.title}`,
        description: `${raid.instanceName ? `**Instance :** ${raid.instanceName}\n` : ""}**Date :** <t:${unixTimestamp}:F> (<t:${unixTimestamp}:R>)`,
        color: 0x6366f1,
        fields,
        footer: {
          text: `GuildTool · Format ${raid.groupCount}x${raid.groupSize}`,
        },
      },
    ],
  };

  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const body = await res.text();
      return { ok: false, error: `Discord HTTP ${res.status}: ${body.slice(0, 200)}` };
    }
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Erreur réseau Discord Webhook",
    };
  }
}

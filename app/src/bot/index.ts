import fs from "node:fs";
import path from "node:path";
import { SignupStatus } from "../generated/prisma/enums";
import {
  ActionRowBuilder,
  Client,
  Events,
  GatewayIntentBits,
  MessageFlags,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
} from "discord.js";
import { prisma } from "../lib/db";
import {
  handleDiscordUserSignup,
  runAutoDiscordPublishTick,
  SIGNUP_STATUS_LABELS,
} from "../lib/discord-bot";
import { ensureUpcomingRecurringRaids } from "../lib/raid-recurrence";

function loadLocalEnvFile() {
  const candidates = [
    path.resolve(process.cwd(), ".env"),
    path.resolve(process.cwd(), "app", ".env"),
  ];
  for (const envPath of candidates) {
    if (!fs.existsSync(envPath)) continue;
    const raw = fs.readFileSync(envPath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
    break;
  }
}

loadLocalEnvFile();

const token = process.env.DISCORD_BOT_TOKEN?.trim();
if (!token) {
  console.error(
    "[GuildTool Bot] DISCORD_BOT_TOKEN manquant dans .env. Ajoutez le token du bot puis relancez `npm run bot`."
  );
  process.exit(1);
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

let isTickRunning = false;

async function runSchedulerCycle() {
  if (isTickRunning) return;
  isTickRunning = true;
  try {
    await ensureUpcomingRecurringRaids();
    const { publishedIds, errors } = await runAutoDiscordPublishTick();
    if (publishedIds.length > 0) {
      console.log(`[GuildTool Bot] Publication auto effectuée pour : ${publishedIds.join(", ")}`);
    }
    for (const err of errors) {
      console.warn(`[GuildTool Bot] Échec publication auto (${err.raidId}) : ${err.error}`);
    }
  } catch (err) {
    console.error("[GuildTool Bot] Erreur boucle scheduler :", err);
  } finally {
    isTickRunning = false;
  }
}

function buildCharacterSelectRow(
  raidId: string,
  characters: Array<{ id: string; name: string; isMain: boolean }>,
  selectedCharId?: string | null
) {
  if (characters.length <= 1) return [];
  const menu = new StringSelectMenuBuilder()
    .setCustomId(`raid_char:${raidId}`)
    .setPlaceholder("Changer le personnage pour ce raid")
    .addOptions(
      characters.slice(0, 25).map((ch) =>
        new StringSelectMenuOptionBuilder()
          .setLabel(ch.isMain ? `${ch.name} (Main)` : ch.name)
          .setValue(ch.id)
          .setDefault(ch.id === selectedCharId)
      )
    );

  return [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(menu)];
}

client.once(Events.ClientReady, (readyClient) => {
  console.log(`[GuildTool Bot] Connecté en tant que ${readyClient.user.tag}`);
  console.log(
    `[GuildTool Bot] Présent sur ${readyClient.guilds.cache.size} serveur(s) Discord.`
  );
  void runSchedulerCycle();
  setInterval(() => {
    void runSchedulerCycle();
  }, 60_000);
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (interaction.isButton() && interaction.customId.startsWith("raid_signup:")) {
    const [, raidId, rawStatus] = interaction.customId.split(":");
    if (
      !raidId ||
      (rawStatus !== SignupStatus.AVAILABLE &&
        rawStatus !== SignupStatus.MAYBE &&
        rawStatus !== SignupStatus.UNAVAILABLE)
    ) {
      return;
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const res = await handleDiscordUserSignup({
      raidId,
      discordUserId: interaction.user.id,
      discordUsername: interaction.user.username,
      status: rawStatus as SignupStatus,
    });

    if (!res.ok) {
      await interaction.editReply({ content: `❌ ${res.error}` });
      return;
    }

    const charLabel = res.chosenCharacter ? ` avec **${res.chosenCharacter.name}**` : "";
    const confirmNote = res.justConfirmed
      ? "\n🎉 **Raid confirmé !** Tous les joueurs du groupe ont accepté."
      : "";

    await interaction.editReply({
      content: `✅ Disponibilité enregistrée : **${SIGNUP_STATUS_LABELS[res.status]}**${charLabel}.${confirmNote}`,
      components: buildCharacterSelectRow(
        raidId,
        res.allCharacters,
        res.chosenCharacter?.id
      ),
    });
    return;
  }

  if (interaction.isStringSelectMenu() && interaction.customId.startsWith("raid_char:")) {
    const [, raidId] = interaction.customId.split(":");
    const selectedCharId = interaction.values[0];
    if (!raidId || !selectedCharId) return;

    await interaction.deferUpdate();

    const res = await handleDiscordUserSignup({
      raidId,
      discordUserId: interaction.user.id,
      discordUsername: interaction.user.username,
      characterId: selectedCharId,
    });

    if (!res.ok) {
      await interaction.editReply({ content: `❌ ${res.error}`, components: [] });
      return;
    }

    const charLabel = res.chosenCharacter ? `**${res.chosenCharacter.name}**` : "aucun";
    await interaction.editReply({
      content: `✅ Personnage mis à jour : ${charLabel} (**${SIGNUP_STATUS_LABELS[res.status]}**).`,
      components: buildCharacterSelectRow(
        raidId,
        res.allCharacters,
        res.chosenCharacter?.id
      ),
    });
  }
});

async function shutdown() {
  console.log("[GuildTool Bot] Arrêt en cours...");
  client.destroy();
  await prisma.$disconnect();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());

void client.login(token);

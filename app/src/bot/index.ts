import fs from "node:fs";
import path from "node:path";
import {
  Client,
  Events,
  GatewayIntentBits,
  MessageFlags,
} from "discord.js";
import { prisma } from "../lib/db";
import {
  executeDiscordComponentInteraction,
  parseDiscordComponentKind,
  runAutoDiscordPublishTick,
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
  if (!interaction.isButton() && !interaction.isStringSelectMenu()) return;

  const kind = parseDiscordComponentKind(interaction.customId);
  if (!kind) return;

  if (kind === "signup" && interaction.isButton()) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  } else if (kind === "character" && interaction.isStringSelectMenu()) {
    await interaction.deferUpdate();
  } else {
    return;
  }

  const replyPayload = await executeDiscordComponentInteraction({
    customId: interaction.customId,
    values: interaction.isStringSelectMenu() ? interaction.values : undefined,
    discordUserId: interaction.user.id,
    discordUsername: interaction.user.username,
  });

  if (replyPayload) {
    await interaction.editReply({
      content: replyPayload.content,
      components: replyPayload.components,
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

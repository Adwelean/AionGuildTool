import crypto from "node:crypto";
import { after, NextResponse } from "next/server";
import {
  executeDiscordComponentInteraction,
  parseDiscordComponentKind,
} from "@/lib/discord-bot";

export const dynamic = "force-dynamic";

const DISCORD_API_BASE = "https://discord.com/api/v10";
const ED25519_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");
const INTERACTION_TYPE_PING = 1;
const INTERACTION_TYPE_MESSAGE_COMPONENT = 3;
const RESPONSE_TYPE_PONG = 1;
const RESPONSE_TYPE_CHANNEL_MESSAGE = 4;
const RESPONSE_TYPE_DEFERRED_CHANNEL_MESSAGE = 5;
const RESPONSE_TYPE_DEFERRED_UPDATE_MESSAGE = 6;
const EPHEMERAL_FLAG = 64;

interface DiscordInteractionPayload {
  type?: number;
  application_id?: string;
  token?: string;
  data?: {
    custom_id?: string;
    values?: string[];
  };
  member?: {
    user?: {
      id?: string;
      username?: string;
    };
  };
  user?: {
    id?: string;
    username?: string;
  };
}

function verifyDiscordSignature(
  rawBody: string,
  signatureHex: string | null,
  timestamp: string | null,
  publicKeyHex: string
): boolean {
  if (!signatureHex || !timestamp) return false;
  if (!/^[0-9a-fA-F]{64}$/.test(publicKeyHex)) return false;
  if (!/^[0-9a-fA-F]{128}$/.test(signatureHex)) return false;

  try {
    const publicKey = crypto.createPublicKey({
      key: Buffer.concat([ED25519_SPKI_PREFIX, Buffer.from(publicKeyHex, "hex")]),
      format: "der",
      type: "spki",
    });

    return crypto.verify(
      null,
      Buffer.from(`${timestamp}${rawBody}`, "utf8"),
      publicKey,
      Buffer.from(signatureHex, "hex")
    );
  } catch {
    return false;
  }
}

async function patchOriginalInteractionResponse(
  applicationId: string,
  interactionToken: string,
  body: { content: string; components: unknown[] }
): Promise<void> {
  try {
    const res = await fetch(
      `${DISCORD_API_BASE}/webhooks/${applicationId}/${interactionToken}/messages/@original`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(8000),
      }
    );

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error(
        `[Discord Interaction] Échec PATCH @original (${res.status}) : ${errText}`
      );
    }
  } catch (err) {
    console.error("[Discord Interaction] Erreur réseau PATCH @original :", err);
  }
}

export async function POST(request: Request) {
  const publicKey = process.env.DISCORD_PUBLIC_KEY?.trim();
  if (!publicKey) {
    return NextResponse.json(
      { error: "DISCORD_PUBLIC_KEY non configurée" },
      { status: 503 }
    );
  }

  const rawBody = await request.text();
  const signature = request.headers.get("x-signature-ed25519");
  const timestamp = request.headers.get("x-signature-timestamp");

  if (!verifyDiscordSignature(rawBody, signature, timestamp, publicKey)) {
    return new NextResponse("Invalid request signature", { status: 401 });
  }

  let payload: DiscordInteractionPayload;
  try {
    payload = JSON.parse(rawBody) as DiscordInteractionPayload;
  } catch {
    return NextResponse.json({ error: "Payload JSON invalide" }, { status: 400 });
  }

  if (payload.type === INTERACTION_TYPE_PING) {
    return NextResponse.json({ type: RESPONSE_TYPE_PONG });
  }

  if (payload.type !== INTERACTION_TYPE_MESSAGE_COMPONENT) {
    return NextResponse.json({
      type: RESPONSE_TYPE_CHANNEL_MESSAGE,
      data: {
        content: "Type d'interaction non supporté.",
        flags: EPHEMERAL_FLAG,
      },
    });
  }

  const customId = payload.data?.custom_id ?? "";
  const kind = parseDiscordComponentKind(customId);
  const discordUser = payload.member?.user ?? payload.user;
  const applicationId = payload.application_id ?? "";
  const interactionToken = payload.token ?? "";

  if (
    !kind ||
    !discordUser?.id ||
    !/^\d{15,25}$/.test(applicationId) ||
    !/^[A-Za-z0-9._-]+$/.test(interactionToken)
  ) {
    return NextResponse.json({
      type: RESPONSE_TYPE_CHANNEL_MESSAGE,
      data: {
        content: "Interaction Discord invalide ou non reconnue.",
        flags: EPHEMERAL_FLAG,
      },
    });
  }

  const values = payload.data?.values;
  const discordUserId = discordUser.id;
  const discordUsername = discordUser.username;

  after(async () => {
    try {
      const replyPayload = await executeDiscordComponentInteraction({
        customId,
        values,
        discordUserId,
        discordUsername,
      });

      await patchOriginalInteractionResponse(
        applicationId,
        interactionToken,
        replyPayload ?? {
          content: "Interaction non reconnue.",
          components: [],
        }
      );
    } catch (err) {
      console.error("[Discord Interaction] Erreur traitement :", err);
      await patchOriginalInteractionResponse(applicationId, interactionToken, {
        content: "❌ Une erreur est survenue lors de l'enregistrement sur GuildTool.",
        components: [],
      });
    }
  });

  if (kind === "character") {
    return NextResponse.json({ type: RESPONSE_TYPE_DEFERRED_UPDATE_MESSAGE });
  }

  return NextResponse.json({
    type: RESPONSE_TYPE_DEFERRED_CHANNEL_MESSAGE,
    data: { flags: EPHEMERAL_FLAG },
  });
}

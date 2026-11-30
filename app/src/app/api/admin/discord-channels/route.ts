import { NextResponse } from "next/server";
import { fetchDiscordBotGuildsAndChannels } from "@/lib/discord-bot";
import { requireApiSession } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export async function GET() {
  const { errorResponse } = await requireApiSession({ minRole: "ADMIN" });
  if (errorResponse) return errorResponse;

  const data = await fetchDiscordBotGuildsAndChannels();
  return NextResponse.json(data);
}

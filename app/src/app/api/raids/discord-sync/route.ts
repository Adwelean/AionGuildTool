import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { runAutoDiscordPublishTick } from "@/lib/discord-bot";
import { requireApiSession } from "@/lib/permissions";
import { ensureUpcomingRecurringRaids } from "@/lib/raid-recurrence";

export const dynamic = "force-dynamic";

function hasValidCronBearer(request: Request): boolean {
  const cronSecret = process.env.DISCORD_CRON_SECRET?.trim();
  if (!cronSecret) return false;

  const authHeader = request.headers.get("authorization");
  if (!authHeader) return false;

  const expected = Buffer.from(`Bearer ${cronSecret}`, "utf8");
  const provided = Buffer.from(authHeader, "utf8");
  if (expected.length !== provided.length) return false;

  return crypto.timingSafeEqual(expected, provided);
}

export async function POST(request: Request) {
  if (!hasValidCronBearer(request)) {
    const { errorResponse } = await requireApiSession({ minRole: "RAID_LEADER" });
    if (errorResponse) return errorResponse;
  }

  await ensureUpcomingRecurringRaids();
  const result = await runAutoDiscordPublishTick();
  return NextResponse.json(result);
}

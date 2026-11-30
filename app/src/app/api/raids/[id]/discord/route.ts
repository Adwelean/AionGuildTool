import { NextResponse } from "next/server";
import { z } from "zod";
import { publishOrUpdateRaidDiscordMessage } from "@/lib/discord-bot";
import { requireApiSession } from "@/lib/permissions";

export const dynamic = "force-dynamic";

const publishDiscordBodySchema = z
  .object({
    channelId: z
      .string()
      .trim()
      .regex(/^\d{15,25}$/, "ID de salon Discord invalide")
      .nullable()
      .optional()
      .or(z.literal("").transform(() => null)),
  })
  .optional();

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiSession({ minRole: "RAID_LEADER" });
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  let body: unknown = undefined;
  try {
    const raw = await request.text();
    if (raw.trim()) body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide" }, { status: 400 });
  }

  const parsed = publishDiscordBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "ID de salon Discord invalide" },
      { status: 400 }
    );
  }

  const result = await publishOrUpdateRaidDiscordMessage(id, {
    channelIdOverride: parsed.data?.channelId,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json(result);
}
